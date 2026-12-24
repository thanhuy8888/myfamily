// Lớp dữ liệu: Supabase nếu config.js có khóa, ngược lại là chế độ xem thử (localStorage).
import config from './config.js';
import { SAMPLE } from './sample.js';

export const isDemo = !config.supabaseUrl;
export const db = { people: [], memories: [], photos: [], settings: {}, me: null, codes: null };
const sb = isDemo ? null : window.supabase.createClient(config.supabaseUrl, config.supabaseKey);
const KEY = 'giadinh-demo', BUCKET = 'family';
const urls = new Map();

const ok = ({ data, error }) => { if (error) throw error; return data; };
const persist = () => {
  const { people, memories, photos, settings } = db;
  try { localStorage.setItem(KEY, JSON.stringify({ people, memories, photos, settings })); }
  catch { throw new Error('Chế độ xem thử đã hết chỗ chứa ảnh. Hãy kết nối Supabase để lưu thật.'); }
};

// Trả về 'ready' | 'locked' (chưa nhập mật khẩu)
export async function init() {
  if (isDemo) {
    Object.assign(db, structuredClone(SAMPLE), JSON.parse(localStorage.getItem(KEY) || '{}'));
    db.me = { user_id: 'demo', name: 'Bạn', is_admin: true };
    return 'ready';
  }
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return 'locked';
  db.me = ok(await sb.from('members').select('*').eq('user_id', session.user.id).maybeSingle());
  if (!db.me) return 'locked';
  await refresh();
  if (db.me.is_admin) db.codes = ok(await sb.from('family_code').select('code, admin_code').single());
  return 'ready';
}

async function all(table) { // API trả tối đa 1000 dòng mỗi lần
  const out = [];
  for (let page; !page || page.length === 1000;) {
    page = ok(await sb.from(table).select('*').order('created_at').order('id').range(out.length, out.length + 999));
    out.push(...page);
  }
  return out;
}
export async function refresh() {
  if (isDemo) return;
  [db.people, db.memories, db.photos] = await Promise.all(['people', 'memories', 'photos'].map(all));
  db.settings = ok(await sb.from('settings').select('*').single());
  await sign([db.settings.cover, db.settings.background, ...db.people.map(p => p.avatar), ...db.photos.map(p => p.path)].filter(Boolean));
}
// ponytail: ký link toàn bộ ảnh khi mở app; vài nghìn ảnh vẫn ổn, nhiều hơn thì ký theo từng trang
async function sign(paths) {
  for (let i = 0; i < paths.length; i += 500)
    for (const r of ok(await sb.storage.from(BUCKET).createSignedUrls(paths.slice(i, i + 500), 86400)))
      if (r.signedUrl) urls.set(r.path, r.signedUrl);
}
export const photoUrl = path => isDemo ? path : urls.get(path) || '';

// Mỗi máy là một tài khoản ẩn danh; mật khẩu gia đình mới là thứ mở cửa
export async function enter(pass) {
  if (!(await sb.auth.getSession()).data.session) ok(await sb.auth.signInAnonymously());
  return ok(await sb.rpc('join_family', { pass })); // 'ok' | 'wrong' | 'locked'
}
export async function savePasswords(row) {
  db.codes = ok(await sb.from('family_code').update(row).eq('only_row', true).select('code, admin_code').single());
}
export async function logout() { ok(await sb.auth.signOut({ scope: 'local' })); }

export async function save(table, row) {
  const { id, ...fields } = row;
  let saved;
  if (isDemo) {
    saved = id ? { ...db[table].find(r => r.id === id), ...fields } : { id: crypto.randomUUID(), created_by: 'demo', created_at: new Date().toISOString(), ...fields };
  } else {
    const q = id ? sb.from(table).update(fields).eq('id', id) : sb.from(table).insert(fields);
    saved = ok(await q.select().single());
  }
  const before = db[table];
  db[table] = id ? before.map(r => r.id === id ? saved : r) : [...before, saved];
  if (isDemo) try { persist(); } catch (e) { db[table] = before; throw e; }
  return saved;
}

export async function saveSettings(fields) {
  const before = db.settings;
  db.settings = isDemo ? { ...before, ...fields }
    : ok(await sb.from('settings').update(fields).eq('only_row', true).select().single());
  if (isDemo) try { persist(); } catch (e) { db.settings = before; throw e; }
}

export const canDelete = row => db.me.is_admin || row.created_by === db.me.user_id;
export async function remove(table, id) {
  const files = table === 'memories' ? db.photos.filter(p => p.memory_id === id).map(p => p.path)
    : [db[table].find(r => r.id === id)?.path || db[table].find(r => r.id === id)?.avatar].filter(Boolean);
  if (!isDemo) {
    if (!ok(await sb.from(table).delete().eq('id', id).select('id')).length)
      throw new Error('Chỉ người đã thêm mục này hoặc quản trị viên mới xóa được.');
    dropFiles(files);
  }
  db[table] = db[table].filter(r => r.id !== id);
  if (table === 'memories') db.photos = db.photos.filter(p => p.memory_id !== id);
  if (table === 'people') db.people = db.people.map(p => {
    const q = { ...p };
    for (const f of ['father_id', 'mother_id', 'spouse_id']) if (q[f] === id) q[f] = null;
    return q;
  });
  if (isDemo) persist();
}
// Bản ghi đã xóa xong; lỡ còn sót file thì chỉ tốn chỗ, không làm hỏng gì
export function dropFiles(files) {
  if (!isDemo && files.length) sb.storage.from(BUCKET).remove(files).catch(console.warn);
}

// Thu nhỏ ảnh ngay trên máy: nhanh, tiết kiệm chỗ, và bỏ luôn tọa độ GPS trong ảnh
export async function upload(file, max = 1600) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error(`Không đọc được ảnh “${file.name}”. Hãy thử ảnh JPG hoặc PNG.`); }
  const s = Math.min(1, (isDemo ? Math.min(max, 900) : max) / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * s), height: Math.round(bmp.height * s) });
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  if (isDemo) return c.toDataURL('image/jpeg', 0.7);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82)), path = `${crypto.randomUUID()}.jpg`;
  ok(await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
  await sign([path]);
  return path;
}
