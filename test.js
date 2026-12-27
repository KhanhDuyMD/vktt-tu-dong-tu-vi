// Chạy: node test.js
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(__dirname + '/tu_dong_tu_vi/main.js', 'utf8'), { window });
const { pick } = window.tuTienMods[0];

// Dạng thật của game 0.3.5j: hiệu ứng gốc trong branches, chữ "Tu vi +14" trong summary
const preview = (tuVi, extra = [], { check, failure = [] } = {}) => ({
  check,
  branches: { common: [{ time: 0.01 }, { tu_vi: 0.3 }, ...extra], success: [], partial: [], failure },
  summary: { common: [`Tu vi +${tuVi}`], success: [], partial: [], failure: [] },
});
const run = (choices, previews) =>
  pick({ choices: choices.map((c, index) => ({ index, available: true, text: 't', ...c })) }, (i) => previews[i]);

assert.equal(run([{}, {}], [preview('35'), preview('1.070,5')]), 1, 'nhiều tu vi nhất');
const good = [{ log: 'a' }, { say: {} }, { flag: 'x', if: {} }, { linh_thach: { bac: 1 } }, { npc_relation: { gia_tri: 20 } }, { add_item: 'item.a' }];
assert.equal(run([{}], [preview('14', good)]), 0, 'hiệu ứng vô hại');
for (const bad of [
  { combat: 'e', ten: 'a' }, { injury: 1 }, { tam_ma: 2 }, { remove_item: 'item.a' }, { nghiep: 3 }, { tho_nguyen: -2 },
  { linh_thach: -188 }, { linh_thach: { bac: -1 } }, { npc_relation: { gia_tri: -5 } }, { stat: { than_thuc: -1 } },
  { hieu_ung_la: 1 }, { tu_vi: -0.3 },
]) {
  assert.equal(run([{}, {}], [preview('500', [bad]), preview('5')]), 1, JSON.stringify(bad));
}
const check = { p: 0.5, pPartial: 0, pFailure: 0.5 };
assert.equal(run([{}], [preview('70', [], { check, failure: [{ injury: 1 }] })]), undefined, 'nhánh thất bại xấu');
for (const flag of [{ available: false }, { risk: {} }, { canhBao: 'x' }, { xacNhan: {} }, { phucHet: {} }]) {
  assert.equal(run([flag], [preview('70')]), undefined, JSON.stringify(flag));
}
assert.equal(run([{}], [preview('0')]), undefined, 'không có tu vi');
// ba chế độ ưu tiên
const p = (tuVi, stone, items = []) => ({
  branches: { common: items.map((x) => ({ add_item: x })), success: [], partial: [], failure: [] },
  summary: { common: [tuVi && `Tu vi +${tuVi}`, stone && `Linh thạch +${stone}`].filter(Boolean), success: [], partial: [], failure: [] },
});
const three = [p('70', 0), p(0, '1.200'), p(0, 0, ['item.a', { id: 'item.b', so: 2 }])];
const by = (mode, previews) =>
  pick({ choices: previews.map((_, index) => ({ index, available: true, text: 't' })) }, (i) => previews[i], mode);
assert.equal(by('tu_vi', three), 0);
assert.equal(by('linh_thach', three), 1);
assert.equal(by('vat_pham', three), 2);
// ưu tiên chứ không lọc: không có thứ đang ưu tiên thì lấy lợi ích khác
assert.equal(by('vat_pham', [p(0, '50'), p('5', 0)]), 1);
assert.equal(by('linh_thach', [p('5', '10'), p('70', '10')]), 1, 'hòa linh thạch thì xét tu vi');

// hiệu ứng có lợi từng bị coi là có hại
const gainPlus = (extra) => ({
  branches: { common: [{ tu_vi: 0.5 }, extra], success: [], partial: [], failure: [] },
  summary: { common: ['Tu vi +90'], success: [], partial: [], failure: [] },
});
for (const extra of [{ danh_vong: { nuoc: 2 } }, { kinh_nghiem_nghe: { tran_phap: 3 } }, { cong_hien: 5 }, { npc_gap: '{lao}' }, { chi_diem_xong: true }, { roi_quy: 'item.a' }]) {
  assert.equal(by('tu_vi', [p('14', 0), gainPlus(extra)]), 1, JSON.stringify(extra));
}
assert.equal(by('tu_vi', [p('14', 0), gainPlus({ danh_vong: { nuoc: -2 } })]), 0);
assert.equal(by('tu_vi', [p('14', 0), gainPlus({ cong_hien: -20 })]), 0);

// dò sự kiện trên bản đồ
const { worthy, targets } = window.tuTienMods[0];
const enc = (effects, extra = {}) => ({ kind: 'su_kien', choices: [{ text: 't', effects }], ...extra });
assert.equal(worthy(enc([{ tu_vi: 0.3 }])), true);
assert.equal(worthy(enc([{ add_item: 'item.a' }])), true);
assert.equal(worthy(enc([{ log: 'x' }])), false, 'không lợi gì');
assert.equal(worthy(enc([{ tu_vi: 0.3 }, { injury: 1 }])), false);
assert.equal(worthy(enc([{ tu_vi: 0.3 }], { kind: 'chien_dau' })), false);
assert.equal(worthy({ kind: 'su_kien', choices: [{ check: {}, success: [{ tu_vi: 1 }], failure: [{ injury: 1 }] }] }), false);
assert.equal(worthy({ kind: 'su_kien', choices: [{ xac_nhan: 'x', effects: [{ tu_vi: 1 }] }] }), false);
assert.equal(worthy(undefined), false);

const nodes = {
  a: { slot: 'a', encounter: 'ok', hetHanNam: 110 }, // đi 2 năm, còn 10
  b: { slot: 'b', encounter: 'ok', hetHanNam: 101 }, // đi 3 năm, còn 1: hết hạn trước khi tới
  c: { slot: 'c', encounter: 'ok' }, // không có hạn
  d: { slot: 'd', encounter: 'bad', hetHanNam: 200 },
  e: { slot: 'e' },
  f: { slot: 'f', encounter: 'ok', hetHanNam: 102 }, // đi 2 năm, còn đúng 2: không ngắn hơn
};
const years = { a: 2, b: 3, c: 1, d: 1, f: 2 };
const find = (done) => targets(nodes, 100, (slot) => years[slot], (id) => id === 'ok', new Set(done)).map((t) => t.slot);
assert.deepEqual(find([]), ['c', 'a'], 'gần nhất trước, bỏ chỗ không kịp');
assert.deepEqual(find(['c|ok']), ['a']);

assert.equal(pick({ waiting: 'combat', choices: [] }, () => undefined), undefined);
assert.equal(pick(undefined, () => undefined), undefined);
console.log('OK');
