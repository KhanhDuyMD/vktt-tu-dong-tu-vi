// Tự chọn phương án lợi nhất theo ưu tiên (tu vi / linh thạch / vật phẩm) trong sự kiện đang mở. Bật "Tự tìm sự kiện" thì mod tự đi tới sự kiện kịp hạn, hết thì ghé thành trấn.
(() => {
  // Xét hiệu ứng gốc, chỉ nhận loại chắc chắn vô hại hoặc có lợi. Loại lạ coi là có hại.
  const HARMLESS = new Set(['if', 'log', 'say', 'flag', 'unflag', 'lore', 'time', 'ghi_nam', 'ngay_bi_canh',
    'add_item', 'ket_thuc_the_cuc', 'treo_thuong_xong', 'dai_bi_ket_qua', 'linh_ngo', 'phuc_phan', 'goto_scene', 'advance_chain', 'start_chain', 'npc_gap', 'chi_diem_xong', 'roi_quy']);
  // Loại chỉ vô hại khi là số dương
  const GAIN_ONLY = new Set(['tu_vi', 'linh_thach', 'dao_tam', 'khi_van', 'heal', 'stat', 'npc_relation', 'y_canh', 'co_duyen_binh_canh',
    'danh_vong', 'kinh_nghiem_nghe', 'cong_hien']);
  const positive = (v) =>
    typeof v === 'number' ? v > 0 : v && typeof v === 'object' ? Object.values(v).every((x) => typeof x !== 'number' || x > 0) : false;
  // Thế giới: chỉ giảm ma khí, yêu triều là chắc chắn tốt. Khóa khác chưa rõ dấu nào có lợi.
  const calms = (v) => Object.entries(v ?? {}).every(([k, x]) => (k === 'ma_khi' || k === 'yeu_trieu') && x < 0);
  const harmless = (k, v) => HARMLESS.has(k) || (GAIN_ONLY.has(k) && positive(v)) || (k === 'plant_seed' && v?.loai === 'an_nghia') ||
    (k === 'the_gioi' && calms(v));
  const unsafeKeys = (effect) => Object.entries(effect).filter(([k, v]) => !harmless(k, v)).map(([k]) => k);
  // Game đánh giá trận phía sau lựa chọn: an_toan = dễ thắng, ngang_suc = thắng nhưng mang thương
  const WINNABLE = new Set(['an_toan', 'ngang_suc']);
  const COMBAT = new Set(['combat', 'injury', 'ten', 'uu_the', 'xu_tri', 'kem', 'muc', 'co_luat', 'dong_minh', 'self_defense']);
  /** Phần hiệu ứng khiến lựa chọn bị loại. Trận thắng được thì bỏ qua chuyện đánh, bị thương và hậu quả khi thua. */
  const risks = (effects, fight) =>
    effects.filter((e) => !(fight && (e.if === 'lost' || e.if === 'con_song'))).flatMap(unsafeKeys).filter((k) => !(fight && COMBAT.has(k)));

  const hasCombat = (effects) => effects.some((e) => e.combat);
  /** rated: game báo đánh được. Không báo gì mà trận nằm trong nhánh tung xúc xắc thì là trận ẩn: chỉ miễn cho đúng nhánh đó. */
  function judge(p, rated) {
    const lists = Object.values(p?.branches ?? {});
    const hidden = !rated && !!p?.check && lists.some(hasCombat);
    const bad = lists.flatMap((list) => risks(list, rated || (hidden && hasCombat(list))));
    return { bad, fight: rated || hidden };
  }

  // Tu vi, linh thạch lấy từ dòng tóm tắt "Tu vi +1.070,5"; vật phẩm đếm từ hiệu ứng add_item.
  // shortcut: chỉ đọc tiếng Việt, ngôn ngữ khác thì chỉ còn đếm được vật phẩm. Thêm mẫu chữ khi cần.
  const amountOf = (prefix) => (lines) =>
    lines.reduce((sum, l) => {
      const m = new RegExp(`^${prefix}([\\d.]+(?:,\\d+)?)`).exec(l);
      return m ? sum + Number(m[1].replaceAll('.', '').replace(',', '.')) : sum;
    }, 0);
  const amount = (label) => amountOf(`${label} \\+`);
  const itemCount = (effects) => effects.reduce((sum, e) => sum + (e.add_item ? e.add_item.so ?? 1 : 0), 0);

  // Lợi ích khác (chuỗi truyện, khí vận, đạo tâm, hảo cảm…), chỉ xét khi ba loại chính bằng nhau
  const OTHER = ['start_chain', 'advance_chain', 'phuc_phan', ...[...GAIN_ONLY].filter((k) => !['tu_vi', 'linh_thach', 'heal'].includes(k))];
  const otherCount = (effects) => effects.filter((e) => OTHER.some((k) => e[k])).length;
  const MAX_FEE = 100; // linh thạch tối đa trả cho lợi ích khác, khi không được thêm tu vi
  const fee = amountOf('Linh thạch −');

  // Thứ tự xét khi ưu tiên từng loại: hòa loại đầu thì xét loại sau
  const ORDER = {
    tu_vi: ['tu_vi', 'linh_thach', 'vat_pham', 'khac'],
    linh_thach: ['linh_thach', 'tu_vi', 'vat_pham', 'khac'],
    vat_pham: ['vat_pham', 'tu_vi', 'linh_thach', 'khac'],
  };

  /** Lợi ích kỳ vọng của một lựa chọn, undefined = không an toàn. */
  function gains(p, rated) {
    const { bad, fight } = judge(p, rated);
    if (bad.some((k) => k !== 'linh_thach')) return undefined; // tốn linh thạch còn được xét ở pick
    const c = p.check;
    const expected = (source, count) =>
      count(source.common) +
      (c ? c.p * count(source.success) + c.pPartial * count(source.partial) + c.pFailure * count(source.failure) : count(source.success));
    return {
      tu_vi: expected(p.summary, amount('Tu vi')),
      linh_thach: expected(p.summary, amount('Linh thạch')),
      vat_pham: expected(p.branches, itemCount) + (fight ? 1 : 0), // đánh thắng thường rơi đồ
      khac: expected(p.branches, otherCount),
      paid: bad.length > 0,
      fee: fee(Object.values(p.summary).flat()) || Infinity, // không đọc được giá thì coi là đắt
      fight,
    };
  }

  // Lôi đài nhiều trận, tu vi ở trận cuối: đặt cược vẫn vào, còn đánh được thì đánh tiếp
  const ARENA = new Set(['ev.loi_dai_treo_thuong', 'ev.loi_dai_danh_thay', 'ev.dai_bi']);

  /** Số thứ tự lựa chọn nên bấm, undefined = để người chơi tự quyết. */
  /** leave: đang tự đi farm, không có gì lợi thì chọn phương án không gây hại để khỏi kẹt. */
  function pick(view, preview, mode = 'tu_vi', leave = false) {
    if (!view || view.done || view.waiting) return undefined;
    if (ARENA.has(view.id)) {
      const next = view.choices.find((c) => c.available && !c.canhBao && !c.xacNhan && WINNABLE.has(c.risk?.level));
      if (next) return next.index;
      leave = true; // không còn trận đánh được thì rút, khỏi kẹt
    }
    const options = [];
    for (const c of view.choices) {
      const fight = WINNABLE.has(c.risk?.level);
      if (!c.available || (c.risk && !fight) || c.canhBao || c.xacNhan) continue;
      const p = preview(c.index);
      const g = p && gains(p, fight);
      // phucHet: duyên đã hết, trả tiền là mất không; lựa chọn miễn phí vẫn cho phần còn lại
      if (g && !(c.phucHet && g.paid)) options.push({ index: c.index, ...g });
    }
    // Trả linh thạch chỉ khi được nhiều tu vi hơn mọi lựa chọn không tốn, và không đang ưu tiên linh thạch
    const freeTuVi = Math.max(0, ...options.filter((o) => !o.paid).map((o) => o.tu_vi));
    let best;
    let bestScore = [0, 0, 0, 0];
    for (const o of options) {
      const forTuVi = mode !== 'linh_thach' && o.tu_vi > freeTuVi;
      const smallFee = o.khac > 0 && o.fee <= MAX_FEE;
      if (o.paid && !forTuVi && !smallFee) continue;
      const score = ORDER[mode].map((k) => o[k]);
      const i = score.findIndex((v, j) => v !== bestScore[j]);
      if (i >= 0 && score[i] > bestScore[i]) [best, bestScore] = [o.index, score];
    }
    if (best === undefined && leave) return options.findLast((o) => !o.paid && !o.fight)?.index;
    return best;
  }

  const LABELS = { combat: 'giao chiến', injury: 'bị thương', tam_ma: 'tâm ma', linh_thach: 'tốn linh thạch', tho_nguyen: 'mất thọ nguyên',
    cong_hien: 'trừ cống hiến', danh_vong: 'trừ danh vọng', npc_relation: 'mất hảo cảm' };

  /** Các lựa chọn bị loại và lý do, để người chơi thấy vì sao mod không bấm. */
  function skipped(view, preview, chosen) {
    return view.choices.flatMap((c) => {
      if (!c.available) return [];
      const fight = WINNABLE.has(c.risk?.level);
      const why = c.risk && !fight
        ? ['trận khó thắng']
        : c.canhBao || c.xacNhan
          ? ['game cảnh báo']
          : [...new Set(judge(preview(c.index), fight).bad)]
              .filter((k) => k === 'combat' || !COMBAT.has(k) || k === 'injury')
              .map((k) => LABELS[k] ?? k);
      return why.length && c.index !== chosen ? [`Bỏ qua: ${c.text} (${why.join(', ')})`] : [];
    });
  }

  /** Đáng đi tới: có lựa chọn có lợi hoặc đánh được (xét nội dung gốc; mở ra rồi còn lọc theo mức hiểm của trận).
   *  Sự kiện thường (dấu hỏi, Trước mắt) thì chỉ cần có đường rút không gây hại. */
  function worthy(encounter) {
    if (!encounter) return false;
    if (ARENA.has(encounter.id)) return true;
    return (encounter.choices ?? []).some((c) => {
      const effects = [c.effects, c.success, c.partial, c.failure].flatMap((list) => list ?? []);
      const fight = effects.some((e) => e.combat);
      if (encounter.kind === 'su_kien' && !fight && !c.xac_nhan && !c.ton && !risks(effects, false).length) return true;
      const bad = risks(effects, fight);
      if (bad.length) return !c.xac_nhan && !c.ton && bad.every((k) => k === 'linh_thach') && effects.some((e) => e.tu_vi > 0 || OTHER.some((k) => e[k]));
      return !c.xac_nhan && !c.ton && effects.some((e) => e.combat || e.tu_vi || e.linh_thach || e.add_item || OTHER.some((k) => e[k]));
    });
  }

  /** Sự kiện trên bản đồ còn kịp (thời gian đi ngắn hơn thời hạn còn lại): loại ưu tiên trước, rồi gần nhất. */
  function targets(nodes, nam, travelYears, isWorthy, done, first = () => false) {
    return Object.values(nodes)
      .filter((n) => n.encounter && !done.has(`${n.slot}|${n.encounter}`) && isWorthy(n.encounter))
      .map((n) => ({ ...n, years: travelYears(n.slot), left: (n.hetHanNam ?? Infinity) - nam }))
      .filter((n) => n.years < n.left)
      .sort((a, b) => first(b) - first(a) || a.years - b.years);
  }

  const TOWNS = new Set(['kinh_do', 'thanh', 'tran', 'di_tich']);

  /** Thành, trấn, di tích chưa ghé: loại ưu tiên trước, rồi gần nhất. */
  function towns(slots, loaiOf, travelYears, done, first = () => false) {
    return slots
      .filter((s) => TOWNS.has(loaiOf(s)) && !done.has(`town|${s.id}`))
      .map((s) => [travelYears(s.id), s.id])
      .sort((a, b) => first(b[1]) - first(a[1]) || a[0] - b[0])
      .map(([, id]) => id);
  }

  /** Việc đáng làm tại nơi đang đứng: nhóm Chuyện lớn, Thời thế, Trước mắt; không đụng Thường nhật (tien_ich). */
  function chore(place, isWorthy, done) {
    return place?.hoatDong.find((a) => a.loai !== 'tien_ich' && !a.lockedReason && !done.has(`${place.slot}|${a.id}`) && isWorthy(a.id));
  }

  (window.tuTienMods ??= []).push({
    id: 'tu_dong_tu_vi',
    pick,
    worthy,
    targets,
    towns,
    chore,
    ready(tt, mod) {
      const MAX_STEPS = 30; // chặn vòng lặp ở sự kiện chọn lại được mãi
      let on = false;
      let timer;
      let last = '';
      let steps = 0;
      let chose;
      let mayFight = false; // chỉ tự đánh trận do chính mod vừa chọn: 'rated' game báo đánh được, 'hidden' còn phải xem dự kiến
      let hunt = false; // không lưu: tự đi làm tốn thọ nguyên, mỗi lần mở game phải bật lại
      let target;
      const done = new Set();
      const MAX_IDLE = 30; // ghé từng này thành trấn liền mà không có việc thì dừng, đỡ tốn thọ nguyên
      let idle = 0;
      const KEY = 'mod:tu_dong_tu_vi:uu';
      let mode = 'tu_vi';
      try {
        if (ORDER[localStorage.getItem(KEY)]) mode = localStorage.getItem(KEY);
      } catch {}

      const box = document.createElement('div');
      box.id = 'tu-dong-farm';
      box.style.cssText = 'position:fixed;left:12px;bottom:90px;z-index:1000';
      // Bình thường chỉ hiện biểu tượng cho khỏi chắn tầm nhìn, bấm vào mới mở bảng
      const icon = document.createElement('button');
      icon.textContent = '🌾';
      const panel = document.createElement('div');
      panel.style.cssText = 'width:210px;padding:8px;flex-direction:column;gap:6px;' +
        'background:#f3ece0;color:#1d1a17;border:2px solid #6e241f;border-radius:4px;font-size:14px';
      const show = (open) => {
        panel.style.display = open ? 'flex' : 'none';
        icon.style.display = open ? 'none' : 'block';
        icon.setAttribute('aria-expanded', open);
      };
      icon.onclick = () => {
        show(true);
        button.focus();
      };
      box.onkeydown = (e) => {
        if (e.key === 'Escape') show(false);
      };
      document.addEventListener('pointerdown', (e) => {
        if (!box.contains(e.target)) show(false);
      }, true);
      const button = document.createElement('button');
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Ưu tiên khi tự động farm');
      for (const [value, label] of [['tu_vi', 'Ưu tiên tu vi'], ['linh_thach', 'Ưu tiên linh thạch'], ['vat_pham', 'Ưu tiên vật phẩm']]) {
        select.append(new Option(label, value));
      }
      select.value = mode;
      const info = document.createElement('div');
      info.setAttribute('role', 'status');
      info.style.cssText = 'white-space:pre-line;max-height:160px;overflow:auto';
      const huntBox = document.createElement('input');
      huntBox.type = 'checkbox';
      const huntLabel = document.createElement('label');
      huntLabel.append(huntBox, ' Tự tìm sự kiện');
      panel.append(button, select, huntLabel, info);
      box.append(icon, panel);
      show(false);
      document.body.append(box);

      const say = (text) => {
        button.textContent = on ? 'Tự động farm: BẬT' : 'Tự động farm: TẮT';
        button.setAttribute('aria-pressed', on);
        info.textContent = text;
        // Biểu tượng đỏ = đang bật; rê chuột để xem trạng thái
        icon.style.cssText = 'width:40px;height:40px;border-radius:50%;border:2px solid #6e241f;font-size:20px;cursor:pointer;' +
          `background:${on ? '#6e241f' : '#f3ece0'};display:${icon.style.display}`;
        icon.title = `${button.textContent}\n${text}`;
        icon.setAttribute('aria-label', button.textContent);
      };
      const stop = (text) => {
        on = false;
        say(text);
        tt.ui.toast(text);
      };
      button.onclick = () => {
        on = !on;
        steps = 0;
        idle = 0; // bật lại sau khi tự tắt thì đếm và xét lại từ đầu
        done.clear();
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
      huntBox.onchange = () => {
        hunt = huntBox.checked;
        target = undefined;
        done.clear();
        idle = 0;
        schedule();
      };
      say('Đang tắt');

      /** Chưa có sự kiện nào mở: làm việc tại chỗ, rồi tới sự kiện kịp hạn gần nhất, rồi mới tới thành trấn. */
      function seek() {
        const g = tt.game;
        const place = g.noiView();
        const ctx = g.readCtx();
        const run = tt.state().run;
        const isWorthy = (id) => worthy(ctx.content.encounters.get(id));
        const open = (id, ten) => {
          idle = 0;
          say('Làm việc: ' + ten);
          g.chooseActivity(id);
          schedule();
        };
        if (target && place?.slot === target.slot) {
          const { encounter } = target;
          target = undefined;
          const act = place.hoatDong.find((a) => a.id === encounter && !a.lockedReason);
          if (act) return open(act.id, act.ten);
        }
        const job = chore(place, isWorthy, done);
        if (job) {
          done.add(`${place.slot}|${job.id}`); // mỗi việc ở mỗi nơi chỉ thử một lần
          return open(job.id, job.ten);
        }
        const goTo = (slot, text) => {
          say(text);
          mayFight = false;
          if (place) g.leavePlace();
          g.enterNode(slot);
          schedule();
        };
        const reachable = (slot) => slot === run.viTri || !g.travelBlockReason(slot);
        // Dấu chấm hỏi trên bản đồ: sự kiện thường, không ẩn, không phải treo thưởng
        const marked = (n) => {
          const e = ctx.content.encounters.get(n.encounter);
          return (e.kind ?? 'su_kien') === 'su_kien' && !e.an && !n.viec;
        };
        const event = targets(run.nodes, run.nam, (slot) => g.travelYears(slot), isWorthy, done, marked).find((n) => reachable(n.slot));
        if (event) {
          done.add(`${event.slot}|${event.encounter}`);
          target = event;
          idle = 0;
          return goTo(event.slot, 'Đang đi tới: ' + ctx.content.encounters.get(event.encounter).ten);
        }
        const dd = (s) => ctx.world.diaDanhById.get?.(s.dia_danh) ?? ctx.world.diaDanhById[s.dia_danh];
        // Game cho xem trước việc ở từng nơi: ghé nơi có việc (di tích trước), không thấy thì mới đi dò lần lượt
        const director = tt.core['encounter/director'];
        const hasJob = (slot) => director.placeActivities(ctx, slot)
          .some((a) => a.loai !== 'tien_ich' && !a.lockedReason && !done.has(`${slot}|${a.id}`) && isWorthy(a.id));
        const loaiOf = (s) => dd(s)?.loai;
        const ruins = new Set(ctx.world.slots.filter((s) => loaiOf(s) === 'di_tich').map((s) => s.id));
        const travel = (slot) => g.travelYears(slot);
        const ahead = towns(ctx.world.slots, loaiOf, travel, done, (id) => ruins.has(id)).filter(reachable);
        // shortcut: xem trước tốn ~20 ms mỗi nơi nên chỉ xét 60 nơi đầu, tăng khi game xem nhanh hơn
        const town = (director?.placeActivities && ahead.slice(0, 60).find(hasJob))
          || towns(ctx.world.slots, loaiOf, travel, done).find(reachable);
        if (!town || idle >= MAX_IDLE) return stop('Không tìm thấy việc nào đáng làm, mod tự tắt');
        idle++;
        done.add(`town|${town}`);
        const name = dd(ctx.world.slots.find((s) => s.id === town)).ten;
        goTo(town, 'Đang ghé: ' + name);
      }

      function step() {
        timer = undefined;
        if (!on) return;
        const nv = tt.state().run?.nhanVat;
        const view = tt.game.encounterView();
        if (!nv) return say('Chờ sự kiện');
        // Trận theo lượt: bật "Tự chiến đấu" của game, đánh xong thì đóng màn kết trận
        const battle = tt.state().run.tran;
        if (battle) {
          if (battle.ketThuc) tt.game.xongTran();
          else if (!mayFight) return say('Gặp trận ngoài dự tính, chờ người chơi');
          else if (mayFight === 'hidden' && !battle.daGiaoChien && !tt.game.duKienTran()?.thang) return say('Trận không chắc thắng, chờ người chơi');
          else {
            document.querySelector('button[aria-label="Bật tự chiến đấu"][aria-pressed="false"]')?.click();
            if (!battle.daGiaoChien) [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Giao chiến')?.click();
          }
          say('Đang giao chiến');
          return schedule();
        }
        // Kẻ bại trận chờ xử trí: luôn phế tu vi
        if (tt.game.cachXuTri().some((c) => c.id === 'phe')) {
          tt.game.xuTri('phe');
          say('Đã chọn: Phế tu vi');
          return schedule();
        }
        const can = tt.core['kernel/realms']?.tuViCan(nv.canhGioi, nv.tieuCanhGioi);
        if (mode === 'tu_vi' && can && nv.tuVi >= can) return stop('Tu vi đã đầy, mod tự tắt');
        if (!view) return hunt ? seek() : say('Chờ sự kiện');
        if (view.id !== last) [last, steps] = [view.id, 0];
        if (view.done) {
          if (chose === view.id) {
            chose = undefined;
            tt.game.closeEncounter();
          }
          return;
        }
        const preview = (i) => tt.game.previewChoice(i);
        const shop = tt.game.readCtx().content.encounters.get(view.id)?.kind === 'cua_hang';
        // Cố nhân (ev.bao_an…): luôn từ chối lễ để lấy tu vi, dù đang ưu tiên loại khác
        const index = pick(view, preview, view.id.startsWith('ev.bao_an') ? 'tu_vi' : mode, hunt && !shop);
        const why = skipped(view, preview, index);
        if (index === undefined) return say(['Không có phương án an toàn, chờ người chơi', ...why].join('\n'));
        if (++steps > MAX_STEPS) return stop('Sự kiện lặp quá nhiều, mod tự tắt');
        chose = view.id;
        mayFight = WINNABLE.has(view.choices.find((c) => c.index === index).risk?.level)
          ? 'rated'
          : hasCombat(Object.values(preview(index).branches).flat()) && 'hidden';
        say(['Đã chọn: ' + view.choices.find((c) => c.index === index).text, ...why].join('\n'));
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
