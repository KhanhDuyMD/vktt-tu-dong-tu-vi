// Tự chọn phương án lợi nhất theo ưu tiên (tu vi / linh thạch / vật phẩm) trong sự kiện đang mở. Không tự đi tìm sự kiện.
(() => {
  // Xét hiệu ứng gốc, chỉ nhận loại chắc chắn vô hại hoặc có lợi. Loại lạ coi là có hại.
  const HARMLESS = new Set(['if', 'log', 'say', 'flag', 'unflag', 'lore', 'time', 'ghi_nam', 'ngay_bi_canh',
    'add_item', 'linh_ngo', 'phuc_phan', 'goto_scene', 'advance_chain']);
  // Loại chỉ vô hại khi là số dương
  const GAIN_ONLY = new Set(['tu_vi', 'linh_thach', 'dao_tam', 'khi_van', 'heal', 'stat', 'npc_relation', 'y_canh', 'co_duyen_binh_canh']);
  const positive = (v) =>
    typeof v === 'number' ? v > 0 : v && typeof v === 'object' ? Object.values(v).every((x) => typeof x !== 'number' || x > 0) : false;
  const safe = (effect) => Object.entries(effect).every(([k, v]) => HARMLESS.has(k) || (GAIN_ONLY.has(k) && positive(v)));

  // Tu vi, linh thạch lấy từ dòng tóm tắt "Tu vi +1.070,5"; vật phẩm đếm từ hiệu ứng add_item.
  // shortcut: chỉ đọc tiếng Việt, ngôn ngữ khác thì chỉ còn đếm được vật phẩm. Thêm mẫu chữ khi cần.
  const amount = (label) => (lines) =>
    lines.reduce((sum, l) => {
      const m = new RegExp(`^${label} \\+([\\d.]+(?:,\\d+)?)`).exec(l);
      return m ? sum + Number(m[1].replaceAll('.', '').replace(',', '.')) : sum;
    }, 0);
  const itemCount = (effects) => effects.reduce((sum, e) => sum + (e.add_item ? e.add_item.so ?? 1 : 0), 0);

  // Thứ tự xét khi ưu tiên từng loại: hòa loại đầu thì xét loại sau
  const ORDER = {
    tu_vi: ['tu_vi', 'linh_thach', 'vat_pham'],
    linh_thach: ['linh_thach', 'tu_vi', 'vat_pham'],
    vat_pham: ['vat_pham', 'tu_vi', 'linh_thach'],
  };

  /** Lợi ích kỳ vọng của một lựa chọn, undefined = không an toàn. */
  function gains(p) {
    if (!Object.values(p.branches).flat().every(safe)) return undefined;
    const c = p.check;
    const expected = (source, count) =>
      count(source.common) +
      (c ? c.p * count(source.success) + c.pPartial * count(source.partial) + c.pFailure * count(source.failure) : count(source.success));
    return {
      tu_vi: expected(p.summary, amount('Tu vi')),
      linh_thach: expected(p.summary, amount('Linh thạch')),
      vat_pham: expected(p.branches, itemCount),
    };
  }

  /** Số thứ tự lựa chọn nên bấm, undefined = để người chơi tự quyết. */
  function pick(view, preview, mode = 'tu_vi') {
    if (!view || view.done || view.waiting) return undefined;
    let best;
    let bestScore = [0, 0, 0];
    for (const c of view.choices) {
      if (!c.available || c.risk || c.canhBao || c.xacNhan || c.phucHet) continue;
      const p = preview(c.index);
      const g = p && gains(p);
      if (!g) continue;
      const score = ORDER[mode].map((k) => g[k]);
      const i = score.findIndex((v, j) => v !== bestScore[j]);
      if (i >= 0 && score[i] > bestScore[i]) [best, bestScore] = [c.index, score];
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
      const KEY = 'mod:tu_dong_tu_vi:uu';
      let mode = 'tu_vi';
      try {
        if (ORDER[localStorage.getItem(KEY)]) mode = localStorage.getItem(KEY);
      } catch {}

      const box = document.createElement('div');
      box.id = 'tu-dong-farm';
      box.style.cssText = 'position:fixed;left:12px;bottom:90px;z-index:1000;width:210px;padding:8px;display:flex;flex-direction:column;gap:6px;' +
        'background:#f3ece0;color:#1d1a17;border:2px solid #6e241f;border-radius:4px;font-size:14px';
      const button = document.createElement('button');
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Ưu tiên khi tự động farm');
      for (const [value, label] of [['tu_vi', 'Ưu tiên tu vi'], ['linh_thach', 'Ưu tiên linh thạch'], ['vat_pham', 'Ưu tiên vật phẩm']]) {
        select.append(new Option(label, value));
      }
      select.value = mode;
      const info = document.createElement('div');
      info.setAttribute('role', 'status');
      box.append(button, select, info);
      document.body.append(box);

      const say = (text) => {
        button.textContent = on ? 'Tự động farm: BẬT' : 'Tự động farm: TẮT';
        button.setAttribute('aria-pressed', on);
        info.textContent = text;
      };
      const stop = (text) => {
        on = false;
        say(text);
        tt.ui.toast(text);
      };
      button.onclick = () => {
        on = !on;
        steps = 0;
        say(on ? 'Chờ sự kiện' : 'Đang tắt');
        schedule();
      };
      select.onchange = () => {
        mode = select.value;
        try {
          localStorage.setItem(KEY, mode);
        } catch {}
        schedule();
      };
      say('Đang tắt');

      function step() {
        timer = undefined;
        if (!on) return;
        const nv = tt.state().run?.nhanVat;
        const view = tt.game.encounterView();
        if (!nv || !view) return say('Chờ sự kiện');
        const can = tt.core['kernel/realms']?.tuViCan(nv.canhGioi, nv.tieuCanhGioi);
        if (mode === 'tu_vi' && can && nv.tuVi >= can) return stop('Tu vi đã đầy, mod tự tắt');
        if (view.id !== last) [last, steps] = [view.id, 0];
        if (view.done) {
          if (chose === view.id) {
            chose = undefined;
            tt.game.closeEncounter();
          }
          return;
        }
        const index = pick(view, (i) => tt.game.previewChoice(i), mode);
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
    },
  });
})();
