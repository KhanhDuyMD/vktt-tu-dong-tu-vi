// Tự chọn phương án nhiều tu vi nhất trong sự kiện đang mở. Không tự đi tìm sự kiện.
(() => {
  // Xét hiệu ứng gốc, chỉ nhận loại chắc chắn vô hại hoặc có lợi. Loại lạ coi là có hại.
  const HARMLESS = new Set(['if', 'log', 'say', 'flag', 'unflag', 'lore', 'time', 'ghi_nam', 'ngay_bi_canh',
    'add_item', 'linh_ngo', 'phuc_phan', 'goto_scene', 'advance_chain']);
  // Loại chỉ vô hại khi là số dương
  const GAIN_ONLY = new Set(['tu_vi', 'linh_thach', 'dao_tam', 'khi_van', 'heal', 'stat', 'npc_relation', 'y_canh', 'co_duyen_binh_canh']);
  const positive = (v) =>
    typeof v === 'number' ? v > 0 : v && typeof v === 'object' ? Object.values(v).every((x) => typeof x !== 'number' || x > 0) : false;
  const safe = (effect) => Object.entries(effect).every(([k, v]) => HARMLESS.has(k) || (GAIN_ONLY.has(k) && positive(v)));

  // Lượng tu vi lấy từ dòng tóm tắt "Tu vi +1.070,5".
  // shortcut: chỉ đọc tiếng Việt, ngôn ngữ khác thì mod đứng yên. Thêm mẫu chữ khi cần.
  const tuVi = (lines) =>
    lines.reduce((sum, l) => {
      const m = /^Tu vi \+([\d.]+(?:,\d+)?)/.exec(l);
      return m ? sum + Number(m[1].replaceAll('.', '').replace(',', '.')) : sum;
    }, 0);

  function gain(p) {
    if (!Object.values(p.branches).flat().every(safe)) return 0;
    const { common, success, partial, failure } = p.summary;
    const c = p.check;
    return tuVi(common) + (c ? c.p * tuVi(success) + c.pPartial * tuVi(partial) + c.pFailure * tuVi(failure) : tuVi(success));
  }

  /** Số thứ tự lựa chọn nên bấm, undefined = để người chơi tự quyết. */
  function pick(view, preview) {
    if (!view || view.done || view.waiting) return undefined;
    let best;
    let bestGain = 0;
    for (const c of view.choices) {
      if (!c.available || c.risk || c.canhBao || c.xacNhan || c.phucHet) continue;
      const p = preview(c.index);
      const g = p ? gain(p) : 0;
      if (g > bestGain) [best, bestGain] = [c.index, g];
    }
    return best;
  }

  (window.tuTienMods ??= []).push({
    id: 'tu_dong_tu_vi',
    pick,
    ready(tt, mod) {
      const MAX_STEPS = 30; // chặn vòng lặp ở sự kiện chọn lại được mãi
      let on = false;
      let timer;
      let last = '';
      let steps = 0;
      let chose;
      let note = 'Đang tắt';
      let redraw = () => {};
      let dock;

      const say = (text) => {
        note = text;
        dock?.setValue(on ? 'Bật' : 'Tắt');
        redraw();
      };
      const stop = (text) => {
        on = false;
        say(text);
        tt.ui.toast(text);
      };

      function step() {
        timer = undefined;
        if (!on) return;
        const nv = tt.state().run?.nhanVat;
        const view = tt.game.encounterView();
        if (!nv || !view) return say('Chờ sự kiện');
        const can = tt.core['kernel/realms']?.tuViCan(nv.canhGioi, nv.tieuCanhGioi);
        if (can && nv.tuVi >= can) return stop('Tu vi đã đầy, mod tự tắt');
        if (view.id !== last) [last, steps] = [view.id, 0];
        if (view.done) {
          if (chose === view.id) {
            chose = undefined;
            tt.game.closeEncounter();
          }
          return;
        }
        const index = pick(view, (i) => tt.game.previewChoice(i));
        if (index === undefined) return say('Không có phương án an toàn, chờ người chơi');
        if (++steps > MAX_STEPS) return stop('Sự kiện lặp quá nhiều, mod tự tắt');
        chose = view.id;
        say('Đã chọn: ' + view.choices.find((c) => c.index === index).text);
        mod.log(view.id, 'chọn', index);
        tt.game.choose(index);
      }
      const schedule = () => {
        if (on && !timer) timer = setTimeout(step, 800);
      };
      tt.subscribe(schedule);

      dock = mod.ui.addDock({
        id: 'tu_dong',
        title: 'Tự động tu vi',
        mount(el, tt) {
          const info = document.createElement('div');
          const button = tt.ui.kit.button({
            text: 'Bật / tắt',
            kind: 'flat',
            size: 'sm',
            onClick: () => {
              on = !on;
              steps = 0;
              say(on ? 'Đang bật' : 'Đang tắt');
              schedule();
            },
          });
          el.append(button, info);
          redraw = () => (info.textContent = note);
          redraw();
          return () => (redraw = () => {});
        },
      });
    },
  });
})();
