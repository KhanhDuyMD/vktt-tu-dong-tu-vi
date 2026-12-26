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

assert.equal(pick({ waiting: 'combat', choices: [] }, () => undefined), undefined);
assert.equal(pick(undefined, () => undefined), undefined);
console.log('OK');
