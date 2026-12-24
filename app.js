import config from './config.js';
import { db, isDemo, init, sync, save, saveSettings, remove, upload, dropFiles, photoUrl, canDelete, enter, savePasswords, logout } from './store.js';
import { parseDate, fmtDate, parseLunar, upcoming, isDead, anniversary, plain, kinship, layout, CARD } from './lib.js';

const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), dlg = $('#dlg'), box = $('#lightbox');

// ---------- html`` tự động escape mọi giá trị; chỉ kết quả của html`` mới được giữ nguyên ----------
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(esc).join('') : v == null || v === false ? ''
  : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const html = (t, ...v) => new Raw(t.reduce((a, s, i) => a + esc(v[i - 1]) + s));
const put = (el, h) => { el.innerHTML = esc(h); };

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  if (t.matches(':popover-open')) t.hidePopover();
  t.showPopover(); // mở lại để nằm trên cả hộp thoại
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.hidePopover(), 4500);
}
const say = e => {
  console.error(e);
  const m = e?.message || '';
  toast(/anonymous sign-ins are disabled/i.test(m) ? 'Chưa bật “Allow anonymous sign-ins” trong Supabase.'
    : /family_code/i.test(m) ? 'Mỗi mật khẩu cần từ 8 ký tự và hai mật khẩu phải khác nhau.'
    : /rate limit/i.test(m) ? 'Thử lại quá nhiều lần. Đợi ít phút rồi làm lại nhé.'
    : /fetch|network|load failed/i.test(m) ? 'Mất kết nối mạng. Kiểm tra mạng rồi thử lại.' : m || 'Có lỗi, hãy thử lại.');
};

// ---------- Mảnh ghép ----------
let k = kinship([]);
const tone = g => `g${(g - 1) % 6 + 1}`;
const initials = p => p.name.trim().split(/\s+/).slice(-1)[0].slice(0, 1).toUpperCase();
const years = p => p.birth || isDead(p) ? `${p.birth?.slice(0, 4) || '?'}${isDead(p) ? ` – ${p.death?.slice(0, 4) || '?'}` : ''}` : '';
const call = p => p.nickname || p.name;
const avatar = (p, g = k.generation(p)) => html`<span class="ava ${tone(g)} ${isDead(p) && 'gone'}" aria-hidden="true">${
  p.avatar && photoUrl(p.avatar) ? html`<img src="${photoUrl(p.avatar)}" alt="" loading="lazy">` : initials(p)}</span>`;
const chip = p => html`<a class="chip" href="#/nguoi/${p.id}">${avatar(p)}<span><b>${p.name}</b><small>${years(p)}</small></span></a>`;
const paras = s => (s || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).map(x => html`<p>${x}</p>`);
const photosOf = m => db.photos.filter(p => p.memory_id === m.id);
// Kỷ niệm chưa ghi ngày thì tính theo lúc đăng, để vừa thêm là thấy ngay
const newest = () => { const t = m => m.date || m.created_at || ''; return [...db.memories].sort((a, b) => t(b).localeCompare(t(a))); };

// Bìa vẽ sẵn cho kỷ niệm chưa có ảnh; màu theo tên để mỗi chuyến một khác
function scene(m) {
  const n = [...m.title].reduce((a, c) => (a * 31 + c.charCodeAt(0)) & 0x7fffffff, 7); // giữ số dương, vì >> bên dưới tính có dấu
  const [sky, sun, a, b, c] = [
    ['#8fd3ff', '#fff3b0', '#3fa7d6', '#1f7fb8', '#0d5c91'], ['#ffd9c2', '#fff', '#ff9b73', '#e06a3f', '#8f3a1f'],
    ['#ffe08a', '#ff7a45', '#7cc576', '#3f9a5f', '#1d6b4a'], ['#c9c4ff', '#ffe9a8', '#8d83ec', '#5d50c9', '#372d8f'],
  ][m.palette ?? (n >> 9) % 4];
  const w = (y, s) => { const h = (n >> s) % 40; return `M0 ${y + h / 2}Q80 ${y - 50 + h} 170 ${y + 8}T400 ${y - 14 + h / 3}V260H0Z`; };
  return html`<svg class="scene" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="${sky}" d="M0 0h400v260H0z"/><circle cx="${90 + n % 220}" cy="78" r="34" fill="${sun}"/><path fill="${a}" d="${w(150, 3)}"/><path fill="${b}" d="${w(188, 7)}"/><path fill="${c}" d="${w(224, 11)}"/></svg>`;
}
const coverOf = m => { const ps = photosOf(m); return ps.find(p => p.path === m.cover) || ps[0]; };
const cover = m => { const p = coverOf(m); return p && photoUrl(p.path) ? html`<img src="${photoUrl(p.path)}" alt="" loading="lazy">` : scene(m); };
const memCard = m => html`<a class="mem" href="#/ky-niem/${m.id}"><div class="pic">${cover(m)}${photosOf(m).length > 1 && html`<em>${photosOf(m).length} ảnh</em>`}</div>
  <h3>${m.title}</h3><p>${[m.place, fmtDate(m.date)].filter(Boolean).join(', ')}</p></a>`;
const when = n => n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : `${n} ngày nữa`;
const evText = e => e.kind === 'gio' ? `Giỗ ${call(e.p)}` : `${call(e.p)} tròn ${e.age} tuổi`;
const evDate = e => `${e.date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })}${e.kind === 'gio' ? ` (${e.lunar} âm lịch)` : ''}`;

// ---------- Khung bìa: ảnh bìa của nhà, rồi tới các kỷ niệm mới nhất ----------
const banner = mem => {
  const own = photoUrl(db.settings.cover || ''), n = Math.min(mem.length, 8) + 1;
  return html`<section class="banner" aria-label="Ảnh bìa và kỷ niệm"><div class="slides" tabindex="0">
    <div class="slide">${own ? html`<img src="${own}" alt="">` : scene({ title: config.familyName, palette: 1 })}<div class="cap"><h1>${config.familyName}</h1></div></div>
    ${mem.slice(0, 8).map(m => html`<a class="slide" href="#/ky-niem/${m.id}">${cover(m)}<div class="cap"><h2>${m.title}</h2><p>${[m.place, fmtDate(m.date)].filter(Boolean).join(', ')}</p></div></a>`)}</div>
    ${db.me.is_admin && html`<button class="btn look" data-act="look">Đổi ảnh bìa, giao diện</button>`}
    ${n > 1 && html`<div class="ctl"><button data-slide="-1" aria-label="Ảnh trước">‹</button><button data-slide="0">Dừng</button><button data-slide="1" aria-label="Ảnh sau">›</button></div>`}</section>`;
};
let timer;
function bannerMotion() {
  const el = $('.slides'), stop = $('[data-slide="0"]');
  if (!el || !stop) return;
  const go = d => { const n = el.children.length, i = Math.round(el.scrollLeft / el.clientWidth); el.scrollTo({ left: (i + d + n) % n * el.clientWidth }); };
  const run = on => { clearInterval(timer); timer = on ? setInterval(() => { if (!document.hidden && !dlg.open) go(1); }, 5000) : null; stop.textContent = on ? 'Dừng' : 'Chạy'; };
  for (const b of document.querySelectorAll('[data-slide]')) b.onclick = () => { if (+b.dataset.slide) { go(+b.dataset.slide); run(false); } else run(!timer); };
  el.onpointerdown = el.onfocus = () => run(false); // người xem tự lướt thì thôi tự chạy
  run(!matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// ---------- Màu giao diện và ảnh nền ----------
const THEMES = [['', 'Cam đào'], ['bien', 'Biển'], ['la', 'Vườn'], ['tet', 'Tết']];
const SIZES = [['100', 'Vừa'], ['115', 'Lớn'], ['130', 'Rất lớn']];
const mine = k => localStorage.getItem(k); // lựa chọn riêng của máy này: mau, chu, an-cai
function dress() {
  const r = document.documentElement, bg = photoUrl(db.settings.background || '');
  r.dataset.theme = mine('mau') ?? (db.settings.theme || '');
  r.style.fontSize = `${mine('chu') || 100}%`;
  r.classList.toggle('photo', !!bg);
  r.style.setProperty('--photo', bg ? `url("${bg.replace(/["\\\n]/g, encodeURIComponent)}")` : 'none');
  $('meta[name=theme-color]').content = getComputedStyle(r).getPropertyValue('--bg').trim();
}

// ---------- Trang ----------
const pages = {
  '': () => {
    const ev = upcoming(db.people), [first, ...rest] = ev, mem = newest();
    return html`${banner(mem)}
    <section class="hero ${first?.kind}">
      ${first ? html`<div><p class="count">${when(first.inDays)}</p><h2>${evText(first)}</h2><p>${evDate(first)}</p>
        <a class="btn" href="#/nguoi/${first.p.id}">Xem trang của ${call(first.p)}</a></div><a class="face" href="#/nguoi/${first.p.id}" tabindex="-1" aria-hidden="true">${avatar(first.p)}</a>`
      : html`<div><h2>Chưa có ngày nào để nhắc</h2><p>Thêm ngày sinh và ngày mất của mọi người để nơi này nhắc sinh nhật, ngày giỗ.</p>
        <button class="btn" data-act="person">Thêm người thân</button></div>`}
    </section>
    <label class="drop"><input type="file" accept="image/*" multiple data-drop><b>Nạp ảnh lên đây</b><span>Chọn ảnh từ máy<i> hoặc kéo thả vào ô này</i>, rồi xếp vào một kỷ niệm.</span></label>
    ${installCard()}${rest.length > 0 && html`<section><h2>Sắp tới</h2><ol class="soon">${rest.slice(0, 6).map(e => html`<li><a href="#/nguoi/${e.p.id}">${avatar(e.p)}<span><b>${evText(e)}</b><small>${evDate(e)}</small></span><i>${when(e.inDays)}</i></a></li>`)}</ol></section>`}
    <section><div class="head"><h2>Kỷ niệm gần đây</h2><button class="btn soft" data-act="memory">Thêm kỷ niệm</button></div>
      ${mem.length ? html`<div class="mems lead">${mem.slice(0, 5).map(memCard)}</div>` : html`<p class="empty">Chưa có kỷ niệm nào. Bắt đầu từ chuyến đi gần nhất của cả nhà nhé.</p>`}</section>`;
  },

  'pha-he': id => {
    const roots = k.roots();
    if (!roots.length) return html`<p class="empty">Cây chưa có ai. Hãy thêm người lớn tuổi nhất mà bạn biết trước.</p><p class="center"><button class="btn" data-act="person">Thêm người thân</button></p>`;
    const root = k.get(id) || roots[0], t = layout(root, k);
    return html`<div class="tree" style="--w:${CARD.w}px;--h:${CARD.h}px">
      <div class="branches"><label>Nhánh <select id="branch">${[...new Set([...roots, root])].map(r => html`<option value="${r.id}" ${r === root && 'selected'}>${call(r)}${k.spouses(r)[0] && ` và ${call(k.spouses(r)[0])}`}</option>`)}</select></label></div>
      <div class="canvas"><div class="world" data-w="${t.width}" data-h="${t.height}" data-root="${t.cards[0].x + CARD.w / 2}">
        <svg width="${t.width}" height="${t.height}" aria-hidden="true">${t.links.map(l => {
          if (l.kind === 'mate') return html`<path class="mate" d="M${l.x1} ${l.y}H${l.x2}"/>`;
          const y = l.y2 - 36, d = Math.sign(l.x2 - l.x1), r = Math.min(14, Math.abs(l.x2 - l.x1) / 2);
          return html`<path class="${tone(l.gen)}" d="M${l.x1} ${l.y1}V${y - r}q0 ${r} ${d * r} ${r}H${l.x2 - d * r}q${d * r} 0 ${d * r} ${r}V${l.y2}"/>`;
        })}</svg>
        ${t.cards.map(c => html`<a class="card ${tone(c.gen)} ${c.inlaw && 'inlaw'}" style="left:${c.x}px;top:${c.y}px" href="#/nguoi/${c.p.id}" draggable="false">${avatar(c.p, c.gen)}<b>${c.p.name}</b><small>${years(c.p)}</small></a>`)}
      </div></div>
      <div class="zoom"><button data-zoom="1.3" aria-label="Phóng to">+</button><button data-zoom="0.77" aria-label="Thu nhỏ">−</button><button data-zoom="0" aria-label="Xem toàn bộ cây">⤢</button></div>
      <button class="btn fab" data-act="person">Thêm người</button></div>`;
  },

  'moi-nguoi': () => {
    const gens = Map.groupBy ? Map.groupBy(db.people, p => k.generation(p)) : db.people.reduce((m, p) => { const g = k.generation(p); return m.set(g, [...(m.get(g) || []), p]); }, new Map());
    return html`<div class="head"><h1>Mọi người</h1><button class="btn" data-act="person">Thêm người</button></div>
    <input id="q" type="search" placeholder="Tìm theo tên, quê, nghề. Không cần gõ dấu" aria-label="Tìm người">
    ${[...gens].sort((a, b) => a[0] - b[0]).map(([g, ps]) => html`<section class="gen"><h2 class="${tone(g)}">Đời thứ ${g}</h2><div class="chips">${ps.sort((a, b) => (a.birth || '9').localeCompare(b.birth || '9')).map(p =>
      html`<div data-s="${plain([p.name, p.nickname, p.hometown, p.job].join(' '))}">${chip(p)}</div>`)}</div></section>`)}
    <p class="empty" id="none" ${db.people.length > 0 && 'hidden'}>${db.people.length ? 'Không tìm thấy ai.' : 'Chưa có ai ở đây. Hãy thêm người đầu tiên.'}</p>`;
  },

  nguoi: id => {
    const p = k.get(id);
    if (!p) return lost;
    const facts = [['Ngày sinh', fmtDate(p.birth)], ['Ngày mất', fmtDate(p.death)], ['Ngày giỗ', isDead(p) && anniversary(p) && `${anniversary(p)} âm lịch`], ['Quê quán', p.hometown], ['Nghề nghiệp', p.job]].filter(f => f[1]);
    const rel = [['Cha mẹ', k.parents(p)], ['Vợ chồng', k.spouses(p)], ['Con', k.children(p)], ['Anh chị em', k.siblings(p)]].filter(r => r[1].length);
    const mem = newest().filter(m => m.people?.includes(p.id)), g = k.generation(p);
    return html`<article>
    <header class="who ${tone(g)}">${avatar(p, g)}<div><p>Đời thứ ${g}</p><h1>${p.name}</h1>${p.nickname && html`<p>Cả nhà gọi là ${p.nickname}</p>`}</div></header>
    <div class="acts"><a class="btn soft" href="#/pha-he/${p.id}">Xem con cháu trên cây</a><button class="btn soft" data-act="person" data-id="${p.id}">Sửa thông tin</button><button class="btn soft" data-act="child" data-id="${p.id}">Thêm con</button>${canShare && html`<button class="btn soft" data-act="share" data-title="${p.name}">Chia sẻ</button>`}${canDelete(p) && html`<button class="btn soft danger" data-act="del-person" data-id="${p.id}">Xóa</button>`}</div>
    <div class="cols"><div class="bio"><h2>Tiểu sử</h2>${p.bio ? paras(p.bio) : html`<p class="empty left">Chưa ai viết về ${call(p)}. Bạn nhớ điều gì thì kể ở đây nhé.</p><button class="btn" data-act="person" data-id="${p.id}">Viết tiểu sử</button>`}</div>
    <aside>${facts.length > 0 && html`<dl>${facts.map(([a, b]) => html`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>`}
      ${rel.map(([t, ps]) => html`<h2>${t}</h2><div class="chips">${ps.map(chip)}</div>`)}</aside></div>
    ${mem.length > 0 && html`<section><h2>Kỷ niệm có ${call(p)}</h2><div class="mems">${mem.map(memCard)}</div></section>`}</article>`;
  },

  'ky-niem': id => {
    if (!id) return html`<div class="head"><h1>Kỷ niệm</h1><button class="btn" data-act="memory">Thêm kỷ niệm</button></div>
      ${db.memories.length ? [...newest().reduce((m, x) => { const y = x.date?.slice(0, 4) || 'Chưa rõ năm'; return m.set(y, [...(m.get(y) || []), x]); }, new Map())].map(([y, ms]) => html`<section class="year"><h2>${y}</h2><div class="mems">${ms.map(memCard)}</div></section>`)
      : html`<p class="empty">Chưa có kỷ niệm nào. Bắt đầu từ chuyến đi gần nhất của cả nhà nhé.</p>`}`;
    const m = db.memories.find(x => x.id === id);
    if (!m) return lost;
    const ps = photosOf(m), who = (m.people || []).map(k.get).filter(Boolean);
    return html`<article>
    <header class="trip"><div class="pic">${cover(m)}</div><div><h1>${m.title}</h1><p>${[m.place, fmtDate(m.date)].filter(Boolean).join(', ')}</p></div></header>
    <div class="acts"><label class="btn">Thêm ảnh<input type="file" accept="image/*" multiple hidden data-add="${m.id}"></label><button class="btn soft" data-act="memory" data-id="${m.id}">Sửa</button>${canShare && html`<button class="btn soft" data-act="share" data-title="${m.title}">Chia sẻ</button>`}${canDelete(m) && html`<button class="btn soft danger" data-act="del-memory" data-id="${m.id}">Xóa</button>`}</div>
    <div class="cols"><div class="bio">${paras(m.story)}</div>${who.length > 0 && html`<aside><h2>Có mặt</h2><div class="chips">${who.map(chip)}</div></aside>`}</div>
    ${ps.length > 0 && html`<div class="photos">${ps.map((p, i) => html`<button data-photo="${i}" data-mem="${m.id}" aria-label="Mở ảnh ${i + 1}"><img src="${photoUrl(p.path)}" alt="Ảnh ${i + 1}, ${m.title}" loading="lazy"></button>`)}</div>`}</article>`;
  },
};
const lost = html`<p class="empty">Không tìm thấy trang này, có thể mục đã bị xóa.</p><p class="center"><a class="btn" href="#/">Về trang nhà</a></p>`;

const ICON = {
  '': 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', 'pha-he': 'M12 8v4M6 16v-4h12v4M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6z',
  'moi-nguoi': 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 3.500a4 4 0 010 7M18 14.500c2.500 1 4 3.500 4 6.500', 'ky-niem': 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M16 9h.01',
};
const TABS = [['', 'Nhà'], ['pha-he', 'Phả hệ'], ['moi-nguoi', 'Mọi người'], ['ky-niem', 'Kỷ niệm']];

function render() {
  if (!db.me) return;
  clearInterval(timer);
  dress();
  k = kinship(db.people);
  const [page = '', id] = location.hash.replace(/^#\/?/, '').split('/'), tab = page === 'nguoi' ? 'moi-nguoi' : page;
  put($('#bar'), html`<a class="brand" href="#/"><img src="icon.svg?v=2" alt="" width="34" height="34">${config.familyName}</a>
    ${id && page !== 'pha-he' && html`<button class="back" data-act="back" aria-label="Quay lại">‹</button>`}
    <nav aria-label="Chính">${TABS.map(([h, t], i) => html`${i === 2 && html`<button class="plus" data-act="add" aria-label="Thêm ảnh, kỷ niệm hoặc người thân"><span>+</span></button>`}<a href="#/${h}" ${h === tab && html`aria-current="page"`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[h]}"/></svg>${t}</a>`)}</nav>
    <button class="me" data-act="menu" aria-label="Cài đặt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5"/></svg></button>`);
  document.body.className = page === 'pha-he' ? 'full' : '';
  put(view, html`${isDemo && page === '' && html`<p class="note">Bạn đang xem thử với một gia đình mẫu. Dữ liệu thêm vào chỉ nằm trên máy này; làm theo README để kết nối và dùng thật.</p>`}${Object.hasOwn(pages, page) ? pages[page](id) : lost}`);
  if (page === 'pha-he') treeMotion();
  if (page === '') bannerMotion();
}
// Nhớ chỗ đang cuộn của từng trang, để bấm quay lại là về đúng chỗ cũ
history.scrollRestoration = 'manual';
let scrolled;
addEventListener('scroll', () => { clearTimeout(scrolled); scrolled = setTimeout(() => history.replaceState({ y: scrollY }, ''), 80); }, { passive: true });
addEventListener('hashchange', () => {
  clearTimeout(scrolled);
  dlg.close(); box.close();
  if (location.hash.startsWith('#/vao/')) return start().catch(say);
  render(); scrollTo(0, history.state?.y || 0); view.focus({ preventScroll: true });
});

// ---------- Kéo, chụm hai ngón, lăn chuột trên cây ----------
function treeMotion() {
  const cv = $('.canvas'), wd = $('.world');
  if (!cv) return;
  const W = +wd.dataset.w, H = +wd.dataset.h, pts = new Map();
  let s, x, y, moved = false, start;
  const draw = () => { wd.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
  const fit = min => {
    const r = cv.getBoundingClientRect(), pad = 24;
    s = Math.max(min, Math.min(1, (r.width - pad * 2) / W, (r.height - pad * 2 - 60) / H));
    // Cây rộng hơn màn hình thì đặt người đầu nhánh vào giữa
    x = W * s > r.width - pad ? r.width / 2 - (+wd.dataset.root + 75) * s : (r.width - W * s) / 2;
    y = Math.max(76, (r.height - H * s) / 2);
    draw();
  };
  const zoom = (f, cx, cy) => {
    const n = Math.min(2.5, Math.max(0.12, s * f));
    x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n;
    draw();
  };
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const drop = e => pts.delete(e.pointerId);
  cv.onpointerdown = e => { if (!pts.size) { moved = false; start = at(e); } pts.set(e.pointerId, at(e)); };
  cv.onpointermove = e => {
    if (!pts.has(e.pointerId)) return;
    const old = [...pts.values()], prev = pts.get(e.pointerId), now = at(e);
    if (!moved && old.length < 2 && Math.hypot(now[0] - start[0], now[1] - start[1]) < 7) return;
    if (!moved) { moved = true; for (const id of pts.keys()) cv.setPointerCapture(id); }
    pts.set(e.pointerId, now);
    if (old.length === 1) { x += now[0] - prev[0]; y += now[1] - prev[1]; draw(); return; }
    const cur = [...pts.values()], mid = p => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], len = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1;
    x += mid(cur)[0] - mid(old)[0]; y += mid(cur)[1] - mid(old)[1];
    zoom(len(cur) / len(old), ...mid(cur));
  };
  cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = drop;
  cv.onpointerleave = e => { if (!moved) drop(e); };
  cv.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  cv.ondragstart = e => e.preventDefault();
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), ...at(e)); }, { passive: false });
  // Dùng phím Tab tới thẻ nằm ngoài màn hình thì đưa thẻ vào giữa
  cv.addEventListener('focusin', e => {
    if (!e.target.matches(':focus-visible')) return;
    const r = cv.getBoundingClientRect(), c = e.target;
    cv.scrollTo(0, 0);
    x = r.width / 2 - (c.offsetLeft + CARD.w / 2) * s; y = r.height / 2 - (c.offsetTop + CARD.h / 2) * s; draw();
  });
  for (const b of document.querySelectorAll('[data-zoom]')) b.onclick = () => +b.dataset.zoom ? zoom(+b.dataset.zoom, cv.clientWidth / 2, cv.clientHeight / 2) : fit(0);
  $('#branch').onchange = e => { location.hash = `#/pha-he/${e.target.value}`; };
  fit(0.62);
}

// ---------- Biểu mẫu ----------
const field = (label, name, val, attrs = '', hint) => html`<label>${label}<input name="${name}" value="${val}" ${new Raw(attrs)}>${hint && html`<small>${hint}</small>`}</label>`;
function form(title, body, onsave, button = 'Lưu') {
  dlg.dirty = false;
  put(dlg, html`<form method="dialog"><header><h2>${title}</h2><button type="button" class="x" data-close aria-label="Đóng">×</button></header>${body}<footer><button type="button" class="btn soft" data-close>Hủy</button><button class="btn">${button}</button></footer></form>`);
  $('form', dlg).oninput = () => { dlg.dirty = true; };
  $('form', dlg).onsubmit = async e => {
    e.preventDefault();
    const f = e.target, go = $('footer .btn:last-child', f);
    if (go.disabled) return;
    go.disabled = true; go.textContent = 'Đang lưu…';
    try { await onsave(new FormData(f), f); dlg.dirty = false; dlg.close(); } catch (err) { say(err); }
    go.disabled = false; go.textContent = button;
  };
  if (!dlg.open) dlg.showModal();
}
const text = (d, n) => String(d.get(n) || '').trim();
function dateOf(d, n, parse = parseDate) {
  const v = parse(text(d, n));
  if (v === null) throw new Error(parse === parseDate ? `Ngày “${text(d, n)}” chưa đúng. Nhập như 12/3/1950, 3/1950 hoặc 1950.` : `Ngày giỗ “${text(d, n)}” chưa đúng. Nhập ngày/tháng, ví dụ 15/7.`);
  return v || null;
}
const opts = (list, cur, none = 'Chưa rõ') => html`<option value="">${none}</option>${[...list].sort((a, b) => a.name.localeCompare(b.name, 'vi')).map(p => html`<option value="${p.id}" ${p.id === cur && 'selected'}>${p.name}${years(p) && ` (${years(p)})`}</option>`)}`;

function editPerson(p = {}, preset = {}) {
  const v = { ...preset, ...p }, me = p.id && k.get(p.id);
  const not = new Set(me ? [me, ...k.descendants(me)] : []); // không thể là con của chính con cháu mình
  const others = db.people.filter(x => !not.has(x)), mates = db.people.filter(x => x.id !== p.id);
  // Vợ/chồng chỉ lưu ở một phía; nếu đang lưu ở phía kia thì hiện ra cho biết
  const inbound = me ? db.people.filter(x => x.spouse_id === me.id) : [];
  form(p.id ? `Sửa thông tin ${p.name}` : 'Thêm người thân', html`
    ${field('Họ và tên', 'name', v.name, 'required maxlength="120" autocomplete="off"')}
    <div class="two">${field('Tên thường gọi', 'nickname', v.nickname, 'maxlength="60" placeholder="Bà Tư, Bống…"')}
      <label>Giới tính<select name="gender"><option value="">Chưa rõ</option><option value="m" ${v.gender === 'm' && 'selected'}>Nam</option><option value="f" ${v.gender === 'f' && 'selected'}>Nữ</option></select></label></div>
    <label>Ảnh chân dung<input type="file" name="photo" accept="image/*"></label>
    ${field('Ngày sinh', 'birth', fmtDate(v.birth), 'placeholder="12/3/1950" autocomplete="off"', 'Chỉ nhớ năm thì nhập năm, ví dụ 1950.')}
    <label class="check"><input type="checkbox" name="deceased" ${isDead(v) && 'checked'}>Đã mất</label>
    <div class="two ifdead">${field('Ngày mất (dương lịch)', 'death', fmtDate(v.death), 'placeholder="24/8/2010" autocomplete="off"')}
      ${field('Ngày giỗ (âm lịch)', 'death_lunar', v.death_lunar, 'placeholder="15/7" autocomplete="off"', 'Để trống thì tự tính từ ngày mất.')}</div>
    <div class="two"><label>Cha<select name="father_id">${opts(others.filter(x => x.gender !== 'f'), v.father_id)}</select></label>
      <label>Mẹ<select name="mother_id">${opts(others.filter(x => x.gender !== 'm'), v.mother_id)}</select></label></div>
    <label>Vợ hoặc chồng<select name="spouse_id">${opts(mates, v.spouse_id, inbound.length ? `Đã ghép với ${inbound.map(x => x.name).join(', ')}` : 'Không có')}</select>${inbound.length > 0 && html`<small>Muốn bỏ ghép đôi, hãy sửa ở trang của ${inbound.map(x => x.name).join(', ')}.</small>`}</label>
    <div class="two">${field('Quê quán', 'hometown', v.hometown, 'maxlength="200"')}${field('Nghề nghiệp', 'job', v.job, 'maxlength="200"')}</div>
    <label>Tiểu sử<textarea name="bio" rows="7" maxlength="50000" placeholder="Tuổi thơ, công việc, món tủ, câu nói hay nhắc…">${v.bio}</textarea></label>`,
  async d => {
    const dead = d.has('deceased'), row = { deceased: dead, birth: dateOf(d, 'birth'), death: dead ? dateOf(d, 'death') : null, death_lunar: dead ? dateOf(d, 'death_lunar', parseLunar) : null };
    for (const n of ['name', 'nickname', 'gender', 'father_id', 'mother_id', 'spouse_id', 'hometown', 'job', 'bio']) row[n] = text(d, n) || null;
    if (!row.name) throw new Error('Hãy nhập họ và tên.');
    if (p.id) row.id = p.id;
    const file = d.get('photo');
    if (file?.size) row.avatar = await upload(file, 600);
    const saved = await save('people', row);
    if (row.avatar && p.avatar) dropFiles([p.avatar]);
    if (location.hash === `#/nguoi/${saved.id}`) render(); else location.hash = `#/nguoi/${saved.id}`;
    toast(`Đã lưu ${saved.name}.`);
  });
}

function editMemory(m = {}) {
  const tagged = new Set(m.people);
  form(m.id ? 'Sửa kỷ niệm' : 'Thêm kỷ niệm', html`
    ${field('Tên kỷ niệm', 'title', m.title, 'required maxlength="200" placeholder="Đà Lạt mùa hoa dã quỳ" autocomplete="off"')}
    <div class="two">${field('Thời gian', 'date', fmtDate(m.date), 'placeholder="14/6/2025" autocomplete="off"', 'Có thể chỉ nhập tháng/năm hoặc năm.')}${field('Địa điểm', 'place', m.place, 'maxlength="200"')}</div>
    <label>Chuyện đã xảy ra<textarea name="story" rows="6" maxlength="50000">${m.story}</textarea></label>
    ${!m.id && html`<label>Ảnh<input type="file" name="photos" accept="image/*" multiple></label>`}
    <fieldset><legend>Ai có mặt?</legend><div class="tags">${[...db.people].sort((a, b) => (b.birth || '').localeCompare(a.birth || '')).map(p => html`<label><input type="checkbox" name="people" value="${p.id}" ${tagged.has(p.id) && 'checked'}><span>${call(p)}</span></label>`)}</div></fieldset>`,
  async d => {
    const row = { title: text(d, 'title'), date: dateOf(d, 'date'), place: text(d, 'place') || null, story: text(d, 'story') || null, people: d.getAll('people') };
    if (!row.title) throw new Error('Hãy đặt tên cho kỷ niệm.');
    if (m.id) row.id = m.id;
    const saved = await save('memories', row);
    // Kỷ niệm đã lưu; ảnh nào lỗi thì báo và thêm lại được ở trang kỷ niệm
    const ok = await addPhotos(saved.id, d.getAll('photos').filter(f => f.size));
    if (location.hash === `#/ky-niem/${saved.id}`) render(); else location.hash = `#/ky-niem/${saved.id}`;
    if (ok) toast('Đã lưu kỷ niệm.');
  });
}
// Ô nạp ảnh ở trang nhà: xếp cả loạt vào kỷ niệm mới hoặc kỷ niệm có sẵn
function sortPhotos(files) {
  files = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!files.length) return toast('Hãy chọn tệp ảnh.');
  const urls = files.slice(0, 12).map(f => URL.createObjectURL(f));
  form(`Nạp ${files.length} ảnh`, html`
    <div class="thumbs">${urls.map(u => html`<img src="${u}" alt="">`)}${files.length > 12 && html`<span>+${files.length - 12}</span>`}</div>
    <label>Xếp vào<select name="into"><option value="">Kỷ niệm mới</option>${newest().map(m => html`<option value="${m.id}">${m.title}${m.date && ` (${fmtDate(m.date)})`}</option>`)}</select></label>
    <fieldset class="fresh">${field('Tên kỷ niệm', 'title', '', 'required maxlength="200" autocomplete="off"')}
      <div class="two">${field('Thời gian', 'date', '', 'placeholder="14/6/2025" autocomplete="off"', 'Có thể chỉ nhập tháng/năm hoặc năm.')}${field('Địa điểm', 'place', '', 'maxlength="200"')}</div></fieldset>`,
  async d => {
    let id = d.get('into');
    if (!id) {
      const row = { title: text(d, 'title'), date: dateOf(d, 'date'), place: text(d, 'place') || null };
      if (!row.title) throw new Error('Hãy đặt tên cho kỷ niệm.');
      id = (await save('memories', row)).id;
    }
    const ok = await addPhotos(id, files);
    location.hash = `#/ky-niem/${id}`;
    if (ok) toast(`Đã nạp ${files.length} ảnh.`);
  }, 'Nạp ảnh');
  $('[name=into]', dlg).onchange = e => { const f = $('.fresh', dlg); f.disabled = f.hidden = !!e.target.value; };
  dlg.addEventListener('close', () => urls.forEach(u => URL.revokeObjectURL(u)), { once: true });
}

function editLook() {
  const s = db.settings, pick = (label, name, hint) => html`<div><label>${label}<input type="file" name="${name}" accept="image/*"><small>${hint}</small></label>
    ${s[name] && html`<label class="check"><input type="checkbox" name="no-${name}">Bỏ ảnh đang dùng</label>`}</div>`;
  form('Ảnh bìa và giao diện', html`
    <fieldset><legend>Màu giao diện</legend><div class="tags">${THEMES.map(([v, t]) => html`<label><input type="radio" name="theme" value="${v}" ${v === (s.theme || '') && 'checked'}><span class="sw" data-theme="${v}">${t}</span></label>`)}</div></fieldset>
    ${pick('Ảnh bìa', 'cover', 'Hiện lớn ở đầu trang nhà. Ảnh ngang là đẹp nhất.')}
    ${pick('Ảnh nền', 'background', 'Nằm phía sau mọi trang.')}`,
  async d => {
    const row = { theme: d.get('theme') || '' }, old = [];
    for (const n of ['cover', 'background']) {
      if (d.get(n)?.size) row[n] = await upload(d.get(n)); else if (d.has(`no-${n}`)) row[n] = null; else continue;
      if (s[n]) old.push(s[n]);
    }
    await saveSettings(row);
    dropFiles(old);
    render();
    toast('Đã đổi giao diện cho cả nhà.');
  });
}
async function addPhotos(memory_id, files) {
  const bad = [];
  for (const [i, f] of files.entries()) {
    toast(`Đang tải ảnh ${i + 1}/${files.length}…`);
    try { await save('photos', { memory_id, path: await upload(f) }); } catch (e) { console.error(e); bad.push(e.message); }
  }
  if (bad.length) toast(`${bad.length}/${files.length} ảnh chưa tải lên được. ${bad[0]}`);
  return !bad.length;
}
const confirmDel = (what, note, go) => form(`Xóa ${what}?`, html`<p>${note} Việc này không hoàn tác được.</p>`, go, 'Xóa');

function showPhoto(memId, i) {
  const ps = db.photos.filter(p => p.memory_id === memId), n = ps.length, p = ps[(i + n) % n];
  if (!p) return box.close();
  i = (i + n) % n;
  put(box, html`<img src="${photoUrl(p.path)}" alt="Ảnh ${i + 1} trên ${n}"><div class="lbar"><button data-go="-1" aria-label="Ảnh trước">‹</button><span>${i + 1} / ${n}</span><button data-go="1" aria-label="Ảnh sau">›</button>${n > 1 && html`<button data-cover>Đặt làm bìa</button>`}${canDelete(p) && html`<button data-rm>Xóa ảnh</button>`}<button data-x>Đóng</button></div>`);
  const go = d => showPhoto(memId, i + d);
  box.onclick = async e => {
    const b = e.target.closest('button');
    if (e.target === box || b?.matches('[data-x]')) box.close();
    else if (b?.dataset.go) go(+b.dataset.go);
    else if (b?.matches('[data-cover]')) try { await save('memories', { id: memId, cover: p.path }); render(); toast('Đã đặt làm bìa kỷ niệm.'); } catch (err) { say(err); }
    else if (b?.matches('[data-rm]') && confirm('Xóa ảnh này?')) try { await remove('photos', p.id); render(); showPhoto(memId, i); } catch (err) { say(err); }
  };
  box.onkeydown = e => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); };
  let sx;
  box.ontouchstart = e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; };
  box.ontouchend = e => { const d = sx === null ? 0 : e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) go(d < 0 ? 1 : -1); };
  if (!box.open) box.showModal();
}

// ---------- Cài lên điện thoại, chia sẻ, mời người thân ----------
const ua = navigator.userAgent, inApp = !!window.GiaDinhApp, isAndroid = /android/i.test(ua), isIOS = /iphone|ipad|ipod/i.test(ua);
const inChat = /zalo|fban|fbav|messenger/i.test(ua); // trình duyệt nằm trong Zalo, Facebook thì không cài được
const installed = () => inApp || navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const canShare = inApp || !!navigator.share;
let ask; // lời mời cài của Chrome
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
addEventListener('appinstalled', () => { ask = null; localStorage.setItem('an-cai', 1); $('.install')?.remove(); toast('Đã cài. Mở từ màn hình chính nhé.'); });
const installCard = () => !installed() && (isAndroid || isIOS) && !mine('an-cai') && html`<section class="install"><img src="icon.svg?v=2" alt="" width="52" height="52"><div><b>Cài lên điện thoại</b><small>Chạm một cái là mở, không cần tìm link.</small></div><button class="btn" data-act="install">Cài</button><button class="x" data-act="no-install" aria-label="Ẩn lời mời cài">×</button></section>`;
const send = (title, text, url) => inApp ? window.GiaDinhApp.share(`${text}\n${url}`) : navigator.share({ title, text, url }).catch(e => { if (e.name !== 'AbortError') throw e; });
const site = () => location.origin + location.pathname;
function closeSheet() {
  if (dlg.dirty && !confirm('Bỏ những gì vừa nhập?')) return;
  dlg.dirty = false;
  dlg.close();
}
dlg.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });
dlg.addEventListener('click', e => { if (e.target === dlg) closeSheet(); }); // chạm ra ngoài để đóng
// Nút Back của app Android gọi hàm này: đóng hộp đang mở trước, rồi mới lùi trang
window.goBack = () => { if (box.open) box.close(); else if (dlg.open) closeSheet(); else if (location.hash.length > 2) history.back(); else return false; return true; };
const sheet = (title, body) => { dlg.dirty = false; put(dlg, html`<div class="menu"><header><h2>${title}</h2><button class="x" data-close aria-label="Đóng">×</button></header>${body}</div>`); if (!dlg.open) dlg.showModal(); };
const radios = (name, list, cur) => html`<div class="tags">${list.map(([v, t, sw]) => html`<label><input type="radio" name="${name}" value="${v}" ${v === cur && 'checked'}><span ${sw && html`class="sw" data-theme="${v}"`}>${t}</span></label>`)}</div>`;

const acts = {
  back: () => { if (history.length > 1) history.back(); else location.hash = '#/'; },
  add: () => sheet('Thêm vào nhà', html`<div class="big">
    <label><input type="file" accept="image/*" multiple data-drop><b>Nạp ảnh</b><small>Chọn nhiều ảnh một lúc</small></label>
    <button data-act="memory"><b>Viết kỷ niệm</b><small>Chuyến đi, ngày lễ, chuyện vui</small></button>
    <button data-act="person"><b>Thêm người thân</b><small>Vào phả hệ, kèm tiểu sử</small></button></div>`),
  share: (_, b) => send(b.dataset.title, `${b.dataset.title}, trên trang ${config.familyName}`, location.href),
  invite: () => {
    const url = `${site()}#/vao/${encodeURIComponent(db.codes.code)}`, text = `Mời vào trang ${config.familyName}. Chạm vào link là vào được ngay. Nếu trang hỏi mật khẩu, nhập: ${db.codes.code}`;
    if (canShare) return send(config.familyName, text, url);
    return navigator.clipboard.writeText(`${text}\n${url}`).then(() => toast('Đã chép lời mời. Dán vào Zalo để gửi.'));
  },
  'no-install': () => { localStorage.setItem('an-cai', 1); $('.install').remove(); },
  install: async () => {
    if (ask) { const a = ask; ask = null; a.prompt(); if ((await a.userChoice).outcome === 'accepted') return; }
    sheet('Cài lên điện thoại', inChat ? html`<p>Bạn đang mở trong Zalo hoặc Facebook, ở đây không cài được.</p><ol><li>Bấm nút <b>⋯</b> hoặc <b>⋮</b> ở góc màn hình.</li><li>Chọn <b>Mở bằng trình duyệt</b>.</li><li>Bấm <b>Cài</b> lần nữa.</li></ol>`
      : isIOS ? html`<ol><li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên) của Safari.</li><li>Kéo xuống, chọn <b>Thêm vào MH chính</b>.</li><li>Bấm <b>Thêm</b>.</li></ol>`
      : html`<p><b>Cách nhanh nhất:</b> trong Chrome, bấm <b>⋮</b> ở góc phải trên, chọn <b>Thêm vào màn hình chính</b> rồi <b>Cài đặt</b>.</p>
        ${config.apk && html`<p><b>Hoặc cài bằng tệp APK.</b> Mở tệp vừa tải, nếu máy hỏi thì cho phép cài từ nguồn này.</p><a class="btn" href="${config.apk}" download>Tải tệp APK cho Android</a>`}`);
  },
  person: id => editPerson(k.get(id)),
  child: id => {
    const p = k.get(id), s = k.spouses(p), f = p.gender === 'f';
    editPerson({}, { [f ? 'mother_id' : 'father_id']: p.id, ...(s.length === 1 && { [f ? 'father_id' : 'mother_id']: s[0].id }) });
  },
  look: editLook,
  codes: () => form('Đổi mật khẩu', html`
    ${field('Mật khẩu gia đình', 'code', db.codes.code, 'required minlength="8" maxlength="80" autocomplete="off" autocapitalize="none"', 'Cả nhà dùng chung. Chọn câu dễ nhớ như “hoa giấy trước cổng”; gõ hoa thường hay cách trống đều được.')}
    ${field('Mật khẩu quản trị', 'admin_code', db.codes.admin_code, 'required minlength="8" maxlength="80" autocomplete="off" autocapitalize="none"', 'Chỉ mình bạn giữ. Nhập vào cùng ô đó để có quyền quản trị trên máy mới.')}
    <p>Những máy đã vào rồi thì vẫn vào bình thường.</p>`, async d => { await savePasswords({ code: text(d, 'code'), admin_code: text(d, 'admin_code') }); toast('Đã đổi mật khẩu.'); }),
  memory: id => editMemory(db.memories.find(m => m.id === id)),
  'del-person': id => confirmDel(k.get(id).name, 'Tiểu sử và ảnh chân dung sẽ mất, con cái vẫn còn nhưng không nối với người này nữa.', async () => { await remove('people', id); location.hash = '#/moi-nguoi'; }),
  'del-memory': id => confirmDel('kỷ niệm này', 'Câu chuyện và tất cả ảnh bên trong sẽ mất.', async () => { await remove('memories', id); location.hash = '#/ky-niem'; }),
  menu: () => sheet('Cài đặt', html`
    <fieldset><legend>Màu trên máy này</legend>${radios('mau', [['nha', 'Theo gia đình'], ...THEMES.map(t => [...t, 1]), ['dem', 'Ban đêm', 1]], mine('mau') ?? 'nha')}</fieldset>
    <fieldset><legend>Cỡ chữ</legend>${radios('chu', SIZES, mine('chu') || '100')}</fieldset>
    ${!installed() && html`<button class="btn" data-act="install">Cài lên điện thoại</button>`}
    ${db.codes && html`<fieldset class="own"><legend>Dành cho quản trị</legend><p>Mật khẩu gia đình: <code>${db.codes.code}</code></p>
      <button class="btn" data-act="invite">Mời người thân qua Zalo</button><button class="btn soft" data-act="codes">Đổi mật khẩu</button></fieldset>`}
    ${db.me.is_admin && html`<button class="btn soft" data-act="look">Đổi ảnh bìa, màu của cả nhà</button>`}
    ${!inApp && html`<button class="btn soft" data-act="backup">Tải bản sao lưu</button>`}
    ${!isDemo && html`<button class="btn soft" data-act="logout">Thoát trên máy này</button>`}`),
  // ponytail: sao lưu chữ và danh sách ảnh, không gồm file ảnh; tải ảnh hàng loạt thì dùng Supabase Storage
  backup: () => {
    const { people, memories, photos, settings } = db, a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ people, memories, photos, settings }, null, 2)], { type: 'application/json' }));
    a.download = `gia-dinh-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  logout: async () => { await logout(); location.reload(); },
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act],[data-close],[data-photo]');
  if (!b) return;
  if ('close' in b.dataset) return closeSheet();
  if (b.dataset.photo) return showPhoto(b.dataset.mem, +b.dataset.photo);
  try { await acts[b.dataset.act](b.dataset.id, b); } catch (err) { say(err); }
});
for (const t of ['dragover', 'drop']) document.addEventListener(t, e => {
  if (!e.dataTransfer?.types.includes('Files') || e.target.matches?.('dialog input[type=file]')) return;
  e.preventDefault(); // thả trượt ra ngoài ô cũng không làm trình duyệt rời trang
  if (t === 'drop' && e.target.closest?.('.drop')) sortPhotos(e.dataTransfer.files);
});
document.addEventListener('change', async e => {
  if (['mau', 'chu'].includes(e.target.name)) {
    if (e.target.value === 'nha') localStorage.removeItem('mau'); else localStorage.setItem(e.target.name, e.target.value);
    return dress();
  }
  if ('drop' in e.target.dataset) { const fs = [...e.target.files]; e.target.value = ''; return fs.length && sortPhotos(fs); }
  const id = e.target.dataset.add;
  if (!id) return;
  const files = [...e.target.files], ok = await addPhotos(id, files);
  render();
  if (ok) toast(`Đã thêm ${files.length} ảnh.`);
});
document.addEventListener('input', e => {
  if (e.target.id !== 'q') return;
  const q = plain(e.target.value).split(/\s+/);
  let n = 0;
  for (const c of document.querySelectorAll('[data-s]')) { c.hidden = !q.every(w => c.dataset.s.includes(w)); n += !c.hidden; }
  for (const g of document.querySelectorAll('.gen')) g.hidden = !$('[data-s]:not([hidden])', g);
  $('#none').hidden = n > 0;
});

// ---------- Cửa vào ----------
function gate() {
  document.body.className = 'gate';
  put(view, html`<form class="door"><img src="icon.svg?v=2" alt="" width="84" height="84"><h1>${config.familyName}</h1>
    ${field('Mật khẩu gia đình', 'pw', '', 'required autofocus autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false"')}
    <p class="bad" role="alert"></p><button class="btn">Vào nhà</button><small>Chỉ cần nhập một lần trên máy này.</small></form>`);
  $('.door').onsubmit = async e => {
    e.preventDefault();
    const b = $('.btn', e.target), bad = $('.bad');
    b.disabled = true; bad.textContent = '';
    try {
      const r = await enter(text(new FormData(e.target), 'pw'));
      if (r === 'ok') return await start();
      bad.textContent = r === 'locked' ? 'Đã nhập sai quá nhiều lần. Một tiếng nữa hãy thử lại nhé.' : 'Mật khẩu chưa đúng. Bạn xem lại rồi nhập lần nữa nhé.';
    } catch (err) { say(err); } finally { b.disabled = false; }
  };
}
async function start() {
  dress();
  // Link mời #/vao/<mật khẩu>: vào thẳng, rồi xóa mật khẩu khỏi thanh địa chỉ
  const link = location.hash.match(/^#\/vao\/(.+)/);
  if (link) history.replaceState(null, '', '#/');
  let state = await init();
  if (state === 'locked' && link) {
    let pass = ''; try { pass = decodeURIComponent(link[1]); } catch { /* link bị cắt cụt */ }
    if (pass && await enter(pass) === 'ok') state = await init();
    else { gate(); $('.bad').textContent = 'Link mời đã cũ. Bạn hỏi lại mật khẩu mới nhé.'; return; }
  }
  if (state === 'locked') return gate();
  render();
  if (state === 'cached') await update();
}
async function update() {
  if (!navigator.onLine) return toast('Đang không có mạng, bạn xem bản đã lưu nhé.');
  try {
    const r = await sync();
    if (r === 'locked') gate();
    else if (r === 'changed' && !dlg.open && !box.open) render();
  } catch (e) { console.warn(e); toast('Chưa lấy được dữ liệu mới, đang xem bản đã lưu.'); }
}
document.title = config.familyName;
start().catch(e => { say(e); put(view, html`<p class="empty">Chưa mở được dữ liệu. Kiểm tra mạng rồi thử lại.</p><p class="center"><button class="btn" onclick="location.reload()">Thử lại</button></p>`); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
// Quay lại app sau hơn 1 phút thì lấy dữ liệu mới của người khác
let seen = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) seen = Date.now();
  else if (!isDemo && db.me && Date.now() - seen > 6e4 && !dlg.open && !box.open) update();
});
