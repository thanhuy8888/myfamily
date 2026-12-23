// Logic thuần (không đụng DOM): ngày tháng, âm lịch, quan hệ, bố cục cây. Kiểm thử: node --test

// ---------- Ngày: lưu "1950" | "1950-03" | "1950-03-12", hiển thị "12/3/1950" ----------
export function parseDate(s) {
  const t = String(s ?? '').trim();
  if (!t) return '';
  const m = t.match(/^(?:(?:(\d{1,2})[/.-])?(\d{1,2})[/.-])?(\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [m[1], m[2], m[3]].map(x => x && +x);
  if (mo !== undefined && (mo < 1 || mo > 12)) return null;
  if (d !== undefined && (d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate())) return null;
  return [m[3], mo, d].filter(x => x !== undefined).map(x => String(x).padStart(2, '0')).join('-');
}
export const fmtDate = s => (s || '').split('-').reverse().map((x, i, a) => i === a.length - 1 ? x : +x).join('/');

// Ngày giỗ âm lịch "15/7"
export function parseLunar(s) {
  const t = String(s ?? '').trim();
  if (!t) return '';
  const m = t.match(/^(\d{1,2})[/.-](\d{1,2})$/);
  return m && +m[1] >= 1 && +m[1] <= 30 && +m[2] >= 1 && +m[2] <= 12 ? `${+m[1]}/${+m[2]}` : null;
}

// ---------- Âm lịch Việt Nam (thuật toán Hồ Ngọc Đức, múi giờ +7) ----------
// Không dùng Intl "chinese": lịch đó tính theo giờ Bắc Kinh, có tháng lệch 1 ngày so với lịch Việt.
const TZ = 7, INT = Math.floor, DR = Math.PI / 180;
const jdn = (d, m, y) => INT(Date.UTC(y, m - 1, d) / 864e5) + 2440588;

function newMoonDay(k) {
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, sin = Math.sin;
  let jd = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd += 0.00033 * sin((166.56 + 132.87 * T - 0.009173 * T2) * DR);
  const M = (359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3) * DR;
  const N = (306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3) * DR;
  const F = (21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3) * DR;
  const c = (0.1734 - 0.000393 * T) * sin(M) + 0.0021 * sin(2 * M) - 0.4068 * sin(N) + 0.0161 * sin(2 * N)
    - 0.0004 * sin(3 * N) + 0.0104 * sin(2 * F) - 0.0051 * sin(M + N) - 0.0074 * sin(M - N)
    + 0.0004 * sin(2 * F + M) - 0.0004 * sin(2 * F - M) - 0.0006 * sin(2 * F + N)
    + 0.0010 * sin(2 * F - N) + 0.0005 * sin(2 * N + M);
  const dt = T < -11
    ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
    : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return INT(jd + c - dt + 0.5 + TZ / 24);
}
function sunSector(day) { // cung hoàng đạo 0..11 lúc 0h giờ VN
  const T = (day - 0.5 - TZ / 24 - 2451545) / 36525, T2 = T * T;
  const M = (357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2) * DR;
  const L = 280.46645 + 36000.76983 * T + 0.0003032 * T2
    + (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(M)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.00029 * Math.sin(3 * M);
  return INT((((L % 360) + 360) % 360) / 30);
}
const moonIndex = day => INT((day - 2415021.076998695) / 29.530588853);
function month11(y) {
  const k = moonIndex(jdn(31, 12, y)), nm = newMoonDay(k);
  return sunSector(nm) >= 9 ? newMoonDay(k - 1) : nm;
}
function leapOffset(a11) {
  const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  let i = 1, last, arc = sunSector(newMoonDay(k + 1));
  do { last = arc; i++; arc = sunSector(newMoonDay(k + i)); } while (arc !== last && i < 14);
  return i - 1;
}
export function toLunar(d, m, y) {
  const day = jdn(d, m, y), k = moonIndex(day);
  let start = newMoonDay(k + 1);
  if (start > day) start = newMoonDay(k);
  let a11 = month11(y), b11 = a11;
  if (a11 >= start) a11 = month11(y - 1); else b11 = month11(y + 1);
  const diff = INT((start - a11) / 29);
  let month = diff + 11, leap = false;
  if (b11 - a11 > 365) {
    const off = leapOffset(a11);
    if (diff >= off) { month = diff + 10; leap = diff === off; }
  }
  if (month > 12) month -= 12;
  return { d: day - start + 1, m: month, leap };
}

// ---------- Sinh nhật & ngày giỗ sắp tới ----------
export function upcoming(people, now = new Date()) {
  const days = [];
  for (let i = 0; i < 400; i++) {
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    days.push({ t, d: t.getDate(), m: t.getMonth() + 1, l: toLunar(t.getDate(), t.getMonth() + 1, t.getFullYear()) });
  }
  const out = [];
  for (const p of people) {
    if (isDead(p)) {
      const lunar = anniversary(p);
      if (!lunar) continue;
      const [d, m] = lunar.split('/').map(Number);
      // giỗ ngày 30 mà tháng thiếu thì cúng ngày 29
      const i = days.findIndex((x, i) => !x.l.leap && x.l.m === m &&
        (x.l.d === d || (d === 30 && x.l.d === 29 && days[i + 1]?.l.d === 1)));
      if (i >= 0) out.push({ p, kind: 'gio', inDays: i, date: days[i].t, lunar });
    } else if (p.birth?.length === 10) {
      const [y, m, d] = p.birth.split('-').map(Number);
      const i = days.findIndex((x, i) => x.m === m &&
        (x.d === d || (d === 29 && m === 2 && x.d === 28 && days[i + 1]?.d === 1)));
      if (i >= 0) out.push({ p, kind: 'sn', inDays: i, date: days[i].t, age: days[i].t.getFullYear() - y });
    }
  }
  return out.sort((a, b) => a.inDays - b.inDays);
}
export const isDead = p => !!(p.deceased || p.death || p.death_lunar);
export function anniversary(p) {
  if (p.death_lunar) return p.death_lunar;
  if (p.death?.length !== 10) return '';
  const [y, m, d] = p.death.split('-').map(Number), l = toLunar(d, m, y);
  return `${l.d}/${l.m}`;
}

// ---------- Tìm kiếm không dấu ----------
export const plain = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

// ---------- Quan hệ ----------
export function kinship(people) {
  const by = new Map(people.map(p => [p.id, p])), kids = new Map(), mates = new Map();
  const add = (map, k, v) => map.set(k, (map.get(k) || new Set()).add(v));
  for (const p of people) {
    const f = by.get(p.father_id), m = by.get(p.mother_id), s = by.get(p.spouse_id);
    if (f) add(kids, f.id, p);
    if (m) add(kids, m.id, p);
    if (f && m) { add(mates, f.id, m); add(mates, m.id, f); }
    if (s) { add(mates, s.id, p); add(mates, p.id, s); }
  }
  const byBirth = (a, b) => (a.birth || '9999').localeCompare(b.birth || '9999');
  const k = {
    get: id => by.get(id),
    parents: p => [by.get(p.father_id), by.get(p.mother_id)].filter(Boolean),
    children: p => [...(kids.get(p.id) || [])].sort(byBirth),
    spouses: p => [...(mates.get(p.id) || [])],
    siblings: p => [...new Set(k.parents(p).flatMap(k.children))].filter(x => x !== p).sort(byBirth),
    descendants(p, seen = new Set()) {
      for (const c of k.children(p)) if (!seen.has(c)) { seen.add(c); k.descendants(c, seen); }
      return seen;
    },
    // Đời thứ mấy: 1 + đời cao nhất của cha mẹ; dâu/rể không rõ cha mẹ thì theo vợ/chồng
    generation(p, seen = new Set()) {
      if (seen.has(p)) return 1;
      seen.add(p);
      let ps = k.parents(p);
      if (ps.length) return 1 + Math.max(...ps.map(x => k.generation(x, seen)));
      ps = k.spouses(p).filter(x => k.parents(x).length);
      return ps.length ? Math.max(...ps.map(x => k.generation(x, seen))) : 1;
    },
    // Gốc của từng nhánh (nội, ngoại...): người không có cha mẹ, và vợ/chồng cũng là đời đầu
    roots() {
      const taken = new Set(), out = [];
      const top = people.filter(p => !k.parents(p).length)
        .sort((a, b) => (a.gender === 'f') - (b.gender === 'f') || byBirth(a, b));
      for (const p of top) {
        if (taken.has(p) || k.spouses(p).some(s => k.parents(s).length)) continue;
        k.spouses(p).forEach(s => taken.add(s));
        out.push(p);
      }
      const size = new Map(out.map(p => [p, k.descendants(p).size]));
      return out.sort((a, b) => size.get(b) - size.get(a));
    },
  };
  return k;
}

// ---------- Bố cục cây con cháu ----------
export const CARD = { w: 132, h: 148, gap: 18, sib: 30, row: 72 };
export function layout(root, k) {
  const { w, h, gap, sib, row } = CARD, seen = new Set([root]);
  const build = p => {
    const mates = k.spouses(p).filter(s => !seen.has(s));
    mates.forEach(s => seen.add(s));
    const own = (mates.length + 1) * w + mates.length * gap;
    const kids = k.children(p).filter(c => !seen.has(c) && seen.add(c)).map(build);
    const below = kids.reduce((s, c) => s + c.width + sib, -sib);
    return { p, mates, kids, own, below, width: Math.max(own, below) };
  };
  const cards = [], links = [];
  let depth = 0;
  const place = (u, x, gen) => {
    depth = Math.max(depth, gen);
    const y = gen * (h + row), left = x + (u.width - u.own) / 2;
    [u.p, ...u.mates].forEach((p, i) => {
      cards.push({ p, x: left + i * (w + gap), y, gen: gen + 1, inlaw: i > 0 });
      if (i) links.push({ kind: 'mate', x1: left + i * (w + gap) - gap, x2: left + i * (w + gap), y: y + h / 2 });
    });
    let cx = x + (u.width - u.below) / 2;
    for (const c of u.kids) {
      const mate = u.mates.findIndex(m => m.id === c.p.father_id || m.id === c.p.mother_id);
      links.push({
        kind: 'child', gen: gen + 2, y1: mate < 0 ? y + h : y + h / 2, y2: y + h + row,
        x1: mate < 0 ? left + w / 2 : left + (mate + 1) * (w + gap) - gap / 2, x2: cx + (c.width - c.own) / 2 + w / 2,
      });
      place(c, cx, gen + 1);
      cx += c.width + sib;
    }
  };
  const tree = build(root);
  place(tree, 0, 0);
  return { cards, links, width: tree.width, height: (depth + 1) * (h + row) - row };
}
