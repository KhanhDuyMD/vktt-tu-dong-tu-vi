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
  { npc_relation: { gia_tri: -5 } }, { stat: { than_thuc: -1 } },
  { hieu_ung_la: 1 }, { tu_vi: -0.3 },
]) {
  assert.equal(run([{}, {}], [preview('500', [bad]), preview('5')]), 1, JSON.stringify(bad));
}
const check = { p: 0.5, pPartial: 0, pFailure: 0.5 };
assert.equal(run([{}], [preview('70', [], { check, failure: [{ injury: 1 }] })]), undefined, 'nhánh thất bại xấu');
for (const flag of [{ available: false }, { risk: {} }, { canhBao: 'x' }, { xacNhan: {} }]) {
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

// đánh khi game báo dễ thắng hoặc thắng mà mang thương
const fight = {
  branches: { common: [{ combat: '{x}', ten: 'a', uu_the: 'ta' }, { injury: 1 }, { tam_ma: 3, if: 'lost' }], success: [], partial: [], failure: [] },
  summary: { common: [], success: [], partial: [], failure: [] },
};
const fightPick = (level, extra = {}) =>
  pick({ choices: [{ index: 0, available: true, text: 't', risk: level && { level }, ...extra }] }, () => fight);
assert.equal(fightPick('an_toan'), 0);
assert.equal(fightPick('ngang_suc'), 0);
for (const level of ['hiem', 'tu_dia', 'unknown', undefined]) assert.equal(fightPick(level), undefined, `${level}`);
assert.equal(fightPick('an_toan', { canhBao: 'x' }), undefined);
const sure = p('14', 0);
assert.equal(pick({ choices: [{ index: 0, available: true, text: 'a', risk: { level: 'an_toan' } }, { index: 1, available: true, text: 'b' }] }, (i) => [fight, sure][i]), 1, 'có tu vi chắc chắn thì khỏi đánh');

const { worthy } = window.tuTienMods[0];
// tốn linh thạch nhưng nhiều tu vi hơn thì vẫn chọn
const pay = (tuVi, cost = 15) => ({
  branches: { common: [{ linh_thach: { bac: -cost } }, { tu_vi: 1 }], success: [], partial: [], failure: [] },
  summary: { common: [`Tu vi +${tuVi}`, `Linh thạch −${cost}`], success: [], partial: [], failure: [] },
});
assert.equal(by('tu_vi', [p('14', 0), pay('90')]), 1);
assert.equal(by('vat_pham', [p('14', 0), pay('90')]), 1);
assert.equal(by('tu_vi', [pay('90')]), 0, 'không có phương án miễn phí thì trả');
assert.equal(by('tu_vi', [p('14', 0), pay('14')]), 0, 'bằng tu vi thì không trả');
assert.equal(by('tu_vi', [p('90', 0), pay('14')]), 0);
assert.equal(by('linh_thach', [p('14', 0), pay('90')]), 0, 'đang ưu tiên linh thạch thì không tiêu');
assert.equal(by('tu_vi', [pay('0')]), undefined, 'trả tiền mà không được tu vi');
// trận ẩn trong một nhánh tung xúc xắc, game không cảnh báo (ev.lq_nguoi_lam_chung)
const witness = (failure = [{ linh_thach: { bac: 4 } }, { log: 'x' }]) => ({
  check: { p: 0.95, pPartial: 0, pFailure: 0.05 },
  branches: {
    common: [], partial: [], failure,
    success: [{ log: 'x' }, { combat: 'e', ten: 'a', uu_the: 'ta' }, { linh_thach: { bac: 8 }, if: 'won' }, { log: 'y', if: { not: { node_flag: 'won' } } }],
  },
  summary: { common: [], success: ['Linh thạch +7.600'], partial: [], failure: ['Linh thạch +3.800'] },
});
const refuse = p(0, 0);
assert.equal(by('tu_vi', [witness(), refuse]), 0);
assert.equal(by('tu_vi', [witness([{ injury: 1 }]), refuse]), undefined, 'nhánh không đánh mà bị thương thì vẫn bỏ');

// Miếu thần làng: chọn phương án không gây hại, tốn chút linh thạch lấy khí vận cũng được
const temple = (fee) => [
  {
    branches: { common: [{ linh_thach: -fee }, { phuc_phan: {} }, { stat: { khi_van: 1 }, if: {} }], success: [], partial: [], failure: [] },
    summary: { common: [`Linh thạch −${fee}`], success: [], partial: [], failure: [] },
  },
  {
    branches: { common: [{ linh_thach: { bac: 1 } }, { danh_vong: { kim_cuong: 3, toc_xa: -3 } }, { plant_seed: {} }], success: [], partial: [], failure: [] },
    summary: { common: ['Linh thạch +1.000'], success: [], partial: [], failure: [] },
  },
  p(0, 0),
];
const at = (previews, leave) =>
  pick({ choices: previews.map((_, index) => ({ index, available: true, text: 't' })) }, (i) => previews[i], 'tu_vi', leave);
assert.equal(at(temple(3), true), 0);
assert.equal(at(temple(3), false), 0);
assert.equal(at(temple(500), true), 2, 'phí cao thì đi qua');
assert.equal(at(temple(500), false), undefined, 'không tự đi tìm thì để người chơi quyết');
assert.equal(at([temple(3)[1]], true), undefined, 'chỉ có phương án gây hại thì không bấm');

// dò sự kiện trên bản đồ
const { targets } = window.tuTienMods[0];
const enc = (effects, extra = {}) => ({ kind: 'su_kien', choices: [{ text: 't', effects }], ...extra });
assert.equal(worthy(enc([{ tu_vi: 0.3 }])), true);
assert.equal(worthy(enc([{ add_item: 'item.a' }])), true);
assert.equal(worthy(enc([{ log: 'x' }])), true, 'sự kiện thường vô hại thì cứ làm');
assert.equal(worthy(enc([{ log: 'x' }], { kind: 'cua_hang' })), false, 'không lợi gì');
assert.equal(worthy(enc([{ tu_vi: 0.3 }, { injury: 1 }])), false);
assert.equal(worthy(enc([{ combat: '{x}', ten: 'a' }, { injury: 1, if: 'lost' }], { kind: 'chien_dau' })), true, 'trận đánh: mở ra rồi xét mức hiểm');
assert.equal(worthy(enc([{ combat: '{x}' }, { tam_ma: 2 }])), false);
assert.equal(worthy({ kind: 'su_kien', choices: [{ check: {}, success: [{ tu_vi: 1 }], failure: [{ injury: 1 }] }] }), false);
assert.equal(worthy({ kind: 'su_kien', choices: [{ xac_nhan: 'x', effects: [{ tu_vi: 1 }] }] }), false);
assert.equal(worthy(enc([{ linh_thach: { bac: -15 } }, { tu_vi: 2 }])), true);
assert.equal(worthy(enc([{ linh_thach: { bac: -15 } }, { add_item: 'item.a' }])), false);
assert.equal(worthy(enc([{ linh_thach: -3 }, { phuc_phan: {} }])), true);
assert.equal(worthy(undefined), false);
// chuỗi truyện (Miếu không thần): không cho gì ngay nhưng vẫn làm, xếp sau mọi lợi ích khác
assert.equal(worthy(enc([{ time: 0.005 }, { start_chain: 'chain.x' }])), true);
const story = {
  branches: { common: [{ start_chain: 'chain.x' }], success: [], partial: [], failure: [] },
  summary: { common: [], success: [], partial: [], failure: [] },
};
assert.equal(by('tu_vi', [p(0, 0), story]), 1);
assert.equal(by('tu_vi', [story, p('1', 0)]), 1, 'có tu vi thì lấy tu vi');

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

// hết sự kiện trên bản đồ thì ghé thành, trấn
const { towns, chore } = window.tuTienMods[0];
const slots = [{ id: 'xa' }, { id: 'gan' }, { id: 'rung' }, { id: 'daghe' }];
const loai = { xa: 'thanh', gan: 'tran', rung: 'rung', daghe: 'kinh_do' };
const dist = { xa: 3, gan: 1, rung: 0, daghe: 2 };
assert.deepEqual(towns(slots, (s) => loai[s.id], (id) => dist[id], new Set(['town|daghe'])), ['gan', 'xa']);

// Thường nhật (tien_ich) bỏ qua: chỉ làm Chuyện lớn, Thời thế, Trước mắt
const acts = [{ id: 'bad', loai: 'su_kien' }, { id: 'ok', loai: 'su_kien', lockedReason: 'khóa' }, { id: 'ok1', loai: 'tien_ich' }, { id: 'ok2', loai: 'the_cuc' }];
const isOk = (id) => id.startsWith('ok');
assert.equal(chore({ slot: 's', hoatDong: acts }, isOk, new Set()).id, 'ok2');
assert.equal(chore({ slot: 's', hoatDong: acts }, isOk, new Set(['s|ok2'])), undefined);
assert.equal(chore(undefined, isOk, new Set()), undefined);

assert.equal(pick({ waiting: 'combat', choices: [] }, () => undefined), undefined);
assert.equal(pick(undefined, () => undefined), undefined);
// gieo ân nghĩa là lợi về sau, oán hận là hại
const seed = (loai) => ({
  branches: { common: [{ tu_vi: 1 }, { plant_seed: { loai, doi_tuong: 'x' } }], success: [], partial: [], failure: [] },
  summary: { common: ['Tu vi +14'], success: [], partial: [], failure: [] },
});
assert.equal(by('tu_vi', [seed('an_nghia')]), 0);
assert.equal(by('tu_vi', [seed('oan_han')]), undefined);
// sự kiện dấu hỏi / Trước mắt: chỉ cần có phương án không gây hại là làm
const quiet = { kind: 'su_kien', choices: [{ effects: [{ combat: 'e' }, { plant_seed: { loai: 'oan_han' } }] }, { effects: [] }] };
assert.equal(worthy(quiet), true);
assert.equal(worthy({ ...quiet, kind: 'cua_hang' }), false);
assert.equal(worthy({ kind: 'su_kien', choices: [{ effects: [{ tam_ma: 1 }] }] }), false);
// dấu hỏi được đi trước dù xa hơn
assert.equal(
  targets({ a: { slot: 'gan', encounter: 'x' }, b: { slot: 'xa', encounter: 'hoi' } }, 0,
    (s) => (s === 'gan' ? 1 : 5), () => true, new Set(), (n) => n.encounter === 'hoi')[0].slot,
  'xa',
);

// cố nhân: từ chối lễ lấy tu vi, game báo "duyên đã hết" (phucHet) vẫn chọn vì không tốn gì
const spent = (i, extra) => pick({ choices: [{ index: 0, available: true }, { index: 1, available: true, ...extra }] }, (n) => i[n], 'tu_vi');
assert.equal(spent([p(0, 25), p('65', 0)], { phucHet: { loi: 'x' } }), 1);
assert.equal(pick({ choices: [{ index: 0, available: true, phucHet: { loi: 'x' } }] }, () => temple(3)[0], 'tu_vi'), undefined, 'tốn tiền mà duyên đã hết thì bỏ');
// trận thắng được: oán hận chỉ khi kẻ địch còn sống không làm mất lựa chọn đánh
const grave = {
  branches: { common: [{ combat: 'e' }, { linh_thach: { bac: 2 }, if: 'won' }, { plant_seed: { loai: 'oan_han' }, if: 'con_song' }], success: [], partial: [], failure: [] },
  summary: { common: ['Linh thạch +2.000'], success: [], partial: [], failure: [] },
};
assert.equal(pick({ choices: [{ index: 0, available: true, risk: { level: 'an_toan' } }, { index: 1, available: true }] }, (n) => [grave, p(0, 0)][n], 'tu_vi'), 0);
// di tích đi trước thành trấn dù xa hơn
assert.deepEqual(
  [...towns([{ id: 'tran' }, { id: 'trong' }, { id: 'ditich' }], (s) => (s.id === 'ditich' ? 'di_tich' : 'tran'),
    (id) => ({ tran: 1, trong: 0, ditich: 5 })[id], new Set(), (id) => id === 'ditich')],
  ['ditich', 'trong', 'tran'],
);

// thú triều, ma tu: kết thúc thế cục và giảm yêu triều / ma khí là có lợi
const tide = [{ combat: 'e' }, { ket_thuc_the_cuc: 'world.x', if: 'won' }, { the_gioi: { yeu_trieu: -1 }, if: 'won' }, { treo_thuong_xong: true, if: 'won' }];
assert.equal(worthy({ kind: 'chien_dau', choices: [{ effects: tide }, { effects: [] }] }), true);
assert.equal(worthy({ kind: 'chien_dau', choices: [{ effects: [{ combat: 'e' }, { the_gioi: { ma_khi: 1 } }] }] }), false);
assert.equal(worthy({ kind: 'chien_dau', choices: [{ effects: [{ combat: 'e' }, { the_gioi: { gate_crack: -1 } }] }] }), false, 'khóa thế giới chưa rõ nghĩa thì bỏ');

// lôi đài: nộp cược vào đài, đánh tiếp tới trận cuối khi game báo thắng được, không thì rút
const arena = (previews, levels) => pick(
  { id: 'ev.loi_dai_treo_thuong', choices: levels.map((level, index) => ({ index, available: true, risk: level && { level } })) },
  (i) => previews[i], 'tu_vi');
const stake = temple(950)[0];
assert.equal(arena([stake, p(0, 0)], ['an_toan', undefined]), 0, 'vào đài dù phải đặt cược');
assert.equal(arena([p(0, 2), p(0, 0)], ['ngang_suc', undefined]), 0, 'đánh tiếp thay vì rút lấy tiền');
assert.equal(arena([p(0, 0), p(0, 2)], ['hiem', undefined]), 1, 'trận khó thì rút');
assert.equal(arena([stake, p(0, 0)], ['tu_dia', undefined]), 1, 'không thắng được thì đứng xem');
assert.equal(worthy({ id: 'ev.loi_dai_treo_thuong', kind: 'chien_dau', choices: [] }), true);

console.log('OK');
