import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, fmtDate, parseLunar, toLunar, upcoming, plain, kinship, layout, CARD } from './lib.js';
import { SAMPLE } from './sample.js';

test('ngày', () => {
  assert.equal(parseDate('12/3/1950'), '1950-03-12');
  assert.equal(parseDate('3/1950'), '1950-03');
  assert.equal(parseDate(' 1950 '), '1950');
  assert.equal(parseDate(''), '');
  for (const bad of ['31/2/2000', '13/1999', 'abc', '1/1/50']) assert.equal(parseDate(bad), null);
  assert.equal(fmtDate('1950-03-12'), '12/3/1950');
  assert.equal(fmtDate('1950'), '1950');
  assert.equal(parseLunar('15/07'), '15/7');
  assert.equal(parseLunar('31/7'), null);
});

test('âm lịch: Tết Việt Nam, gồm các năm lệch với lịch Trung Quốc', () => {
  for (const [d, m, y] of [[21, 1, 1985], [17, 2, 2007], [29, 1, 2025], [17, 2, 2026], [2, 2, 2030], [10, 2, 2024], [22, 1, 2023]])
    assert.deepEqual(toLunar(d, m, y), { d: 1, m: 1, leap: false }, `${d}/${m}/${y}`);
  assert.deepEqual(toLunar(22, 3, 2023), { d: 1, m: 2, leap: true }); // nhuận tháng 2/2023
  assert.deepEqual(toLunar(25, 7, 2025), { d: 1, m: 6, leap: true }); // nhuận tháng 6/2025
});

test('âm lịch khớp Intl gần như mọi ngày (chỉ lệch do múi giờ)', () => {
  const f = new Intl.DateTimeFormat('en-u-ca-chinese', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
  let same = 0, n = 0;
  for (let t = Date.UTC(1970, 0, 1); t < Date.UTC(2040, 0, 1); t += 864e5, n++) {
    const x = new Date(t), l = toLunar(x.getUTCDate(), x.getUTCMonth() + 1, x.getUTCFullYear());
    const o = Object.fromEntries(f.formatToParts(x).map(p => [p.type, p.value]));
    assert.ok(l.d >= 1 && l.d <= 30, x.toISOString());
    if (parseInt(o.month) === l.m && +o.day === l.d) same++;
  }
  assert.ok(same / n > 0.93, `khớp ${same / n}`);
});

test('sắp tới: sinh nhật và giỗ', () => {
  const now = new Date(2026, 1, 16); // hôm sau là mùng 1 Tết 2026
  const ev = upcoming([
    { id: 1, birth: '2000-02-20' }, { id: 2, death_lunar: '1/1' }, { id: 3, birth: '1990' },
    { id: 4, death: '1985-01-21' }, { id: 5, birth: '2000-02-29' }, { id: 6, birth: '1950-02-17', deceased: true },
  ], now);
  assert.deepEqual(ev.map(e => [e.p.id, e.kind, e.inDays]), [[2, 'gio', 1], [4, 'gio', 1], [1, 'sn', 4], [5, 'sn', 12]]);
  assert.equal(ev[2].age, 26);
});

test('tìm không dấu', () => assert.equal(plain('Đặng Thị Hường'), 'dang thi huong'));

test('cây mẫu: không thẻ nào đè nhau, không trùng người', () => {
  const k = kinship(SAMPLE.people);
  assert.ok(k.roots().length >= 2);
  for (const r of k.roots()) {
    const { cards } = layout(r, k);
    assert.equal(new Set(cards.map(c => c.p.id)).size, cards.length);
    for (const a of cards) for (const b of cards)
      if (a !== b && a.y === b.y) assert.ok(Math.abs(a.x - b.x) >= CARD.w);
  }
});

test('dữ liệu vòng lặp không treo', () => {
  const people = [{ id: 'a', father_id: 'b' }, { id: 'b', father_id: 'a', spouse_id: 'b' }];
  const k = kinship(people);
  k.generation(people[0]); k.roots(); k.descendants(people[0]); layout(people[0], k);
});
