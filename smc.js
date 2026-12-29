/* Bildol — SMC theo hệ thống của trader (v20: đỉnh/đáy luân phiên tuyệt đối, râu thủng mốc đã hình thành = nến quét, nến theo giờ FXCM) (cùng luật với indicator TradingView, mục ⑥).
   • Nến tạo đỉnh: nến giảm, đóng cửa < Low nến liền trước. Nến tạo đáy: nến tăng, đóng cửa > High nến liền trước.
   • Nến xác nhận: một nến cùng loại tiếp theo, ở giữa không có nến loại ngược lại.
   • Đỉnh/đáy tạm thành CHÍNH THỨC khi giá ĐÓNG CỬA phá đỉnh/đáy gần nhất của cùng khung
     (BOS nếu thuận xu hướng, CHoCH nếu đảo xu hướng).
   • Vùng thanh khoản: đỉnh/đáy gần nhất, 2-3-4 đỉnh/đáy bằng nhau, trendline. Nến quét: râu vượt, đóng cửa quay lại.
   • CL1: thuận H4 tại Premium/Discount H4 (sau khi H4 đóng nến tạo đáy/đỉnh).
     CL2: chân hồi trên khung chart sau khi khung chart CHoCH ngược H4, tại Discount/Premium của khung chart. */
"use strict";

const SMC = (() => {
  // ───── cấu trúc một khung: trả về trạng thái sau MỖI nến ─────
  function structure(c, eqTol = 1.5) {
    // A.7 bổ sung 12/11: mốc tạm chưa hình thành đủ mà râu chỉ vượt ≤ eqTol rồi đóng cửa quay lại -> coi là bằng nhau, giữ mốc.
    const EQ = eqTol;
    const n = c.length, out = new Array(n);
    if (!n) return out;
    // cực trị trong đoạn [b0, b]; đoạn rỗng (b0 > b) -> [±Infinity, null]
    const lowestFrom = (b0, b) => { let m = Infinity, mi = null; for (let i = b; i >= Math.max(b0, b - 400); i--) if (c[i].low < m) { m = c[i].low; mi = i; } return [m, mi]; };
    const highestFrom = (b0, b) => { let m = -Infinity, mi = null; for (let i = b; i >= Math.max(b0, b - 400); i--) if (c[i].high > m) { m = c[i].high; mi = i; } return [m, mi]; };
    let trend = 0, oTop = null, oTopI = null, oBot = null, oBotI = null, tTop = null, tTopI = null, tBot = null, tBotI = null;
    let lastF = 0, topCf = false, botCf = false, hiRun = c[0].high, hiRunI = 0, loRun = c[0].low, loRunI = 0;
    let up = null, upI = null, upTemp = false, loUp = null, loUpI = null, dn = null, dnI = null, dnTemp = false, hiDn = null, hiDnI = null;
    let extHi = c[0].high, extLo = c[0].low, lastBfI = -1, lastTfI = -1;
    let upTfI = null, dnBfI = null; // nến tạo đỉnh của đỉnh tạm / nến tạo đáy của đáy tạm (tính từ cây làm đỉnh/đáy)
    out[0] = { trend, oTop, oTopI, oBot, oBotI, tTop, tTopI, tBot, tBotI, extHi, extLo, ev: 0, fm: 0, nTop: false, nBot: false, topHH: false, botHL: false, brk: null, brkI: null, up, upI, dn, dnI };
    for (let b = 1; b < n; b++) {
      const k = c[b], bf = k.close > c[b - 1].high && k.close > k.open, tf = k.close < c[b - 1].low && k.close < k.open;
      let ev = 0, fm = 0, nTop = false, nBot = false, topHH = false, botHL = false, brk = null, brkI = null;
      if (k.high > hiRun) { hiRun = k.high; hiRunI = b; }
      if (k.low < loRun) { loRun = k.low; loRunI = b; }
      extHi = Math.max(extHi, k.high); extLo = Math.min(extLo, k.low);
      if (up != null && k.low < loUp) { loUp = k.low; loUpI = b; }
      if (dn != null && k.high > hiDn) { hiDn = k.high; hiDnI = b; }
      if (bf) lastBfI = b;
      if (tf) lastTfI = b;
      // nến tạo đỉnh/đáy đang hình thành vươn xa hơn -> dời cực trị của nó
      if (lastF === -1 && tTop != null && k.high > tTop && !(k.high - tTop <= EQ && k.close <= tTop)) { tTop = k.high; tTopI = b; topCf = false; }
      if (lastF === 1 && tBot != null && k.low < tBot && !(tBot - k.low <= EQ && k.close >= tBot)) { tBot = k.low; tBotI = b; botCf = false; }
      if (tf) {
        if (lastF !== -1) {
          tTop = hiRun; tTopI = hiRunI; topCf = false; lastF = -1; fm = -1;
          // Chỉ tìm ĐỈNH TẠM tiếp theo khi đáy trước đó đã CHÍNH THỨC (xu hướng tăng) hoặc chưa có cấu trúc.
          // Xu hướng giảm: mốc phía trên vẫn là đỉnh chính thức (LH); nến tạo đỉnh lúc này chỉ là nhịp hồi.
          loRun = k.low; loRunI = b;
        } else if (!topCf) { topCf = true; fm = -2; }
      } else if (bf) {
        if (lastF !== 1) {
          tBot = loRun; tBotI = loRunI; botCf = false; lastF = 1; fm = 1;
          // Chỉ tìm ĐÁY TẠM tiếp theo khi đỉnh trước đó đã CHÍNH THỨC (xu hướng giảm) hoặc chưa có cấu trúc.
          hiRun = k.high; hiRunI = b;
        } else if (!botCf) { botCf = true; fm = 2; }
      }
      // Bắt đầu tìm đỉnh/đáy TẠM tiếp theo ở nến tạo đỉnh/đáy ĐẦU TIÊN sau khi mốc trước đã chính thức
      if (tf && upTemp && up != null && upTfI == null && b >= upI) upTfI = b;
      if (bf && dnTemp && dn != null && dnBfI == null && b >= dnI) dnBfI = b;
      if (tf && trend !== -1 && up == null && (trend !== 1 || hiDnI != null)) {
        if (trend === 1) { up = hiDn; upI = hiDnI; } else { up = tTop; upI = tTopI; } // cực trị dò ngược từ đáy chính thức
        upTemp = true; upTfI = b;
        [loUp, loUpI] = lowestFrom(upI + 1, b); // đáy phải nằm SAU cây đỉnh
      }
      if (bf && trend !== 1 && dn == null && (trend !== -1 || loUpI != null)) {
        if (trend === -1) { dn = loUp; dnI = loUpI; } else { dn = tBot; dnI = tBotI; } // thấp nhất kể từ đỉnh chính thức
        dnTemp = true; dnBfI = b;
        [hiDn, hiDnI] = highestFrom(dnI + 1, b); // đỉnh phải nằm SAU cây đáy
      }
      // phá cấu trúc theo giá đóng cửa
      //  - mốc CHÍNH THỨC: đóng cửa vượt là CHoCH/BOS ngay
      //  - mốc TẠM: phải có nhịp hồi (nến tạo đáy SAU cây đỉnh tạm / nến tạo đỉnh SAU cây đáy tạm, cách ít nhất 1 cây)
      //    rồi mới đóng cửa phá (quy tắc 3.2); chưa có nhịp hồi thì giá đi tiếp chỉ là kéo dài đỉnh/đáy tạm.
      //    Cụ thể với đỉnh tạm: đã có nến tạo đỉnh (từ cây đỉnh trở đi), sau đó có nến tạo đáy, và đáy hồi (thấp nhất sau
      //    cây đỉnh) có nến tạo đáy của chính nó -> đỉnh - đáy luôn xen kẽ, đáy không bao giờ trùng cây với đỉnh.
      // Hình thành đủ theo A.7 + làm rõ 11/11: đã có nến XÁC NHẬN (nến tạo cùng loại kế tiếp, giữa không có nến tạo ngược loại).
      // Dùng cho việc GIỮ MỐC khi bị râu quét; phá cấu trúc vẫn đòi nhịp hồi 3.2 (pullUp/pullDn). Sửa 11/11 chiều, ca 10/11 18:00–20:30 M15.
      const upCf = upTfI != null && lastTfI > upTfI && !(lastBfI > upTfI), dnCf = dnBfI != null && lastBfI > dnBfI && !(lastTfI > dnBfI);
      const pullUp = upTemp && upTfI != null && loUpI != null && loUpI > upI && ((lastBfI > upTfI && lastBfI >= loUpI) || (k.close > up && k.close > k.open));
      const pullDn = dnTemp && dnBfI != null && hiDnI != null && hiDnI > dnI && ((lastTfI > dnBfI && lastTfI >= hiDnI) || (k.close < dn && k.close < k.open));
      // 25/11 (người dùng: bổ sung mapping thiếu, ca 03:15 TVC 15m 25/11): có nến tạo ngược chiều + cực trị hồi, cây ĐÓNG CỬA PHÁ mốc có thân
      // cùng chiều phá thì tính là kết thúc nhịp hồi — không cần thêm nến tạo đỉnh/đáy (định nghĩa nến tạo KHÔNG đổi).
      if (up != null && k.close > up && (upTemp ? pullUp : loUpI != null)) {
        brk = up; brkI = upI;
        if (upTemp) { nTop = true; topHH = oTop == null || up > oTop; oTop = up; oTopI = upI; }
        nBot = true; botHL = oBot == null || loUp > oBot; oBot = loUp; oBotI = loUpI;
        ev = trend === 1 ? 1 : 2; trend = 1;
        dn = oBot; dnI = oBotI; dnTemp = false;
        [hiDn, hiDnI] = highestFrom(oBotI + 1, b);
        up = null; upTemp = false; tTop = null; tBot = null;
        extHi = Math.max(oBot, hiDn); extLo = oBot;
      } else if (dn != null && k.close < dn && (dnTemp ? pullDn : hiDnI != null)) {
        brk = dn; brkI = dnI;
        if (dnTemp) { nBot = true; botHL = oBot == null || dn > oBot; oBot = dn; oBotI = dnI; }
        nTop = true; topHH = oTop == null || hiDn > oTop; oTop = hiDn; oTopI = hiDnI;
        ev = trend === -1 ? -1 : -2; trend = -1;
        up = oTop; upI = oTopI; upTemp = false;
        [loUp, loUpI] = lowestFrom(oTopI + 1, b);
        dn = null; dnTemp = false; tTop = null; tBot = null;
        extLo = Math.min(oTop, loUp); extHi = oTop;
      } else {
        // Đỉnh/đáy TẠM chưa hình thành đủ: giá vượt (kể cả bằng râu) -> dời mốc tới cực trị mới.
        // (dời mốc thì đáy/đỉnh hồi phải tìm lại từ SAU cây mới)
        // Đỉnh/đáy tạm đã hình thành đủ (có nhịp hồi 3.2, HOẶC có nến xác nhận mà nến này chỉ râu vượt rồi đóng cửa quay lại) = NẾN QUÉT, giữ nguyên mốc.
        if (upTemp && up != null && k.high > up && !pullUp && !(upCf && k.close <= up) && !(k.high - up <= EQ && k.close <= up)) { up = k.high; upI = b; loUp = Infinity; loUpI = null; upTfI = tf ? b : null; }
        if (dnTemp && dn != null && k.low < dn && !pullDn && !(dnCf && k.close >= dn) && !(dn - k.low <= EQ && k.close >= dn)) { dn = k.low; dnI = b; hiDn = -Infinity; hiDnI = null; dnBfI = bf ? b : null; }
      }
      // upOk/dnOk: đỉnh/đáy tạm của nhịp hiện tại đã HÌNH THÀNH ĐỦ (nến tạo + nhịp hồi, luật 3.2/8) -> mốc cố định cho Fibo KB2
      const upOk = upTemp && up != null && upTfI != null && loUpI != null && loUpI > upI && lastBfI > upTfI && lastBfI >= loUpI;
      const dnOk = dnTemp && dn != null && dnBfI != null && hiDnI != null && hiDnI > dnI && lastTfI > dnBfI && lastTfI >= hiDnI;
      out[b] = { trend, oTop, oTopI, oBot, oBotI, tTop, tTopI, tBot, tBotI, extHi, extLo, ev, fm, nTop, nBot, topHH, botHL, brk, brkI, up, upI, dn, dnI, upOk, dnOk };
    }
    return out;
  }

  // ───── khung lớn (H4) tại thời điểm t: dùng nến H4 ĐÃ ĐÓNG gần nhất ─────
  function htfAt(h4c, h4s, sec, t) {
    let lo = 0, hi = h4c.length - 1, j = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (h4c[m].time <= t) { j = m; lo = m + 1; } else hi = m - 1; }
    // nến H4 chứa t chưa đóng -> lấy nến trước nó
    const k = j >= 0 && t < h4c[j].time + sec ? j - 1 : j;
    if (k < 0) return null;
    const s = h4s[k], T = (i) => (i == null ? null : h4c[i].time);
    return { ...s, tTopT: T(s.tTopI), tBotT: T(s.tBotI), oTopT: T(s.oTopI), oBotT: T(s.oBotI) };
  }

  // ───── nến tạo / xác nhận của MỘT đỉnh/đáy (chỉ đỉnh/đáy thuộc cấu trúc của khung này) ─────
  // Nến tạo đỉnh: nến GIẢM đầu tiên (tính từ cây nến làm đỉnh) đóng cửa < Low nến liền trước.
  // Nến xác nhận đỉnh: nến tạo đỉnh kế tiếp, ở giữa KHÔNG có nến tạo đáy. (đáy: đối xứng)
  const isTF = (c, j) => j > 0 && c[j].close < c[j - 1].low && c[j].close < c[j].open;
  const isBF = (c, j) => j > 0 && c[j].close > c[j - 1].high && c[j].close > c[j].open;
  function formOf(c, e, end, top) {
    const F = top ? isTF : isBF, O = top ? isBF : isTF;
    let f = -1;
    for (let j = Math.max(1, e); j <= end; j++) if (F(c, j)) { f = j; break; }
    if (f < 0) return null;
    let cf = null;
    for (let j = f + 1; j <= end; j++) { if (O(c, j)) break; if (F(c, j)) { cf = j; break; } }
    return { f, cf };
  }
  // tất cả nến tạo/xác nhận cần vẽ: của đỉnh/đáy CHÍNH THỨC (vẽ khi đỉnh/đáy được công nhận) + của đỉnh/đáy TẠM đang chờ
  function formMarks(c, ms) {
    const out = [], n = c.length;
    for (let i = 1; i < n; i++) {
      const m = ms[i];
      if (m.nTop) { const r = formOf(c, m.oTopI, i, true); if (r) out.push({ side: "top", f: r.f, cf: r.cf, pending: false }); }
      if (m.nBot) { const r = formOf(c, m.oBotI, i, false); if (r) out.push({ side: "bot", f: r.f, cf: r.cf, pending: false }); }
    }
    const L = ms[n - 1];
    if (L && L.trend !== -1 && L.up != null) { const r = formOf(c, L.upI, n - 1, true); if (r) out.push({ side: "top", f: r.f, cf: r.cf, pending: true }); }
    if (L && L.trend !== 1 && L.dn != null) { const r = formOf(c, L.dnI, n - 1, false); if (r) out.push({ side: "bot", f: r.f, cf: r.cf, pending: true }); }
    return out;
  }

  // ───── thanh khoản + nến quét của một khung ─────
  // CHỈ 4 loại thanh khoản của đúng khung này (mức có sẵn trước khi nến mở):
  //  1) đỉnh/đáy gần nhất của cấu trúc (đỉnh LH/đỉnh tạm, đáy HL/đáy tạm)
  //  2) 2-3-4 đỉnh/đáy bằng nhau (lệch ≤ eqTol) chưa bị phá
  //  3) trendline nối 2 đỉnh chính thức gần nhất (xu hướng giảm) / 2 đáy chính thức gần nhất (xu hướng tăng)
  //  4) range: biên trên/dưới vùng đi ngang = chính là đỉnh/đáy gần nhất hai phía (đã nằm trong loại 1)
  // Nến quét (xét khi nến ĐÃ ĐÓNG): râu vượt mức, giá đóng cửa quay lại bên trong. Mỗi mức chỉ tính lần quét đầu tiên.
  function liquidity(c, ms, opt) {
    const n = c.length, sw = new Array(n).fill(null);
    const offT = [], offB = [], tops = [], bots = [], taken = new Set();
    const tlAt = (P, i) => { const a = P[P.length - 2], b = P[P.length - 1]; return b.i > a.i ? b.p + (b.p - a.p) / (b.i - a.i) * (i - b.i) : null; };
    // gom các mức gần nhau (≤ eqTol) thành nhóm; trả về mức đại diện (cực trị của nhóm)
    const groups = (arr, top) => {
      const s = [...arr].sort((x, y) => x.p - y.p), g = [];
      for (const x of s) { const last = g[g.length - 1]; if (last && x.p - last.lo <= opt.eqTol) { last.m.push(x); last.hi = x.p; } else g.push({ lo: x.p, hi: x.p, m: [x] }); }
      return g.map((q) => ({ p: top ? q.hi : q.lo, n: q.m.length, key: q.m.map((x) => x.i).sort((a, b) => a - b).join(","), m: q.m }));
    };
    // 16/12 (người dùng): $ = đỉnh/đáy GẦN NHẤT còn hiệu lực; đã bị quét (hoặc phá) thì lấy đỉnh/đáy liền kề trước
    const kOf = (top, p, i) => (top ? "T" : "B") + i + "@" + p;
    // 16/12 20:12: TL vừa hình thành phải kiểm lại các nến từ sau điểm thứ 2 tới cây `upto` — đã có cây đóng cửa vượt đường thì TL sinh ra đã bị phá
    const tlChk = new Set();
    const tlBroke = (P, top, upto) => {
      if (P.length < 2) return false;
      const a = P[P.length - 2], b = P[P.length - 1]; if (!(b.i > a.i)) return false;
      const sl = (b.p - a.p) / (b.i - a.i);
      for (let j = Math.max(b.i + 1, upto - 999); j <= upto; j++) { const v = b.p + sl * (j - b.i), cj = c[j].close; if (top ? cj > v : cj < v) return true; }
      return false;
    };
    const levels = (pm, i, top) => {
      const off = top ? offT : offB, L = [];
      let near = top ? pm.up : pm.dn, nearI = top ? pm.upI : pm.dnI;
      if (near != null && taken.has(kOf(top, near, nearI))) { near = null; nearI = null; }
      if (near == null) nearI = null; // 23/12: sau CHoCH/BOS mốc up/dn bị xoá giá nhưng chỉ số nến còn cũ → chặn mất đỉnh/đáy gần nhất còn hiệu lực (ca 23/11 08:15 TVC M15, đỉnh 3626.741); Pine không bị
      // Luật B.1 "đỉnh/đáy gần nhất" tính cả đỉnh/đáy TẠM đã hình thành đủ (A.7). pm.up/pm.dn là mốc
      // dùng để phá cấu trúc, trong xu hướng tăng nó đứng im ở đáy chính thức rất xa; đáy thật sự gần
      // nhất là đỉnh/đáy tạm mới hơn đang nằm trong off. Mức trong off đứng một mình trước đây chỉ
      // tham gia nhóm "2-3-4 bằng nhau", không bao giờ thành mức quét.
      if (opt.liqTemp !== false) for (const x of off) if (!taken.has(kOf(top, x.p, x.i)) && (nearI == null || x.i > nearI)) { near = x.p; nearI = x.i; }
      const cand = near != null && !off.some((x) => x.i === nearI) ? [...off, { p: near, i: nearI }] : off;
      for (const q of groups(cand, top)) if (q.n >= 2) L.push({ p: q.p, key: (top ? "EH" : "EL") + q.key, txt: `${q.n} ${top ? "đỉnh" : "đáy"} bằng nhau ${q.p.toFixed(2)}`, n: q.n, i: Math.min(...q.m.map((x) => x.i)), m: q.m });
      if (near != null && !L.some((x) => Math.abs(x.p - near) <= opt.eqTol))
        L.push({ p: near, key: (top ? "T" : "B") + nearI + "@" + near, txt: `${top ? "đỉnh" : "đáy"} gần nhất ${near.toFixed(2)}`, n: 1, i: nearI });
      // 16/12–17/12 (người dùng): trendline nối 2 đỉnh (2 đáy) gần hiện tại nhất của cùng khung (cả đỉnh/đáy tạm đã hình thành đủ), KHÔNG xét xu hướng hay dốc; chênh ≤ eqTol là EQ, không phải TL
      const P = top ? tops : bots, okTl = opt.trendline && P.length >= 2 && Math.abs(P[P.length - 1].p - P[P.length - 2].p) > opt.eqTol;
      const t = okTl ? tlAt(P, i) : null;
      const tk = (top ? "TL" : "BL") + (P.length >= 2 ? P[P.length - 2].i + "-" + P[P.length - 1].i : "");
      if (t != null && !taken.has(tk) && !tlChk.has(tk)) { tlChk.add(tk); if (tlBroke(P, top, i - 1)) taken.add(tk); }
      if (t != null) L.push({ p: t, key: (top ? "TL" : "BL") + P[P.length - 2].i + "-" + P[P.length - 1].i, txt: "trendline", tl: true, tla: P[P.length - 2], tlb: P[P.length - 1] });
      return L;
    };
    let curH = [], curL = [], tl = null, tlB = null;
    for (let i = 1; i < n; i++) {
      const k = c[i], m = ms[i], pm = ms[i - 1];
      const LH = levels(pm, i, true), LL = levels(pm, i, false);
      const tH = [], tL = [];
      let tlH = null, tlL = null; // 2 điểm trendline bị quét (để ẩn nhãn ✕TL khi giá đóng cửa vượt trendline sau đó — 20/11 21:18)
      let eqH = null, eqL = null; // 16/12: nhóm EQH/EQL bị quét {p, i0}
      let nrH = null, nrL = null; // 17/12: $ đỉnh/đáy gần nhất bị quét {p, i0}
      for (const L of LH) if (!taken.has(L.key) && k.high > L.p && k.close < L.p) { tH.push(L.txt); taken.add(L.key); if (L.n === 1 && !L.tl) nrH = { p: L.p, i0: L.i }; if (L.tl) tlH = { a: L.tla, b: L.tlb }; if (L.m) { for (const x of L.m) taken.add(kOf(true, x.p, x.i)); if (!eqH || L.p > eqH.p) eqH = { p: L.p, i0: L.i }; } }
      for (const L of LL) if (!taken.has(L.key) && k.low < L.p && k.close > L.p) { tL.push(L.txt); taken.add(L.key); if (L.n === 1 && !L.tl) nrL = { p: L.p, i0: L.i }; if (L.tl) tlL = { a: L.tla, b: L.tlb }; if (L.m) { for (const x of L.m) taken.add(kOf(false, x.p, x.i)); if (!eqL || L.p < eqL.p) eqL = { p: L.p, i0: L.i }; } }
      // 16/12 17:58 (người dùng): TL bị phá (đóng cửa vượt giá trị TL kéo dài) → vô hiệu, ẩn
      for (const L of LH) if (L.tl && !taken.has(L.key) && k.close > L.p) taken.add(L.key);
      for (const L of LL) if (L.tl && !taken.has(L.key) && k.close < L.p) taken.add(L.key);
      if (tH.length || tL.length) {
        // 16/12 Risk Entry: thanh khoản đối diện gần nhất (còn hiệu lực) làm TP1 — quét đỉnh → mức đáy cao nhất dưới giá đóng; quét đáy → ngược lại
        const opp = (A, below) => { let r = null; for (const L of A) if (!taken.has(L.key) && (below ? L.p < k.close && (r == null || L.p > r) : L.p > k.close && (r == null || L.p < r))) r = L.p; return r; };
        sw[i] = { bear: tH.length ? tH : null, bull: tL.length ? tL : null, bearTl: tlH, bullTl: tlL, bearEq: eqH, bullEq: eqL, bearNr: nrH, bullNr: nrL, tpBear: tH.length ? opp(LL, true) : null, tpBull: tL.length ? opp(LH, false) : null };
      }
      // cập nhật sau khi nến đóng: mức bị phá bằng giá đóng cửa thì bỏ; đỉnh/đáy chính thức mới thì thêm
      for (let j = offT.length - 1; j >= 0; j--) if (k.close > offT[j].p) offT.splice(j, 1);
      for (let j = offB.length - 1; j >= 0; j--) if (k.close < offB[j].p) offB.splice(j, 1);
      // 16/12 sửa lỗi: đỉnh/đáy chính thức đã có trong danh sách (từ lúc là đỉnh/đáy tạm, cùng cây) thì KHÔNG thêm lần nữa — trước đây bị gộp thành EQH×2/EQL×2 giả
      // 17/12 (người dùng): trendline nối 2 đỉnh (2 đáy) GẦN HIỆN TẠI NHẤT của cùng khung — gồm cả đỉnh/đáy tạm đã hình thành đủ, không chỉ chính thức.
      // tops/bots giữ 3 điểm gần nhất, sắp theo cây, không trùng cây.
      const tlAdd = (A, p, i) => { if (A.some((x) => x.i === i)) return; A.push({ p, i }); A.sort((a, b) => a.i - b.i); while (A.length > 3) A.shift(); };
      if (m.nTop) { if (!offT.some((x) => x.i === m.oTopI)) { offT.push({ p: m.oTop, i: m.oTopI }); if (offT.length > 8) offT.shift(); } tlAdd(tops, m.oTop, m.oTopI); }
      if (m.nBot) { if (!offB.some((x) => x.i === m.oBotI)) { offB.push({ p: m.oBot, i: m.oBotI }); if (offB.length > 8) offB.shift(); } tlAdd(bots, m.oBot, m.oBotI); }
      // Luật A.7 (chốt 28/10, làm rõ 11/11): đỉnh/đáy TẠM đã hình thành đủ cũng là thanh khoản loại 1.
      // Mốc "đủ" lấy cái nào ĐẾN TRƯỚC:
      //   - nến xác nhận (A.2): fm === 2 cho đáy, fm === -2 cho đỉnh;
      //   - nhịp hồi ngược chiều: một đỉnh tạm mới ra đời (fm === -1) thì đáy tạm trước nó đã đủ, và ngược lại.
      // Chỉ lấy nhịp hồi thì trên chuỗi tăng một mạch, mức vào danh sách quá muộn và bỏ lỡ cú quét
      // (ca đáy 4026,04 ngày 06/11 bị nến 22:00 ngày 10/11 quét, TVC 11/11).
      // Không đưa vào tops/bots vì trendline vẫn chỉ nối đỉnh/đáy CHÍNH THỨC (luật B.3).
      if (opt.liqTemp !== false) {
        const okB = m.fm === 2 || (m.fm === -1 && m.tTopI != null && m.tBotI != null && m.tBotI < m.tTopI);
        const okT = m.fm === -2 || (m.fm === 1 && m.tBotI != null && m.tTopI != null && m.tTopI < m.tBotI);
        if (okB && m.tBot != null && m.tBotI != null && !offB.some((x) => x.i === m.tBotI)) { offB.push({ p: m.tBot, i: m.tBotI }); if (offB.length > 8) offB.shift(); tlAdd(bots, m.tBot, m.tBotI); }
        if (okT && m.tTop != null && m.tTopI != null && !offT.some((x) => x.i === m.tTopI)) { offT.push({ p: m.tTop, i: m.tTopI }); if (offT.length > 8) offT.shift(); tlAdd(tops, m.tTop, m.tTopI); }
      }
      if (i === n - 1) {
        // các mức đang còn hiệu lực cho nến KẾ TIẾP (để vẽ)
        const nx = levels(m, i + 1, true).filter((L) => !taken.has(L.key)), ny = levels(m, i + 1, false).filter((L) => !taken.has(L.key));
        curH = nx.filter((L) => !L.tl).map((L) => ({ p: L.p, i: L.i, n: L.n }));
        curL = ny.filter((L) => !L.tl).map((L) => ({ p: L.p, i: L.i, n: L.n }));
        // 16/12: TL đỉnh và TL đáy cùng lúc, không xét xu hướng; ẩn khi đã bị quét
        const okD = opt.trendline && tops.length >= 2 && Math.abs(tops[tops.length - 1].p - tops[tops.length - 2].p) > opt.eqTol && !taken.has("TL" + tops[tops.length - 2].i + "-" + tops[tops.length - 1].i);
        const okU = opt.trendline && bots.length >= 2 && Math.abs(bots[bots.length - 1].p - bots[bots.length - 2].p) > opt.eqTol && !taken.has("BL" + bots[bots.length - 2].i + "-" + bots[bots.length - 1].i);
        tl = okD && !tlBroke(tops, true, i) ? { a: tops[tops.length - 2], b: tops[tops.length - 1] } : null;
        tlB = okU && !tlBroke(bots, false, i) ? { a: bots[bots.length - 2], b: bots[bots.length - 1] } : null;
      }
    }
    return { sw, liqH: curH, liqL: curL, tl, tlB };
  }

  // ───── 17/12 (người dùng, CHƯA kiểm chứng): FALSE BREAK (FB) — đặc tả `bildol-fb-dac-ta-17-12.md` mục 9 ─────
  // Viết cho Buy trong "hệ đã lật" (Sell: lật giá o/h/l/c = −, h↔l) để một logic dùng cho cả hai chiều.
  // Kích hoạt: cú phá Major/Minor/CHoCH/False ChoCH (mainStruct) theo chiều giảm (mức = mức phá) hoặc quét thanh khoản đáy (mức = giá đóng cây quét).
  // Sau kích hoạt: nến tạo đáy (đóng > High cây trước, nến tăng) đến TRƯỚC nến xác nhận (đóng < Low cây trước, nến giảm) → ứng viên.
  // Đáy = Low thấp nhất từ cây phá tới cây tạo đáy. Có cây đóng cửa trên mức (từ cây tạo đáy, trước/cùng nến tạo đỉnh) → ĐÁNH DẤU FB (ở cây đáy).
  // Đóng cửa dưới đáy → vô hiệu. Nến tạo đỉnh sau đó → Fibo (1 = đáy, 0 = Đỉnh = High cao nhất từ cây phá tới cây tạo đỉnh).
  // E1 = giữa Low và Close cây đáy (từ lúc đánh dấu). Cây râu thủng 0.618 đóng trên 0.618 → từ cây sau: E2 0.618, E3 0.705, E4 0.79.
  // SL = đáy − slFb (vàng 2). TP1 = 3R; TP2 = đỉnh khung đang xem cũ gần nhất phía trên; TP3 = đỉnh khung lớn (H4; chart H4 → D1) gần nhất phía trên.
  // Ngoại lệ: chưa chạm 0.618 mà có nến tạo đáy với đáy mới cao hơn → chờ nến tạo đỉnh của nhịp mới rồi kéo Fibo mới (huỷ Limit chưa khớp).
  function fbSetups(c, ms, L, MSE, opt = {}) {
    const buf = opt.slFb ?? 2, tol = opt.tol ?? buf / 10, htf = opt.htfTops || null; // htfTops: [{p, t, side}] đỉnh/đáy khung lớn, t = thời điểm đã hình thành (giây)
    const evAt = new Map();
    for (const e of MSE) if (["Major", "Minor"].includes(e.kind)) /* 17/12 12:27: chỉ Major/Minor + quét thanh khoản */ { if (!evAt.has(e.i)) evAt.set(e.i, []); evAt.get(e.i).push(e); }
    const out = [];
    const mnSw = new Set((MSE.sweeps || []).map((x) => x.i + "|" + (x.side === "bot" ? 1 : -1)));
    // 23/12 14:51 (người dùng): mỗi khung chỉ ưu tiên MỘT FB hiện nhãn mới nhất, kể cả ngược chiều → chạy song song hai chiều theo từng nến. Khớp Pine 12-23 AK.
    const steps = [], cu = {}, fin = [];
    for (const s of [1, -1]) {
      const O = (i) => (s === 1 ? c[i].open : -c[i].open), H = (i) => (s === 1 ? c[i].high : -c[i].low), Lo = (i) => (s === 1 ? c[i].low : -c[i].high), C = (i) => (s === 1 ? c[i].close : -c[i].close);
      const bf = (i) => C(i) > H(i - 1) && C(i) > O(i), tf = (i) => C(i) < Lo(i - 1) && C(i) < O(i);
      const R = (x) => (x == null ? null : s * x); // trả về giá thật
      const tops = []; // đỉnh (hệ lật) khung đang xem còn hiệu lực
      const t2l = opt.tp2Tops ? [...opt.tp2Tops].sort((x, y) => x.t - y.t) : null; let t2k = 0;
      let cand = null, cur = null, vc = null; // vc: ứng viên FB biến thể internal (18/12 10:25)
      const placeOte = (S, j) => { const F = S.fibs[S.fibs.length - 1], lv = (r) => F.top - r * (F.top - F.bot); F.sw = true; F.swI = j; for (const [tag, r] of [["E2", 0.618], ["E3", 0.705], ["E4", 0.79]]) place(S, j, tag, lv(r)); };
      const closeOrders = (S, j, why) => { for (const o of S.orders) if (o.st === "wait" || o.st === "pend") { o.st = "cancel"; o.end = j; o.why = why; } };
      const place = (S, j, tag, e) => {
        const sl = S.bot - buf, r = e - sl; if (!(r > 0)) return;
        let tp2 = null; for (const t of tops) if (t.p > e && (tp2 == null || t.p < tp2)) tp2 = t.p;
        let tp3 = null; if (htf) for (const t of htf) if (t.side === s && t.t <= c[j].time && s * t.p > e && (tp3 == null || s * t.p < tp3)) tp3 = s * t.p;
        S.orders.push({ tag, i: j, e, sl, r, tp1: e + 3 * r, tp2, tp3, st: "pend", grp: S.vt ? "internal" : (S.legs || 1) > 1 ? "doiFibo" : "chuan", from: tag === "E1" || S.vt ? j + 1 : Math.max(j + 1, S.mark + 3) /* 17/12 16:37: E2–E4 khớp từ nến thứ 3 sau nến FB; 18/12 08:38: E1 không áp */, mx: -Infinity, hit2: false, hit3: false });
      };
      cu[s] = { get: () => cur, kill: (j) => { cur.ph = "dead"; cur.why = "có FB ngược chiều mới"; cur.endI = j; closeOrders(cur, j, "FB ngược chiều mới"); } };
      steps.push((j) => {
        const m = ms[j] || {};
        // 18/12 (sửa lỗi TP2/TP3 của E1 lấy nhầm mốc vừa bị chính nến đánh dấu đóng cửa phá):
        // bỏ mốc đã bị ĐÓNG CỬA phá bởi cây j TRƯỚC khi đặt lệnh E1 (cây j cũng là cây đánh dấu FB/biến thể ở bước 3/3b bên dưới).
        for (let k = tops.length - 1; k >= 0; k--) if (C(j) > tops[k].p) tops.splice(k, 1);
        // 1) cập nhật lệnh của setup hiện tại + mọi setup cũ còn lệnh mở
        for (const S of out) if (S.side === s && S.live) {
          for (const o of S.orders) {
            if (j < o.from) continue;
            if (opt.form && (S.act == null || j <= S.act)) continue; // 23/12 V1: chưa được khung neo xác nhận → chưa khớp lệnh
            if (o.st === "pend" && Lo(j) <= o.e) { o.st = "open"; o.fill = j; }
            if (o.st === "open") {
              if (Lo(j) <= o.sl) { o.st = "sl"; o.end = j; }
              else if (j > o.fill && H(j) >= o.tp1) { o.st = "tp"; o.end = j; }
              else if (j === o.fill && C(j) >= o.tp1) { o.st = "tp"; o.end = j; }
              o.mx = Math.max(o.mx, H(j));
            }
            if (o.fill != null && (o.st === "open" || o.st === "tp") && o.sl2 == null) {
              // TP2/TP3 có chạm trước SL không (theo dõi tới khi chạm SL hoặc hết dữ liệu)
              if (o.tp2 != null && H(j) >= o.tp2 && !(Lo(j) <= o.sl)) o.hit2 = true;
              if (o.tp3 != null && H(j) >= o.tp3 && !(Lo(j) <= o.sl)) o.hit3 = true;
            }
            if (o.fill != null && Lo(j) <= o.sl) o.sl2 = j;
          }
          if (!S.orders.some((o) => o.st === "pend" || o.st === "open" || (o.fill != null && o.sl2 == null && o.st === "tp")) && S.ph === "dead") S.live = false;
        }
        // 0) 17/12 12:50: FB đã đánh dấu bị đóng cửa phá lại dưới đáy → vô hiệu + ẩn
        for (const S of out) if (S.side === s && S.hideI == null && !S.fixed && j > S.mark) {
          const F = S.fibs.length ? S.fibs[S.fibs.length - 1] : null; // 17/12 13:12: đóng vượt Fibo 0 → FB đã chạy, giữ nhãn
          if (F && C(j) > F.top) S.fixed = j; else if (C(j) < S.bot0) S.hideI = j;
        }
        // 2) setup đang theo dõi
        if (cur && cur.ph !== "dead") {
          const S = cur;
          if (C(j) < S.bot) { S.ph = "dead"; S.why = "đóng dưới đáy"; S.endI = j; closeOrders(S, j, "vô hiệu"); }
          else if (S.ph === "top") {
            if (tf(j)) {
              let hi = -Infinity; for (let k = S.tdI; k <= j; k++) hi = Math.max(hi, H(k)); // 17/12 12:27: đỉnh tính từ cây tạo đáy
              S.fibs.push({ bot: S.bot, botI: S.botI, top: hi, topI: j, sw: false, touch: false });
              S.ph = "fib";
            }
          } else if (S.ph === "fib") {
            const F = S.fibs[S.fibs.length - 1], lv = (r) => F.top - r * (F.top - F.bot);
            if (Lo(j) <= lv(0.618)) { F.touch = true; S.nx = null; }
            if (!F.sw && (S.vt /* 18/12 10:25: biến thể — đặt E2–E4 ngay cây sau khi có Fibo, chạm OTE là khớp */ || (Lo(j) < lv(0.618) && C(j) > lv(0.618)))) { F.sw = true; F.swI = j; for (const [tag, r] of [["E2", 0.618], ["E3", 0.705], ["E4", 0.79]]) place(S, j, tag, lv(r)); }
            // 24/12 18:24 (người dùng): nhịp mới CHỈ khi giá chưa chạm 0.618, đã có nến tạo đáy với đáy hồi cao hơn, rồi ĐÓNG CỬA vượt mức 0 của nhịp này.
            // Chưa phá mức 0 thì giữ nguyên Fibo, tiếp tục chờ OTE. Mức 0 của nhịp mới chốt khi có nến tạo đỉnh (quay lại pha "top").
            if (!F.touch) {
              if (bf(j)) F.bf = true;
              if (C(j) > F.top) {
                let lo = Infinity, li = j; for (let k = F.topI; k <= j; k++) if (Lo(k) < lo) { lo = Lo(k); li = k; }
                if (F.bf && lo > S.bot) {
                  for (const o of S.orders) if (o.st === "pend") { o.st = "cancel"; o.end = j; o.why = "nhịp mới"; }
                  S.bot = lo; S.botI = li; S.tdI = li; S.legs = (S.legs || 1) + 1; S.ph = "top"; (S.legL = S.legL || []).push({ n: S.legs, p: s * lo, i: li, j });
                }
              } else if (H(j) > F.top) F.top = H(j); // râu vượt mức 0 mà không đóng qua → mức 0 lấy cực trị mới
            }
          }
        }
        // 3) ứng viên
        if (cand) {
          const K = cand;
          if (K.ph === "wait") {
            if (tf(j) && C(j) < Lo(j - 1) - tol && j - K.b <= 3) cand = null; /* 17/12 13:53: chỉ 3 cây sau cây break */ // nến xác nhận (lệch ≤ tol do khác sàn → chưa xác nhận) đến trước → break thành công
            else if (bf(j)) { let lo = Infinity, li = j; for (let k = K.b; k <= j; k++) if (Lo(k) < lo) { lo = Lo(k); li = k; } K.bot = lo; K.botI = li; K.tdI = j; K.ph = "base"; }
          }
          if (cand && K.ph === "base") {
            if (C(j) < K.bot) cand = null;
            else if (C(j) > K.lv && opt.trend && ((MSE.dirC || MSE.dir || [])[j] || 0) * s !== -1) { if (opt.dbg) opt.dbg.push({ j, s, kind: K.kind, why: "trend" }); cand = null; } // 17/12 18:28: Buy cần cấu trúc giảm, Sell cần tăng
            else if (C(j) > K.lv && opt.pdAt && (() => { const r = opt.pdAt(c[j].time); if (!r || r.top == null || r.bot == null || !(r.top > r.bot)) return false; /* 23/12: khung neo chưa có đáy/đỉnh còn hiệu lực → không tính %, khớp Pine (trước đây null bị coi là 0 → loại oan BUY ở đáy mới) */ const pos = (c[j].close - r.bot) / (r.top - r.bot); return s === 1 ? pos >= 0.5 : pos < 0.5; })()) { if (opt.dbg) opt.dbg.push({ j, s, kind: K.kind, why: "pd" }); cand = null; } // 17/12 18:12: ngược Premium/Discount khung lớn → bỏ ca
            else if (C(j) > K.lv && opt.htDir && opt.htDir(c[j].time) !== s) { if (opt.dbg) opt.dbg.push({ j, s, kind: K.kind, why: "neo" }); cand = null; } // 23/12 V1: cấu trúc khung neo phải THUẬN chiều lệnh
            else if (C(j) > K.lv && opt.poiHard && !opt.poiHard(c[j].time, s, Math.min(s * K.bot, s * K.lv), Math.max(s * K.bot, s * K.lv))) { if (opt.dbg) opt.dbg.push({ j, s, kind: K.kind, why: "poi" }); cand = null; } // 23/12: lọc POI khung neo (loại hẳn, khớp Pine)
            else if (C(j) > K.lv) {
              // ĐÁNH DẤU FB
              if (cur && cur.ph !== "dead") { cur.ph = "dead"; cur.why = "có FB mới"; cur.endI = j; closeOrders(cur, j, "FB mới"); }
              cur = { side: s, tmp: !!K.tmp, kind: K.kind, b: K.b, lv: K.lv, bot: K.bot, bot0: K.bot, botI: K.botI, tdI: K.tdI, mark: j, from: K.b, ph: "top", fibs: [], orders: [], live: true };
              const bc = Math.min(C(K.botI), O(K.botI)); place(cur, j, "E1", (Lo(K.botI) + bc) / 2); /* 17/12 18:20: E1 = 50% râu */
              // 18/12 (người dùng, lọc M1/M5 nhiễu): POI khung cao hơn — ĐIỀU KIỆN 1 TỐI THIỂU (khung cao hơn đã tạo đáy/đỉnh tại vùng, còn hiệu lực).
              // opt.poiAt(t) do nơi gọi truyền vào (SMC.poiLookup); KHÔNG loại setup, chỉ gắn cờ để so sánh thống kê trước (xem mục E, tài liệu dự án).
              if (opt.poiAt) { const pz = opt.poiAt(c[j].time), rb = s * cur.bot, rl = s * K.lv; cur.poiOk = poiActive(Math.min(rb, rl), Math.max(rb, rl), s, pz); cur.poiTag = cur.poiOk ? null : "ngoài POI"; }
              out.push(cur); cand = null; vc = null; // FB chuẩn đã đánh dấu → không xét biến thể của cùng cú phá
            } else if (j > K.tdI && tf(j)) cand = null; // nến tạo đỉnh mà chưa đóng lại trong mức
          }
        }
        // 3b) 18/12 10:25 (người dùng): FB BIẾN THỂ INTERNAL — sau cú phá Major/Minor/Sweep (có hay không có nến xác nhận),
        //     giá tạo đáy B1 → hồi lên đỉnh P1 (có nến tạo đáy rồi nến tạo đỉnh) → đáy B2 cao hơn B1 → ĐÓNG CỬA vượt P1 (internal = cấu trúc đảo).
        //     Nhãn tại đáy nhịp 2 (B2). E1 = 50% râu nến B2; Fibo 1 = B2, 0 = đỉnh khi có nến tạo đỉnh; E2–E4 chạm OTE là khớp; SL = B2 − 2.
        //     Không lọc chiều cấu trúc; vẫn lọc Premium/Discount khung lớn (theo giá đóng cửa nến B2).
        if (vc && j > vc.b) {
          if (Lo(j) < vc.b1) { vc.b1 = Lo(j); vc.b1I = j; vc.p1 = null; vc.seenBf = false; }
          else if (vc.p1 == null) { if (bf(j)) vc.seenBf = true; else if (vc.seenBf && tf(j)) { let hi = -Infinity, hiI = j; for (let k = vc.b1I; k <= j; k++) if (H(k) > hi) { hi = H(k); hiI = k; } vc.p1 = hi; vc.p1I = hiI; } }
          else if (C(j) > vc.p1) {
            let lo = Infinity, li = j; for (let k = vc.p1I; k <= j; k++) if (Lo(k) < lo) { lo = Lo(k); li = k; }
            const pdBad = opt.pdAt && (() => { const r = opt.pdAt(c[li].time); if (!r || r.top == null || r.bot == null || !(r.top > r.bot)) return false; /* 23/12: khung neo chưa có đáy/đỉnh còn hiệu lực → không tính %, khớp Pine (trước đây null bị coi là 0 → loại oan BUY ở đáy mới) */ const pos = (s * C(li) - r.bot) / (r.top - r.bot); return s === 1 ? pos >= 0.5 : pos < 0.5; })();
            const poiBad = opt.poiHard && !opt.poiHard(c[j].time, s, Math.min(s * lo, s * vc.p1), Math.max(s * lo, s * vc.p1));
            if (opt.dbg && lo > vc.b1) opt.dbg.push({ j, s, kind: "Internal", why: pdBad ? "pd" : poiBad ? "poi" : "ok" });
            if (lo > vc.b1 && !pdBad && !poiBad) {
              if (cur && cur.ph !== "dead") { cur.ph = "dead"; cur.why = "có FB mới"; cur.endI = j; closeOrders(cur, j, "FB mới"); }
              cur = { side: s, kind: "Biến thể (" + vc.kind + ")", vt: true, b: vc.b, lv: vc.p1, bot: lo, bot0: lo, botI: li, tdI: li, mark: j, from: vc.b, ph: "top", fibs: [], orders: [], live: true, b1: vc.b1, b1I: vc.b1I, p1I: vc.p1I };
              const bc = Math.min(C(li), O(li)); place(cur, j, "E1", (Lo(li) + bc) / 2);
              if (opt.poiAt) { const pz = opt.poiAt(c[j].time), rb = s * lo, rl = s * vc.p1; cur.poiOk = poiActive(Math.min(rb, rl), Math.max(rb, rl), s, pz); cur.poiTag = cur.poiOk ? null : "ngoài POI"; }
              out.push(cur); cand = null;
            }
            vc = null;
          }
        }
        // 23/12 V1: nhãn HIỆN MUỘN — setup còn sống, chờ nến tạo gần nhất ĐÃ ĐÓNG của khung neo cùng chiều (opt.form(t) = anchorFormAt)
        if (opt.form && cur && cur.ph !== "dead" && cur.act == null && opt.form(c[j].time, s, s * cur.bot0) === s && (!opt.poiAct || opt.poiAct(c[j].time, s, Math.min(s * cur.bot0, s * cur.lv), Math.max(s * cur.bot0, s * cur.lv)))) cur.act = j;
        // 4) kích hoạt mới (sau khi xử lý cây này, để cây phá không tự là nến tạo đáy của chính nó)
        let evs = (evAt.get(j) || []).filter((e) => e.dir === -s);
        if (!evs.length && opt.tempBrk) evs = opt.tempBrk.filter((e) => e.i === j && e.dir === -s); // 24/12: phá đáy/đỉnh TẠM đã hồi ≥ 50%
        // 24/12 18:24: FB cùng chiều còn sống, chưa hồi tới OTE, đáy gốc chưa bị vượt → phá đáy TẠM không mở FB mới (opt.keepBase = false để tắt)
        if (opt.keepBase !== false && evs.length && evs[evs.length - 1].tmp && cur && cur.ph !== "dead" && Lo(j) > cur.bot0 && !(cur.ph === "fib" && cur.fibs[cur.fibs.length - 1].touch)) evs = [];
        const swAll = L && L.sw[j] ? (s === 1 ? L.sw[j].bull : L.sw[j].bear) : null;
        // 17/12 12:50: mọi loại quét ($, EQ, TL). 13:47: TL phải nối 2 đáy (đỉnh) có nến tạo đỉnh (đáy) xen giữa (giá thật)
        let sw = swAll;
        if (sw && sw.some((t) => /trendline/.test(t))) {
          const tl = s === 1 ? L.sw[j].bullTl : L.sw[j].bearTl;
          let ok = false;
          if (tl) for (let k = tl.a.i + 1; k <= tl.b.i; k++) { const tfR = c[k].close < c[k - 1].low && c[k].close < c[k].open, bfR = c[k].close > c[k - 1].high && c[k].close > c[k].open; if (s === 1 ? tfR : bfR) { ok = true; break; } }
          if (!ok) { sw = sw.filter((t) => !/trendline/.test(t)); if (!sw.length) sw = null; }
        }
        // 23/12 (đối chiếu chart): quét $ đỉnh/đáy MINOR (✕$ của mainStruct) cũng kích hoạt — luật 17/12 12:50, Pine đã có, JS trước đây thiếu
        if (mnSw.has(j + "|" + s) && !(sw && sw.some((t) => /gần nhất/.test(t)))) sw = [...(sw || []), "minor"];
        if (evs.length) cand = { tmp: !!evs[evs.length - 1].tmp, kind: evs[evs.length - 1].kind, b: j, lv: s * evs[evs.length - 1].p, ph: "wait" };
        else if (sw && !(cand && !cand.tmp && !/^Sweep/.test(cand.kind))) cand = { kind: "Sweep " + sw.map((t) => (/bằng nhau/.test(t) ? (s === 1 ? "EQL" : "EQH") : /trendline/.test(t) ? "TL" : "$")).join("+"), b: j, lv: C(j), ph: "wait" };
        if ((evs.length || sw) && !opt.noInternal) vc = { kind: evs.length ? evs[evs.length - 1].kind : "Sweep", b: j, b1: Lo(j), b1I: j, p1: null, seenBf: false };
        // 5) danh sách đỉnh (hệ lật) khung đang xem cho TP2 (mốc đã bị phá bởi cây j bị bỏ ở đầu vòng lặp, xem ghi chú 18/12 phía trên)
        // 17/12 19:58 (đặc tả gốc): TP2 = đỉnh/đáy M15 — opt.tp2Tops [{p,t,side}] khi chart không phải M15 (chart ≥ H4: khung chart)
        if (t2l) { while (t2k < t2l.length && t2l[t2k].t <= c[j].time) { const x = t2l[t2k++]; if (x.side === s) tops.push({ p: s * x.p, i: -1 }); } }
        else if (s === 1) { if (m.nTop) tops.push({ p: m.oTop, i: m.oTopI }); if (m.fm === -1 && m.tTop != null) tops.push({ p: m.tTop, i: m.tTopI }); }
        else { if (m.nBot) tops.push({ p: -m.oBot, i: m.oBotI }); if (m.fm === 1 && m.tBot != null) tops.push({ p: -m.tBot, i: m.tBotI }); }
        while (tops.length > 20) tops.shift();
      });
      // trả giá thật
      fin.push(() => { for (const S of out) if (S.side === s && !S.real) {
        S.real = true; S.dir = s === 1 ? "BUY" : "SELL"; S.lvR = R(S.lv); S.botR = R(S.bot);
        S.fibs = S.fibs.map((F) => ({ ...F, bot: R(F.bot), top: R(F.top) })); S.nx = null;
        S.orders = S.orders.map((o) => ({ ...o, e: R(o.e), sl: R(o.sl), tp1: R(o.tp1), tp2: R(o.tp2), tp3: R(o.tp3), r: o.r }));
      } });
    }
    for (let j = 1; j < c.length; j++) {
      steps.forEach((f) => f(j));
      for (const s of [1, -1]) { // FB chiều s vừa HIỆN NHÃN ở cây j → FB ngược chiều đã hiện trước đó hết ưu tiên, huỷ lệnh chờ (lệnh đã khớp vẫn theo tiếp)
        const N = cu[s].get(), K = cu[-s].get(), aN = N && (opt.form ? N.act : N.mark), aK = K && (opt.form ? K.act : K.mark);
        if (N && aN === j && K && K.ph !== "dead" && aK != null && aK < j) cu[-s].kill(j);
      }
    }
    fin.forEach((f) => f());
    out.sort((a, b) => a.mark - b.mark);
    return out;
  }

  // ───── 18/12 (người dùng, CHƯA kiểm chứng): BREAK — chiến lược thuận chiều, tách khỏi FB ─────
  // Ngược FB (FB = KHÔNG có nến xác nhận = đảo chiều): Break = CÓ nến xác nhận (A.2) trong 3 cây sau cú phá Major/Minor
  // (nến tạo cùng loại tiếp theo: Buy cần nến tạo đỉnh "giảm" KHÔNG xuất hiện mà là nến tạo đỉnh "tăng" — viết đối xứng bằng hệ lật s
  // giống fbSetups, nhưng dir của sự kiện = CÙNG chiều s (không phải ngược như FB), và điều kiện xác nhận là bf(j) thay vì tf(j)).
  // Sau xác nhận: track ĐỈNH cao nhất (từ cây phá tới cây tạo đỉnh) trước, rồi chờ nến tạo đáy (pullback) để lấy ĐÁY — ngược thứ tự FB.
  // Ví dụ chốt 18/12 (BUY): phá Major lên 100 (xác nhận) → giá chạy tiếp lên 105 (đỉnh, nến tạo đỉnh) → pullback nến tạo đáy tại 102 (đáy).
  // Fibo: 1 = đáy (102), 0 = đỉnh (105). E1 = 50% râu nến tạo đáy (102). E2–E4 tại 0.618/0.705/0.79 (như FB, có luật 3 nến).
  // SL = đáy − slFb (giống FB, "SL dưới 102"). TP1 = 3R; TP2/TP3 giống FB (đỉnh khung đang xem / khung lớn gần nhất). Vào lệnh THUẬN chiều đã break.
  // Vô hiệu trước khi đóng Fibo: đóng cửa dưới mức phá ban đầu (breakout thất bại) → bỏ ứng viên. Sau khi đóng Fibo: đóng dưới đáy (Fibo 1)
  // → vô hiệu + ẩn (như FB); đóng vượt đỉnh (Fibo 0) → coi như đã chạy xong, giữ nhãn vĩnh viễn (như FB).
  // Đã kiểm thử bằng Node (18/12): ví dụ số cụ thể cho ra đúng top=105/bot=102/SL=100 (buffer 2); 0 vi phạm hướng SL/TP1 trên dữ liệu ngẫu nhiên xu hướng.
  function breakSetups(c, ms, MSE, opt = {}) {
    const buf = opt.slFb ?? 2, htf = opt.htfTops || null;
    const evAt = new Map();
    for (const e of MSE) if (["Major", "Minor"].includes(e.kind)) { if (!evAt.has(e.i)) evAt.set(e.i, []); evAt.get(e.i).push(e); }
    const out = [];
    for (const s of [1, -1]) {
      const O = (i) => (s === 1 ? c[i].open : -c[i].open), H = (i) => (s === 1 ? c[i].high : -c[i].low), Lo = (i) => (s === 1 ? c[i].low : -c[i].high), C = (i) => (s === 1 ? c[i].close : -c[i].close);
      const bf = (i) => C(i) > H(i - 1) && C(i) > O(i), tf = (i) => C(i) < Lo(i - 1) && C(i) < O(i);
      const R = (x) => (x == null ? null : s * x);
      const tops = []; // đỉnh (hệ lật) khung đang xem còn hiệu lực, cho TP2 — giống fbSetups
      let cand = null, cur = null;
      const closeOrders = (S, j, why) => { for (const o of S.orders) if (o.st === "wait" || o.st === "pend") { o.st = "cancel"; o.end = j; o.why = why; } };
      const place = (S, j, tag, e) => {
        const sl = S.bot - buf, r = e - sl; if (!(r > 0)) return;
        let tp2 = null; for (const t of tops) if (t.p > e && (tp2 == null || t.p < tp2)) tp2 = t.p;
        let tp3 = null; if (htf) for (const t of htf) if (t.side === s && t.t <= c[j].time && s * t.p > e && (tp3 == null || s * t.p < tp3)) tp3 = s * t.p;
        S.orders.push({ tag, i: j, e, sl, r, tp1: e + 3 * r, tp2, tp3, st: "pend", from: tag === "E1" ? j + 1 : Math.max(j + 1, S.mark + 3), mx: -Infinity, hit2: false, hit3: false });
      };
      for (let j = 1; j < c.length; j++) {
        // 18/12: gỡ mốc TP2 đã bị chính cây j đóng cửa phá TRƯỚC khi đặt lệnh (cùng sửa như lỗi TP2 của FB)
        for (let k = tops.length - 1; k >= 0; k--) if (C(j) > tops[k].p) tops.splice(k, 1);
        const m = ms[j] || {};
        // 1) cập nhật lệnh của setup hiện tại + mọi setup cũ còn lệnh mở
        for (const S of out) if (S.side === s && S.live) {
          for (const o of S.orders) {
            if (j < o.from) continue;
            if (o.st === "pend" && Lo(j) <= o.e) { o.st = "open"; o.fill = j; }
            if (o.st === "open") {
              if (Lo(j) <= o.sl) { o.st = "sl"; o.end = j; }
              else if (j > o.fill && H(j) >= o.tp1) { o.st = "tp"; o.end = j; }
              else if (j === o.fill && C(j) >= o.tp1) { o.st = "tp"; o.end = j; }
              o.mx = Math.max(o.mx, H(j));
            }
            if (o.fill != null && (o.st === "open" || o.st === "tp") && o.sl2 == null) {
              if (o.tp2 != null && H(j) >= o.tp2 && !(Lo(j) <= o.sl)) o.hit2 = true;
              if (o.tp3 != null && H(j) >= o.tp3 && !(Lo(j) <= o.sl)) o.hit3 = true;
            }
            if (o.fill != null && Lo(j) <= o.sl) o.sl2 = j;
          }
          if (!S.orders.some((o) => o.st === "pend" || o.st === "open" || (o.fill != null && o.sl2 == null && o.st === "tp")) && S.ph === "dead") S.live = false;
        }
        // 0) setup đã đánh dấu bị đóng cửa phá lại dưới đáy (Fibo 1) → vô hiệu + ẩn; đóng vượt Fibo 0 → giữ nhãn vĩnh viễn (như FB)
        for (const S of out) if (S.side === s && S.hideI == null && !S.fixed && j > S.mark) {
          const F = S.fibs.length ? S.fibs[S.fibs.length - 1] : null;
          if (F && C(j) > F.top) S.fixed = j; else if (C(j) < S.bot0) S.hideI = j;
        }
        // 2) ứng viên đang chờ (chưa đánh dấu): confirm → chờ nến tạo đỉnh (đỉnh Fibo) → chờ nến tạo đáy (đáy Fibo, đánh dấu)
        if (cand && (cand.ph === "top" || cand.ph === "bot")) {
          const K = cand;
          if (C(j) < K.lv0) cand = null; // đóng cửa dưới mức phá ban đầu → breakout thất bại, bỏ ứng viên
          else if (K.ph === "top") {
            if (tf(j)) { // nến tạo đỉnh đầu tiên sau xác nhận → chốt đỉnh Fibo (cao nhất từ cây phá tới đây), chờ đáy
              let hi = -Infinity, hiI = j; for (let k = K.b; k <= j; k++) if (H(k) > hi) { hi = H(k); hiI = k; }
              K.top = hi; K.topI = hiI; K.ph = "bot";
            }
          } else if (K.ph === "bot") {
            if (bf(j)) { // nến tạo đáy (pullback) → chốt đáy Fibo, ĐÁNH DẤU Break
              let lo = Infinity, li = j; for (let k = K.topI; k <= j; k++) if (Lo(k) < lo) { lo = Lo(k); li = k; }
              if (cur && cur.ph !== "dead") { cur.ph = "dead"; cur.why = "có Break mới"; cur.endI = j; closeOrders(cur, j, "Break mới"); }
              cur = { side: s, kind: K.kind, b: K.b, lv0: K.lv0, top: K.top, topI: K.topI, bot: lo, botI: li, bot0: lo, mark: j, fibs: [{ bot: lo, botI: li, top: K.top, topI: K.topI, sw: false, touch: false }], orders: [], live: true, ph: "fib" };
              const bc = Math.min(C(li), O(li)); place(cur, j, "E1", (Lo(li) + bc) / 2);
              out.push(cur); cand = null;
            }
          }
        }
        // 3) chờ nến xác nhận trong 3 cây sau cú phá (ứng viên vừa kích hoạt ở bước 4 của cây trước)
        if (cand && cand.ph === "confirm") {
          const K = cand;
          if (bf(j) && j - K.b <= 3) K.ph = "top"; // xác nhận trong 3 cây → chờ nến tạo đỉnh
          else if (j - K.b > 3) cand = null; // quá 3 cây không xác nhận → không phải Break
        }
        // 3b) lệnh Fibo (E2–E4) khi setup đang ở pha "fib"
        if (cur && cur.ph === "fib") {
          const S = cur, F = S.fibs[S.fibs.length - 1], lv = (r) => F.top - r * (F.top - F.bot);
          if (Lo(j) <= lv(0.618)) { F.touch = true; }
          if (!F.sw && Lo(j) < lv(0.618) && C(j) > lv(0.618)) { F.sw = true; F.swI = j; for (const [tag, r] of [["E2", 0.618], ["E3", 0.705], ["E4", 0.79]]) place(S, j, tag, lv(r)); }
        }
        // 4) kích hoạt ứng viên mới (cú phá Major/Minor CÙNG chiều s — ngược evAt filter của FB; GHI ĐÈ ứng viên cũ chưa đánh dấu,
        // KHÔNG huỷ setup cur đã đánh dấu ở đây — việc đó chỉ xảy ra đúng lúc có setup MỚI được đánh dấu, xem bước 2)
        const evs = (evAt.get(j) || []).filter((e) => e.dir === s);
        if (evs.length) cand = { kind: evs[evs.length - 1].kind, b: j, lv0: s * evs[evs.length - 1].p, ph: "confirm" };
        // 5) đỉnh (hệ lật) khung đang xem cho TP2 — giống fbSetups
        if (s === 1) { if (m.nTop) tops.push({ p: m.oTop, i: m.oTopI }); if (m.fm === -1 && m.tTop != null) tops.push({ p: m.tTop, i: m.tTopI }); }
        else { if (m.nBot) tops.push({ p: -m.oBot, i: m.oBotI }); if (m.fm === 1 && m.tBot != null) tops.push({ p: -m.tBot, i: m.tBotI }); }
        while (tops.length > 20) tops.shift();
      }
      for (const S of out) if (S.side === s && !S.real) {
        S.real = true; S.dir = s === 1 ? "BUY" : "SELL"; S.lvR = R(S.lv0); S.topR = R(S.top); S.botR = R(S.bot);
        S.fibs = S.fibs.map((F) => ({ ...F, bot: R(F.bot), top: R(F.top) }));
        S.orders = S.orders.map((o) => ({ ...o, e: R(o.e), sl: R(o.sl), tp1: R(o.tp1), tp2: R(o.tp2), tp3: R(o.tp3), r: o.r }));
      }
    }
    out.sort((a, b) => a.mark - b.mark);
    return out;
  }

  // ───── 18/12 (người dùng, CHƯA kiểm chứng): FB BIẾN THỂ "Sweep vào sớm theo khung nhỏ" — tách khỏi fbSetups ─────
  // Mục B của bàn giao 16/12 + chốt lại 18/12: thay vì chờ chính khung đang xem (M5/M15/H4) tự tạo đáy/tạo đỉnh (chậm),
  // dùng dữ liệu khung NHỎ HƠN (ltf — M5 dùng M1, M15 dùng M5, H4 dùng H1, do nơi gọi hàm truyền vào theo đúng khung chart)
  // để bắt nến tạo đáy/tạo đỉnh SỚM HƠN, ngay khi cây quét thanh khoản (Sweep, mọi loại $/EQ/TL) của khung đang xem vừa ĐÓNG xong.
  // Y hệt cơ chế biến thể Internal trong fbSetups (bước 3b): b1 = đáy đang chạy (hạ dần theo mỗi cây ltf mới thấp hơn — trả lời câu 2d:
  // đáy M1 thấp hơn thì CẬP NHẬT b1 xuống mốc mới, không kéo lại Fibo vì CHƯA có Fibo lúc đó), rồi nến tạo đáy (bf) → nến tạo đỉnh (tf)
  // chốt p1 (đỉnh), rồi ĐÓNG CỬA vượt p1 mới đánh dấu — đáy nhịp 2 = Fibo 1, p1 = Fibo 0. KHÔNG áp luật 3 nến, KHÔNG cần râu thủng 0.618
  // đóng lại trên mới khớp — E2–E4 đặt ngay khi có Fibo (giống Internal). SL/TP dùng chung công thức FB (buf=slFb, TP2/TP3/3R).
  // Câu 2c (M1 chưa về OTE thì có kéo Fibo M5 không) CHƯA xác nhận — hàm này KHÔNG có cơ chế fallback sang Fibo khung đang xem,
  // Fibo ltf cứ chạy tới khi bị vô hiệu (đóng dưới đáy) hoặc chạy xong (đóng vượt đỉnh), giống mọi Fibo khác trong hệ.
  function sweepEarly(c, ltf, L, opt = {}) {
    const buf = opt.slFb ?? 2, htf = opt.htfTops || null;
    const mainIdxOf = (t) => { let lo = 0, hi = c.length - 1, ans = 0; while (lo <= hi) { const mid = (lo + hi) >> 1; if (c[mid].time <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1; } return ans; };
    const out = [];
    for (const s of [1, -1]) {
      const O = (i) => (s === 1 ? ltf[i].open : -ltf[i].open), H = (i) => (s === 1 ? ltf[i].high : -ltf[i].low), Lo = (i) => (s === 1 ? ltf[i].low : -ltf[i].high), C = (i) => (s === 1 ? ltf[i].close : -ltf[i].close);
      const bf = (i) => C(i) > H(i - 1) && C(i) > O(i), tf = (i) => C(i) < Lo(i - 1) && C(i) < O(i);
      // 18/12 (câu 2c, người dùng CHỐT): nến tạo đỉnh/tạo đáy của KHUNG ĐANG XEM (c[]) — dùng làm fallback khi Fibo ltf chạy hết mà chưa khớp lệnh nào
      const Om = (i) => (s === 1 ? c[i].open : -c[i].open), Hm = (i) => (s === 1 ? c[i].high : -c[i].low), Lom = (i) => (s === 1 ? c[i].low : -c[i].high), Cm = (i) => (s === 1 ? c[i].close : -c[i].close);
      const bfm = (i) => Cm(i) > Hm(i - 1) && Cm(i) > Om(i), tfm = (i) => Cm(i) < Lom(i - 1) && Cm(i) < Om(i);
      const R = (x) => (x == null ? null : s * x);
      const tops = [];
      const t2l = opt.tp2Tops ? [...opt.tp2Tops].sort((x, y) => x.t - y.t) : null; let t2k = 0;
      let cur = null, vc = null, vcM = null, mj = 0, lastSwMj = -1;
      const closeOrders = (S, j, why) => { for (const o of S.orders) if (o.st === "wait" || o.st === "pend") { o.st = "cancel"; o.end = j; o.why = why; } };
      const place = (S, j, tag, e) => {
        const sl = S.bot - buf, r = e - sl; if (!(r > 0)) return;
        let tp2 = null; for (const t of tops) if (t.p > e && (tp2 == null || t.p < tp2)) tp2 = t.p;
        let tp3 = null; if (htf) for (const t of htf) if (t.side === s && t.t <= ltf[j].time && s * t.p > e && (tp3 == null || s * t.p < tp3)) tp3 = s * t.p;
        S.orders.push({ tag, i: j, e, sl, r, tp1: e + 3 * r, tp2, tp3, st: "pend", from: j + 1, mx: -Infinity, hit2: false, hit3: false });
      };
      for (let j = 1; j < ltf.length; j++) {
        for (let k = tops.length - 1; k >= 0; k--) if (C(j) > tops[k].p) tops.splice(k, 1);
        while (mj < c.length - 1 && c[mj + 1].time <= ltf[j].time) mj++;
        const closedMj = mj - 1; // cây khung đang xem gần nhất ĐÃ ĐÓNG (nhân quả, dùng chung cho bước 4 và 2b)
        // 1) cập nhật lệnh (giống fbSetups, trên dữ liệu ltf)
        for (const S of out) if (S.side === s && S.live) {
          for (const o of S.orders) {
            if (j < o.from) continue;
            if (o.st === "pend" && Lo(j) <= o.e) { o.st = "open"; o.fill = j; }
            if (o.st === "open") {
              if (Lo(j) <= o.sl) { o.st = "sl"; o.end = j; }
              else if (j > o.fill && H(j) >= o.tp1) { o.st = "tp"; o.end = j; }
              else if (j === o.fill && C(j) >= o.tp1) { o.st = "tp"; o.end = j; }
              o.mx = Math.max(o.mx, H(j));
            }
            if (o.fill != null && (o.st === "open" || o.st === "tp") && o.sl2 == null) {
              if (o.tp2 != null && H(j) >= o.tp2 && !(Lo(j) <= o.sl)) o.hit2 = true;
              if (o.tp3 != null && H(j) >= o.tp3 && !(Lo(j) <= o.sl)) o.hit3 = true;
            }
            if (o.fill != null && Lo(j) <= o.sl) o.sl2 = j;
          }
          if (!S.orders.some((o) => o.st === "pend" || o.st === "open" || (o.fill != null && o.sl2 == null && o.st === "tp")) && S.ph === "dead") S.live = false;
        }
        // 0) đã đánh dấu bị đóng cửa phá lại dưới đáy → vô hiệu + ẩn; đóng vượt Fibo 0 → giữ nhãn vĩnh viễn
        for (const S of out) if (S.side === s && S.hideI == null && !S.fixed && j > S.mark) {
          const F = S.fibs.length ? S.fibs[S.fibs.length - 1] : null;
          if (F && C(j) > F.top) {
            S.fixed = j;
            // 18/12 (câu 2c): chạy xong mà CHƯA khớp lệnh nào (không chạm OTE) → mở fallback tính lại Fibo theo khung đang xem
            if (!S.mainFallback && !S.orders.some((o) => o.fill != null) && vcM == null && closedMj >= 1) {
              vcM = { b1: Lom(closedMj), b1I: closedMj, p1: null, seenBf: false, lastK: closedMj };
            }
          } else if (C(j) < S.bot0) S.hideI = j;
        }
        // 2) setup đang theo dõi
        if (cur && cur.ph !== "dead") {
          const S = cur;
          if (C(j) < S.bot) { S.ph = "dead"; S.why = "đóng dưới đáy"; S.endI = j; closeOrders(S, j, "vô hiệu"); }
          else if (S.ph === "fib") {
            const F = S.fibs[S.fibs.length - 1];
            if (!F.sw) { const lv = (r) => F.top - r * (F.top - F.bot); F.sw = true; F.swI = j; for (const [tag, r] of [["E2", 0.618], ["E3", 0.705], ["E4", 0.79]]) place(S, j, tag, lv(r)); }
          }
        }
        // 2b) 18/12 (câu 2c): bước fallback — tìm nến tạo đáy/tạo đỉnh của KHUNG ĐANG XEM (b1 hạ dần → bfm → tfm chốt p1 → đóng vượt p1 → đánh dấu),
        // y hệt cơ chế bước 3 nhưng chạy trên c[] (khung chính) thay vì ltf[], chỉ bước tới khi có cây khung chính MỚI đóng xong (nhân quả).
        while (vcM && vcM.lastK < closedMj) {
          const k = vcM.lastK + 1;
          if (Lom(k) < vcM.b1) { vcM.b1 = Lom(k); vcM.b1I = k; vcM.p1 = null; vcM.seenBf = false; }
          else if (vcM.p1 == null) {
            if (bfm(k)) vcM.seenBf = true;
            else if (vcM.seenBf && tfm(k)) { let hi = -Infinity, hiI = k; for (let q = vcM.b1I; q <= k; q++) if (Hm(q) > hi) { hi = Hm(q); hiI = q; } vcM.p1 = hi; vcM.p1I = hiI; }
          } else if (Cm(k) > vcM.p1) {
            let lo = Infinity, li = k; for (let q = vcM.p1I; q <= k; q++) if (Lom(q) < lo) { lo = Lom(q); li = q; }
            if (lo > vcM.b1) {
              if (cur && cur.ph !== "dead") { cur.ph = "dead"; cur.why = "có fallback khung chính mới"; cur.endI = j; closeOrders(cur, j, "fallback khung chính"); }
              cur = { side: s, kind: "Sweep sớm (fallback khung chính)", mainFallback: true, b: vcM.b1I, bot: lo, bot0: lo, botI: li, mark: li, mi: j, ph: "fib", fibs: [{ bot: lo, botI: li, top: vcM.p1, topI: vcM.p1I, sw: false, touch: false }], orders: [], live: true };
              const bc = Math.min(Cm(li), Om(li)); place(cur, j, "E1", (Lom(li) + bc) / 2);
              out.push(cur);
            }
            vcM = null;
          }
          if (vcM) vcM.lastK = k;
        }
        // 3) ứng viên biến thể (quét sớm): b1 đáy đang chạy (hạ dần) → bf rồi tf chốt đỉnh p1 → đóng vượt p1 → đánh dấu
        if (vc && j > vc.b) {
          if (Lo(j) < vc.b1) { vc.b1 = Lo(j); vc.b1I = j; vc.p1 = null; vc.seenBf = false; }
          else if (vc.p1 == null) { if (bf(j)) vc.seenBf = true; else if (vc.seenBf && tf(j)) { let hi = -Infinity, hiI = j; for (let k = vc.b1I; k <= j; k++) if (H(k) > hi) { hi = H(k); hiI = k; } vc.p1 = hi; vc.p1I = hiI; } }
          else if (C(j) > vc.p1) {
            let lo = Infinity, li = j; for (let k = vc.p1I; k <= j; k++) if (Lo(k) < lo) { lo = Lo(k); li = k; }
            const pdBad = opt.pdAt && (() => { const r = opt.pdAt(ltf[li].time); if (!r || !(r.top > r.bot)) return false; const pos = (s * C(li) - r.bot) / (r.top - r.bot); return s === 1 ? pos >= 0.5 : pos < 0.5; })();
            if (lo > vc.b1 && !pdBad) {
              if (cur && cur.ph !== "dead") { cur.ph = "dead"; cur.why = "có Sweep sớm mới"; cur.endI = j; closeOrders(cur, j, "Sweep sớm mới"); }
              cur = { side: s, kind: "Sweep sớm (" + vc.kind + ")", vt: true, b: vc.b, bot: lo, bot0: lo, botI: li, mark: mainIdxOf(ltf[j].time), mi: j, ph: "fib", fibs: [{ bot: lo, botI: li, top: vc.p1, topI: vc.p1I, sw: false, touch: false }], orders: [], live: true };
              const bc = Math.min(C(li), O(li)); place(cur, j, "E1", (Lo(li) + bc) / 2);
              out.push(cur); vc = null;
            } else if (pdBad) vc = null;
          }
        }
        // 4) kích hoạt ứng viên mới: đúng lúc cây khung đang xem có Sweep VỪA ĐÓNG xong (mj-1 đã chốt, nhân quả: chỉ biết L.sw khi cây đã đóng)
        if (closedMj > lastSwMj) {
          for (let k = lastSwMj + 1; k <= closedMj; k++) {
            const swAll = L && L.sw[k] ? (s === 1 ? L.sw[k].bull : L.sw[k].bear) : null;
            if (swAll) vc = { kind: swAll.map((t) => (/bằng nhau/.test(t) ? (s === 1 ? "EQL" : "EQH") : /trendline/.test(t) ? "TL" : "$")).join("+"), b: j, b1: Lo(j), b1I: j, p1: null, seenBf: false };
          }
          lastSwMj = closedMj;
        }
        // 5) đỉnh/đáy KHUNG ĐANG XEM (không phải ltf) cho TP2 — bắt buộc truyền opt.tp2Tops: [{p,t,side}] đã lọc mốc còn hiệu lực
        // (cùng định dạng t2l của fbSetups; hàm này không tự tính cấu trúc của khung đang xem nên không có fallback như fbSetups)
        if (t2l) while (t2k < t2l.length && t2l[t2k].t <= ltf[j].time) { const x = t2l[t2k++]; if (x.side === s) tops.push({ p: s * x.p, i: -1 }); }
        while (tops.length > 20) tops.shift();
      }
      for (const S of out) if (S.side === s && !S.real) {
        S.real = true; S.dir = s === 1 ? "BUY" : "SELL"; S.botR = R(S.bot);
        S.fibs = S.fibs.map((F) => ({ ...F, bot: R(F.bot), top: R(F.top) }));
        S.orders = S.orders.map((o) => ({ ...o, e: R(o.e), sl: R(o.sl), tp1: R(o.tp1), tp2: R(o.tp2), tp3: R(o.tp3), r: o.r }));
      }
    }
    out.sort((a, b) => a.mark - b.mark);
    return out;
  }

  // ───── 16/12 (người dùng, CHƯA kiểm chứng): Risk Entry sau quét thanh khoản, khung M15 hoặc H4 ─────
  // Cây quét (râu vượt mức, đóng cửa quay lại) của bất kỳ loại nào trong 4 loại, THUẬN chiều cấu trúc chính (dir của mainStruct):
  // quét đỉnh khi đang giảm → SELL Limit, quét đáy khi đang tăng → BUY Limit, ở 50% râu cây quét. SL râu ± slBuf, TP1 = thanh khoản
  // đối diện gần nhất (< 1R bỏ, > 3R kẹp 3R) — như KB1. Hết hạn sau 6 nến H4 (24 giờ) nếu chưa khớp; TP chạm trước khi khớp → huỷ.
  function reEntry(c, L, dir, opt = {}) {
    const out = [], tf = opt.tfSec;
    if (tf !== 900 && tf !== 14400) return out;
    const buf = opt.slBuf ?? 3, exp = Math.round((6 * 14400) / tf);
    for (let i = 1; i < c.length; i++) {
      const w = L.sw[i]; if (!w) continue;
      const k = c[i], d = dir[i];
      for (const side of ["SELL", "BUY"]) {
        if (side === "SELL" ? !(w.bear && d === -1) : !(w.bull && d === 1)) continue;
        const sg = side === "SELL" ? 1 : -1;
        const entry = side === "SELL" ? k.high - (k.high - Math.max(k.open, k.close)) / 2 : k.low + (Math.min(k.open, k.close) - k.low) / 2;
        const sl = side === "SELL" ? k.high + buf : k.low - buf, risk = (sl - entry) * sg, cand = side === "SELL" ? w.tpBear : w.tpBull;
        if (!(risk > 0)) continue;
        const o = { i, side, entry, sl, risk, txt: (side === "SELL" ? w.bear : w.bull).join(" + ") };
        const rr = cand != null && (entry - cand) * sg > 0 ? ((entry - cand) * sg) / risk : null;
        if (rr == null || rr < 1) { o.status = "skip"; o.rr = rr; out.push(o); continue; }
        o.rr = Math.min(3, rr); o.tp1 = rr > 3 ? entry - 3 * risk * sg : cand; o.status = "pending";
        for (let j = i + 1; j < c.length; j++) {
          const b = c[j], hiS = side === "SELL" ? b.high : -b.low, loS = side === "SELL" ? b.low : -b.high;
          const E = sg * entry, S = sg * o.sl, T = sg * o.tp1;
          if (o.status === "pending") {
            if (j - i > exp) { o.status = "expired"; o.end = j; break; }
            if (loS <= T && hiS < E) { o.status = "cancel"; o.end = j; break; } // TP trước khi khớp
            if (hiS >= E) { o.status = "open"; o.fill = j; if (hiS >= S) { o.status = "sl"; o.end = j; break; } continue; }
          } else {
            if (hiS >= S) { o.status = "sl"; o.end = j; break; }
            if (loS <= T) { o.status = "tp"; o.end = j; break; }
          }
        }
        out.push(o);
      }
    }
    return out;
  }

  // ───── v3 (đăng ký 06/11/2026): mức cũ và KB1 đặt ngay khi nến quét đóng. Không tham gia lệnh v1 ─────
  // Mức cũ: đỉnh tạm đứng ngay trước BOS/CHoCH giảm (bản thân là đỉnh gần nhất lúc phá), giữ tới khi bị đóng cửa vượt hoặc bị quét một lần. Đáy đối xứng.
  function oldLevels(c, ms) {
    const n = c.length, sw = new Array(n).fill(null), T = [], B = [];
    for (let i = 1; i < n; i++) {
      const k = c[i], m = ms[i], p = ms[i - 1], bear = [], bull = [];
      for (let j = T.length - 1; j >= 0; j--) {
        const x = T[j];
        if (k.close > x.p) T.splice(j, 1);
        else if (k.high > x.p) { bear.push(x); T.splice(j, 1); }
      }
      for (let j = B.length - 1; j >= 0; j--) {
        const x = B[j];
        if (k.close < x.p) B.splice(j, 1);
        else if (k.low < x.p) { bull.push(x); B.splice(j, 1); }
      }
      if (bear.length || bull.length) sw[i] = { bear: bear.length ? bear : null, bull: bull.length ? bull : null };
      if (m.ev < 0 && p.tTop != null && k.close <= p.tTop) T.push({ p: p.tTop, i: p.tTopI });
      if (m.ev > 0 && p.tBot != null && k.close >= p.tBot) B.push({ p: p.tBot, i: p.tBotI });
    }
    return { sw, tops: T, bots: B };
  }

  // Lệnh KB1 v3 trên H4. opt.slPct: đệm SL theo tỷ lệ giá, không có thì dùng opt.slBuf (USD)
  function kb1v3(c, ms, O, opt = {}) {
    const out = [], buf = (k) => (opt.slPct != null ? opt.slPct * k.close : opt.slBuf ?? 3);
    const plan = (j, side, entry, sl, cand, lv) => {
      const dir = side === "BUY" ? 1 : -1, risk = (entry - sl) * dir;
      if (!(risk > 0)) return;
      const has = cand != null && (cand - entry) * dir > 0;
      let tp1 = has ? cand : entry + 3 * risk * dir;
      const rr = ((tp1 - entry) * dir) / risk;
      if (rr < 1) { out.push({ j, side, entry, sl, tp1, rr, level: lv, status: "skip" }); return; }
      if (rr > 3) tp1 = entry + 3 * risk * dir;
      out.push({ j, side, entry, sl, tp1, rr: Math.min(3, rr), level: lv, status: "pending" });
    };
    for (let j = 1; j < c.length; j++) {
      const s = O.sw[j], st = ms[j], k = c[j];
      if (!s) continue;
      if (s.bear && st.trend === 1) plan(j, "SELL", k.high - (k.high - Math.max(k.open, k.close)) / 2, k.high + buf(k), st.oTop, Math.max(...s.bear.map((x) => x.p)));
      if (s.bull && st.trend === -1) plan(j, "BUY", k.low + (Math.min(k.open, k.close) - k.low) / 2, k.low - buf(k), st.oBot, Math.min(...s.bull.map((x) => x.p)));
    }
    return out;
  }

  // Khớp lệnh v3 trên nến nhỏ: nến khớp chỉ xét SL; TP trước khi khớp = không khớp; hết hạn sau expiryH4 nến H4
  function kb1v3Fill(orders, h4c, sec, rows, expiryH4 = 6) {
    let p = 0;
    for (const o of orders) {
      if (o.status !== "pending") continue;
      const t0 = h4c[o.j].time + sec, tEnd = (h4c[Math.min(o.j + expiryH4, h4c.length - 1)]?.time ?? t0) + sec;
      while (p < rows.length && rows[p].time < t0) p++;
      const dir = o.side === "BUY" ? 1 : -1;
      for (let i = p; i < rows.length; i++) {
        const k = rows[i], hitE = dir > 0 ? k.low <= o.entry : k.high >= o.entry;
        const hitSL = dir > 0 ? k.low <= o.sl : k.high >= o.sl, hitTP = dir > 0 ? k.high >= o.tp1 : k.low <= o.tp1;
        if (o.status === "pending") {
          if (hitE) { o.status = "open"; o.fillT = k.time; if (hitSL) { o.status = "sl"; o.closeT = k.time; break; } }
          else if (hitTP) { o.status = "missed"; break; }
          else if (k.time >= tEnd) { o.status = "expired"; break; }
        } else if (hitSL) { o.status = "sl"; o.closeT = k.time; break; }
        else if (hitTP) { o.status = "tp"; o.closeT = k.time; break; }
      }
    }
    return orders;
  }

  const mirror = (c) => c.map((k) => ({ time: k.time, open: -k.open, high: -k.low, low: -k.high, close: -k.close, vol: k.vol, delta: -(k.delta || 0) }));
  // vị trí nến H4 đã đóng gần nhất tại thời điểm t (-1 nếu chưa có)
  function closedIdx(h4c, sec, t) {
    let lo = 0, hi = h4c.length - 1, j = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (h4c[m].time <= t) { j = m; lo = m + 1; } else hi = m - 1; }
    return j >= 0 && t < h4c[j].time + sec ? j - 1 : j;
  }

  // ───── các kịch bản khi H4 đang GIẢM (khi H4 tăng thì chạy trên dữ liệu lật ngược) ─────
  // CL1 = BUY hồi (KB1 risk, KB2 confirm, KB3 risk dự phòng); CL2 = SELL thuận ở vùng Premium (KB1, KB2, KB3).
  function setupsDown(c, ms, L, h4c, h4s, H, sec, opt) {
    const n = c.length, orders = [], used = new Set();
    let chUpT = null, chDnT = null, lastK = -1, sup = null, res = null, kb2UpT = null, kb2DnT = null;
    const gapsZ = [];
    const wickMidLow = (k) => k.low + (Math.min(k.open, k.close) - k.low) / 2;   // 50% râu dưới (nến quét đáy)
    const wickMidHigh = (k) => k.high - (k.high - Math.max(k.open, k.close)) / 2; // 50% râu trên (nến quét đỉnh)
    const tfSec = opt.tfSec || (n > 2 ? c[n - 1].time - c[n - 2].time : 900);
    const expiry = Math.round((opt.expiryH4 * sec) / tfSec);
    // Lập lệnh: TP1 = mốc cấu trúc gần nhất theo chiều lời (bỏ lệnh nếu < 1R, tối đa 3R; không có mốc thì 3R)
    const make = (o, cands, tp2, tp3) => {
      const key = `${o.cl}${o.side}${o.src}`; // một nến quét chỉ sinh một lệnh (KB1 và KB3 không trùng)
      if (used.has(key)) return;
      used.add(key);
      const dir = o.side === "BUY" ? 1 : -1, risk = (o.entry - o.sl) * dir;
      if (!(risk > 0)) return;
      const beyond = cands.filter((x) => x != null && isFinite(x) && (x - o.entry) * dir > 0).sort((a, b) => (a - b) * dir);
      let tp1 = beyond.length ? beyond[0] : o.entry + 3 * risk * dir, note = beyond.length ? "" : " (3R)";
      const rr = ((tp1 - o.entry) * dir) / risk;
      if (rr < 1) { orders.push({ ...o, status: "skip", why: `TP1 chỉ ${rr.toFixed(1)}R < 1R`, tp1, rr }); return; }
      if (rr > 3) { tp1 = o.entry + 3 * risk * dir; note = " (3R)"; }
      const ok = (x) => (x != null && isFinite(x) && (x - tp1) * dir > 0 ? x : null);
      orders.push({ ...o, tp1, tp2: ok(tp2), tp3: ok(tp3), rr: Math.min(3, rr), tpNote: note, status: o.type === "market" ? "open" : "pending", fillI: o.type === "market" ? o.created : null });
    };
    // ATR(14) H4 (RMA, giống ta.atr của TradingView)
    const atr = new Array(h4c.length).fill(null);
    for (let x = 1, a = null; x < h4c.length; x++) {
      const tr = Math.max(h4c[x].high - h4c[x].low, Math.abs(h4c[x].high - h4c[x - 1].close), Math.abs(h4c[x].low - h4c[x - 1].close));
      a = x <= 14 ? (a == null ? tr : a + tr) : a; if (x === 14) a /= 14; else if (x > 14) a = (a * 13 + tr) / 14;
      atr[x] = x >= 14 ? a : null;
    }
    // KB3 (risk, xác suất thấp) chỉ hợp lệ khi TỪ nến tạo đáy/đỉnh H4 giá đã chạy rất mạnh (≥ kb3Atr × ATR H4)
    // -> còn thanh khoản để thị trường quay lại lấy. kb3Atr = 0 thì tắt bộ lọc.
    const kb3Ok = (fromI, j, lvl, up) => {
      const mult = opt.kb3Atr ?? 2, a = atr[j - 1];
      if (!(mult > 0)) return { ok: true, run: null };
      if (fromI == null || a == null) return { ok: false, run: null };
      let ext = up ? -Infinity : Infinity;
      for (let x = fromI; x <= j - 1; x++) ext = up ? Math.max(ext, h4c[x].high) : Math.min(ext, h4c[x].low);
      const run = up ? ext - lvl : lvl - ext;
      return { ok: run >= mult * a, run: run / a };
    };
    // Xử lý một nến H4 vừa đóng (j) tại nến chart i
    // 12/11: hướng nến tạo H4 gần nhất (+1 đáy, -1 đỉnh). KB2 chỉ dùng đáy/đỉnh tạm H4 khi nến tạo gần nhất cùng loại.
    const h4Lf = []; { let f = 0; for (let j = 0; j < h4s.length; j++) { const fm = h4s[j] && h4s[j].fm; if (fm === 1 || fm === -1) f = fm; h4Lf[j] = f; } }
    const onH4 = (j, i) => {
      const s = h4s[j], p = h4s[j - 1];
      if (!s || !p || s.trend !== -1) return;
      const hi = s.oTop, lo = s.extLo, r = hi - lo;
      if (!(r > 0)) return;
      const fib = (x) => lo + r * x, k = h4c[j];
      const base = { created: i, createdT: c[i].time, h4: j };
      // Mỗi nến H4 chỉ sinh TỐI ĐA 1 lệnh, ưu tiên: CL1-KB1 > CL1-KB3 > CL2-KB1 > CL2-KB3 (giống Pine)
      // CL1-KB1: H4 vừa đóng nến tạo đáy; nến quét thanh khoản H4 nằm trong 3 nến gần nhất
      if (s.fm === 1) {
        for (let q = j; q >= Math.max(1, j - 3); q--) if (H.sw[q] && H.sw[q].bull && h4c[q].low <= s.tBot + opt.tol) {
          const kq = h4c[q];
          make({ ...base, cl: 1, kb: 1, side: "BUY", type: "limit", src: q, entry: wickMidLow(kq), sl: kq.low - opt.slBuf, why: "quét " + H.sw[q].bull.join(" + ") }, [s.oBot], fib(opt.oteLo), hi);
          return;
        }
      }
      // CL1-KB3: giá quay lại quét đáy của nến H4 tạo đáy (đáy tạm), đóng cửa rút râu — mỗi nến tạo đáy chỉ 1 lần
      const g1 = p.tBot != null && k.low < p.tBot && k.close > p.tBot ? kb3Ok(p.tBotI, j, p.tBot, true) : null;
      if (g1 && g1.ok) {
        make({ ...base, cl: 1, kb: 3, side: "BUY", type: "limit", src: "t" + p.tBotI, entry: wickMidLow(k), sl: k.low - opt.slBuf, why: "quét đáy nến H4 tạo đáy " + p.tBot.toFixed(2) + (g1.run != null ? ` (đã chạy ${g1.run.toFixed(1)}×ATR)` : "") }, [s.oBot], fib(opt.oteLo), hi);
        return;
      }
      // CL2-KB1: H4 đóng nến tạo đỉnh tạm trở lại ở vùng Premium (>0.5) + có nến quét thanh khoản H4
      if (s.fm === -1 && s.tTop != null && s.tTop >= fib(0.5)) {
        for (let q = j; q >= Math.max(1, j - 3); q--) if (H.sw[q] && H.sw[q].bear && h4c[q].high >= s.tTop - opt.tol) {
          const kq = h4c[q];
          make({ ...base, cl: 2, kb: 1, side: "SELL", type: "limit", src: q, entry: wickMidHigh(kq), sl: kq.high + opt.slBuf, why: "quét " + H.sw[q].bear.join(" + ") }, [fib(opt.oteHi)], lo, null);
          return;
        }
      }
      // CL2-KB3: đỉnh tạm của H4 (ở Premium) bị quét lại, đóng cửa rút râu — mỗi nến tạo đỉnh chỉ 1 lần
      const g2 = p.tTop != null && p.tTop >= fib(0.5) && k.high > p.tTop && k.close < p.tTop ? kb3Ok(p.tTopI, j, p.tTop, false) : null;
      if (g2 && g2.ok)
        make({ ...base, cl: 2, kb: 3, side: "SELL", type: "limit", src: "t" + p.tTopI, entry: wickMidHigh(k), sl: k.high + opt.slBuf, why: "quét đỉnh nến H4 tạo đỉnh " + p.tTop.toFixed(2) + (g2.run != null ? ` (đã chạy ${g2.run.toFixed(1)}×ATR)` : "") }, [fib(opt.oteHi)], lo, null);
    };
    let fin = null;
    for (let i = 2; i < n; i++) {
      const k = c[i], m = ms[i];
      if (m.ev === 2) chUpT = k.time;
      if (m.ev === -2) chDnT = k.time;
      // 1) lệnh đang chờ / đang chạy
      for (const o of orders) {
        if (i <= o.created || (o.status !== "pending" && o.status !== "open")) continue;
        const dir = o.side === "BUY" ? 1 : -1, hitE = dir > 0 ? k.low <= o.entry : k.high >= o.entry;
        const hitSL = dir > 0 ? k.low <= o.sl : k.high >= o.sl, hitTP = dir > 0 ? k.high >= o.tp1 : k.low <= o.tp1;
        if (o.status === "pending") {
          if (hitE) { o.status = "open"; o.fillI = i; if (hitSL) { o.status = "sl"; o.closeI = i; } }
          else if (hitTP) { o.status = "missed"; o.closeI = i; }
          else if (i - o.created > expiry) { o.status = "expired"; o.closeI = i; }
        } else if (hitSL) { o.status = "sl"; o.closeI = i; }
        else if (hitTP) { o.status = "tp1"; o.closeI = i; }
      }
      // 2) nến H4 vừa đóng
      const hk = closedIdx(h4c, sec, k.time);
      while (lastK < hk) { lastK++; if (lastK >= 1) onH4(lastK, i); }
      // 3) FVG / Imbalance trên khung chart
      const a = c[i - 2], b = c[i - 1];
      if (k.low > a.high) gapsZ.push({ lo: a.high, hi: k.low, bull: true, i });
      if (k.high < a.low) gapsZ.push({ lo: k.high, hi: a.low, bull: false, i });
      const bodyLo = Math.min(k.open, k.close), bodyHi = Math.max(k.open, k.close), pLo = Math.min(b.open, b.close), pHi = Math.max(b.open, b.close);
      if (bodyLo > pHi) gapsZ.push({ lo: pHi, hi: bodyLo, bull: true, i, imb: true });
      if (bodyHi < pLo) gapsZ.push({ lo: bodyHi, hi: pLo, bull: false, i, imb: true });
      while (gapsZ.length > 16) gapsZ.shift();
      for (let g = gapsZ.length - 1; g >= 0; g--) { const z = gapsZ[g]; if ((z.bull && k.close < z.lo) || (!z.bull && k.close > z.hi)) gapsZ.splice(g, 1); }
      // 4) KB2: xác nhận trên khung chart
      const h = hk >= 0 ? h4s[hk] : null;
      if (!h || h.trend !== -1) { fin = { h4: hk, active: false }; continue; }
      const hi = h.oTop, lo = h.extLo, r = hi - lo, fib = (x) => lo + r * x;
      const h4Bot = h.tBot != null && h4Lf[hk] === 1, h4TopAgain = h.tTop != null && h.tTop >= fib(0.5) && h4Lf[hk] === -1;
      const tB = h4Bot ? h4c[h.tBotI].time : null, tT = h.tTop != null ? h4c[h.tTopI].time : null;
      const rev1 = h4Bot && m.trend === 1 && chUpT != null && chUpT >= tB;
      const rev2 = h4TopAgain && m.trend === -1 && chDnT != null && chDnT >= tT;
      let z1 = null, z2 = null;
      // Fibo KB2 (30/10, người dùng chốt): kéo từ đáy chính thức tới ĐỈNH CHÍNH THỨC hình thành sau đáy đó nếu đã có,
      // chưa có thì dùng đỉnh tạm (cao nhất). Vùng chờ hồi tính lại mỗi nến -> tự dời theo Fibo mới.
      if (rev1) {
        // trong xu hướng tăng, đỉnh của nhịp hiện tại = đỉnh tạm `up` (thành chính thức khi bị BOS); khi đã hình thành đủ thì dùng nó
        const offTop = opt.kb2Official !== false && m.upOk && m.up != null && m.up > m.oBot, t1 = offTop ? m.up : m.extHi, r2 = t1 - m.oBot;
        z1 = { lo: m.oBot, top: t1 - r2 * opt.oteLo, ote: [t1 - r2 * opt.oteHi, t1 - r2 * opt.oteLo], from: m.oBotI, hiRef: t1, official: offTop };
      }
      if (rev2) {
        const offBot = opt.kb2Official !== false && m.dnOk && m.dn != null && m.dn < m.oTop, b1 = offBot ? m.dn : m.extLo, r2 = m.oTop - b1;
        z2 = { hi: m.oTop, bot: b1 + r2 * opt.oteLo, ote: [b1 + r2 * opt.oteLo, b1 + r2 * opt.oteHi], from: m.oTopI, loRef: b1, official: offBot };
      }
      // sự kiện hỗ trợ (BUY): nến quét đáy M15 hoặc chạm FVG/IMB tăng, trong vùng Fibo / đáy gần nhất của M15
      const swi = L.sw[i];
      if (z1 && k.low <= z1.top) {
        if (swi && swi.bull) sup = { i, low: k.low, why: "quét " + swi.bull.join(" + ") };
        else { const g = gapsZ.find((z) => z.bull && z.i < i && k.low <= z.hi && k.low >= z.lo - opt.tol && z.hi >= z1.lo && z.lo <= z1.top); if (g) sup = { i, low: k.low, why: `chạm ${g.imb ? "IMB" : "FVG"} ${g.lo.toFixed(2)}–${g.hi.toFixed(2)}` }; }
      }
      if (z2 && k.high >= z2.bot) {
        if (swi && swi.bear) res = { i, high: k.high, why: "quét " + swi.bear.join(" + ") };
        else { const g = gapsZ.find((z) => !z.bull && z.i < i && k.high >= z.lo && k.high <= z.hi + opt.tol && z.lo <= z2.hi && z.hi >= z2.bot); if (g) res = { i, high: k.high, why: `chạm ${g.imb ? "IMB" : "FVG"} ${g.lo.toFixed(2)}–${g.hi.toFixed(2)}` }; }
      }
      const ok = !opt.sessionOk || opt.sessionOk(k.time);
      // Mỗi CHoCH chỉ 1 lệnh KB2 (30/10, người dùng chốt)
      if (ok && opt.kb2 !== false && z1 && sup && i - sup.i <= opt.sweepWin && k.close > b.high && (opt.kb2Once === false || kb2UpT !== chUpT)) {
        let low = Infinity; for (let q = sup.i; q <= i; q++) low = Math.min(low, c[q].low);
        make({ cl: 1, kb: 2, side: "BUY", type: "market", src: "m" + sup.i, created: i, createdT: k.time, entry: k.close, sl: low - opt.slBuf, why: sup.why }, [m.oTop, m.extHi], fib(opt.oteLo), hi);
        const lo2 = orders[orders.length - 1];
        if (lo2 && lo2.kb === 2 && lo2.created === i && lo2.status !== "skip") kb2UpT = chUpT;   // lệnh bị loại (TP1 < 1R) không chiếm suất
        sup = null;
      }
      if (ok && opt.kb2 !== false && z2 && res && i - res.i <= opt.sweepWin && k.close < b.low && (opt.kb2Once === false || kb2DnT !== chDnT)) {
        let high = -Infinity; for (let q = res.i; q <= i; q++) high = Math.max(high, c[q].high);
        make({ cl: 2, kb: 2, side: "SELL", type: "market", src: "m" + res.i, created: i, createdT: k.time, entry: k.close, sl: high + opt.slBuf, why: res.why }, [m.oBot, m.extLo], fib(opt.oteHi) < k.close ? fib(opt.oteHi) : lo, lo);
        const lo3 = orders[orders.length - 1];
        if (lo3 && lo3.kb === 2 && lo3.created === i && lo3.status !== "skip") kb2DnT = chDnT;
        res = null;
      }
      fin = { h4: hk, active: true, hi, lo, fib05: fib(0.5), ote: [fib(opt.oteLo), fib(opt.oteHi)], hiI: h.oTopI, loI: null, h4Bot, h4TopAgain, rev1, rev2, z1, z2, tTop: h.tTop, tBot: h.tBot };
    }
    return { orders, fin };
  }

  // ───── KB4/KB5 (đăng ký 06/11/2026, chưa kiểm chứng): H4 đóng nến tạo đỉnh/đáy, M15 kéo Fibo từng nhịp ─────
  // KB4 Limit ở Fibo 0.705, KB5 Limit ở chính đỉnh/đáy nhịp. Chạy trên dữ liệu thật, không qua hệ lật ngược.
  function kb4(c, ms, h4c, h4s, sec, opt) {
    const n = c.length, orders = [], lvl = opt.oteLo ?? 0.705, buf = opt.slBuf ?? 3, tfSec = opt.tfSec || 900;
    const expiry = Math.round(((opt.expiryH4 ?? 6) * sec) / tfSec), reg = new Array(h4c.length).fill(0);
    for (let j = 1, f = 0; j < h4c.length; j++) {
      const k = h4c[j], p = h4c[j - 1];
      if (k.close < p.low && k.close < k.open) f = -1; else if (k.close > p.high && k.close > k.open) f = 1;
      reg[j] = f;
    }
    let T = null, B = null, legS = null, legB = null;
    const place = (i, side, a, b, j) => { // a = đỉnh/đáy gốc của nhịp, b = điểm cuối nhịp
      const dir = side === "BUY" ? 1 : -1, tr = h4s[j]?.trend, cl = (side === "SELL" ? tr === 1 : tr === -1) ? 1 : 2;
      for (const [kb, entry] of [[4, b + (a - b) * lvl], [5, a]]) {
        const sl = a - dir * buf, risk = (entry - sl) * dir;
        if (!(risk > 0)) continue;
        const rr0 = ((b - entry) * dir) / risk, tp1 = rr0 > 3 ? entry + 3 * risk * dir : b;
        const base = { created: i, createdT: c[i].time, h4: j, cl, kb, side, type: "limit", src: "k" + i, entry, sl, tp1, tp2: null, tp3: null, why: `${kb === 4 ? "Fibo OTE" : side === "SELL" ? "đỉnh" : "đáy"} M15 nhịp ${a.toFixed(2)} → ${b.toFixed(2)}, chưa kiểm chứng` };
        orders.push(rr0 < 1 ? { ...base, status: "skip", rr: rr0, why: `TP1 chỉ ${rr0.toFixed(1)}R < 1R` } : { ...base, rr: Math.min(3, rr0), tpNote: rr0 > 3 ? " (3R)" : "", status: "pending", fillI: null });
      }
    };
    const cancel = (i, side) => { for (const o of orders) if (o.side === side && o.status === "pending" && o.created < i) { o.status = "missed"; o.closeI = i; } };
    for (let i = 2; i < n; i++) {
      const k = c[i], m = ms[i];
      for (const o of orders) {
        if (i <= o.created || (o.status !== "pending" && o.status !== "open")) continue;
        const dir = o.side === "BUY" ? 1 : -1, hitE = dir > 0 ? k.low <= o.entry : k.high >= o.entry;
        const hitSL = dir > 0 ? k.low <= o.sl : k.high >= o.sl, hitTP = dir > 0 ? k.high >= o.tp1 : k.low <= o.tp1;
        if (o.status === "pending") {
          if (hitE) { o.status = "open"; o.fillI = i; if (hitSL) { o.status = "sl"; o.closeI = i; } }
          else if (hitTP || i - o.created > expiry) { o.status = "missed"; o.closeI = i; }
        } else if (hitSL) { o.status = "sl"; o.closeI = i; }
        else if (hitTP) { o.status = "tp1"; o.closeI = i; }
      }
      if (T && m.tTop != null && m.tTopI === i && m.tTop > T.p) T = { p: m.tTop, i };
      if (B && m.tBot != null && m.tBotI === i && m.tBot < B.p) B = { p: m.tBot, i };
      if (m.fm === -1 && m.tTop != null) T = { p: m.tTop, i: m.tTopI };
      if (m.fm === 1 && m.tBot != null) B = { p: m.tBot, i: m.tBotI };
      const j = closedIdx(h4c, sec, k.time), r = j >= 0 ? reg[j] : 0;
      if (r !== -1) { cancel(i, "SELL"); legS = null; }
      if (r !== 1) { cancel(i, "BUY"); legB = null; }
      if (r === -1 && m.tBot != null && T) {
        const fresh = m.fm === 1 && m.tBotI > T.i, deeper = legS && m.tBotI === i && m.tBot < legS.b;
        if (fresh || deeper) { cancel(i, "SELL"); legS = { a: fresh ? T.p : legS.a, b: m.tBot }; place(i, "SELL", legS.a, legS.b, j); }
      }
      if (r === 1 && m.tTop != null && B) {
        const fresh = m.fm === -1 && m.tTopI > B.i, deeper = legB && m.tTopI === i && m.tTop > legB.b;
        if (fresh || deeper) { cancel(i, "BUY"); legB = { a: fresh ? B.p : legB.a, b: m.tTop }; place(i, "BUY", legB.a, legB.b, j); }
      }
    }
    return orders;
  }

  // ───── KB4 chờ (hiển thị, chưa kiểm chứng): một setup mới nhất mỗi khung M5/M15, thuận nến tạo H4 gần nhất đã đóng ─────
  // Chỉ có setup khi nến tạo đáy (SELL) hoặc nến tạo đỉnh (BUY) đã đóng. Tính từ nến H4 tạo đỉnh/đáy đó trở đi.
  // ───── H4 nhiễu (người dùng đề xuất 11/11, đo K10 — KHÔNG ĐẠT kiểm chứng, chỉ dùng để hiển thị) ─────
  // Chỉ xét các lần đổi chiều nến tạo H4 (fm = ±1) SAU mốc chính thức H4 gần nhất (ev ≠ 0).
  // Nhiễu khi: ≥ 3 lần đổi chiều, HOẶC hai lần đổi chiều gần nhất cách nhau ≤ 4 nến H4. Có mốc chính thức mới thì hết.
  function h4Noise(hs) {
    const n = hs.length, nz = new Array(n).fill(false); let F = [];
    for (let j = 0; j < n; j++) {
      const s = hs[j]; if (!s) continue;
      if (s.ev !== 0) F = []; else if (s.fm === 1 || s.fm === -1) F.push(j);
      nz[j] = F.length >= 3 || (F.length >= 2 && F[F.length - 1] - F[F.length - 2] <= 4);
    }
    return nz;
  }

  // ───── KB8 (11/11, CHƯA KIỂM CHỨNG, chỉ hiển thị) — luật ở bildol-dang-ky-kb8.md ─────
  // 13/11 (v2): A = đỉnh CHÍNH THỨC hiện hành của cấu trúc tại nến CHoCH▲ (đúng đỉnh mà Fibo OTE của engine dùng), không phải LH đầu tiên của pha. B = Low thấp nhất của pha.
  // (bản cũ: A = LH đầu tiên của pha.) Tại CHoCH▲ kích hoạt vùng OTE A→B chờ SELL.
  // Lệnh: nến tạo đỉnh (fm = -1) có đỉnh tạm trong [0,705; A) và đóng < 0,79. SL đỉnh tạm + slBuf, TP = B (tối đa 3R, dưới 1R bỏ).
  // Hủy: đóng vượt A, CHoCH▼ mới, hoặc quá 96 nến mà chưa kích hoạt. BUY đối xứng. Hợp lưu VAH do app.js đánh giá (cần volume profile).
  function kb8Setup(c, ms, opt = {}) {
    const lo = opt.oteLo ?? 0.705, hi = opt.oteHi ?? 0.79, buf = opt.slBuf ?? 3, n = c.length;
    let pd = 0, pA = null, pAI = null, pB = null, gaps = [], L = null;
    for (let i = 2; i < n; i++) {
      const k = c[i], m = ms[i];
      if (L) {
        const z1 = L.B + (L.A - L.B) * lo, z2 = L.B + (L.A - L.B) * hi;
        if ((L.d === -1 && k.close > L.A) || (L.d === 1 && k.close < L.A) || (!L.done && i - L.i0 > 96)) { L.dead = i; L = null; }
        else if (!L.done) {
          if (L.d === -1 && m.fm === -1 && m.tTop != null && m.tTop >= z1 && m.tTop < L.A && k.close < z2) {
            const rk = m.tTop + buf - k.close, rr = rk > 0 ? (k.close - L.B) / rk : 0; L.done = true;
            if (rr >= 1) L.trade = { i, t: k.time, entry: k.close, sl: m.tTop + buf, tp: rr > 3 ? k.close - 3 * rk : L.B, rr: Math.min(3, rr) };
          }
          if (L.d === 1 && m.fm === 1 && m.tBot != null && m.tBot <= z1 && m.tBot > L.A && k.close > z2) {
            const rk = k.close - (m.tBot - buf), rr = rk > 0 ? (L.B - k.close) / rk : 0; L.done = true;
            if (rr >= 1) L.trade = { i, t: k.time, entry: k.close, sl: m.tBot - buf, tp: rr > 3 ? k.close + 3 * rk : L.B, rr: Math.min(3, rr) };
          }
        }
      }
      if (m.ev === 2 || m.ev === -2) {
        // v3: đỉnh/đáy chỉ là CHÍNH THỨC nếu đã hồi (mitigation) >= 50% nhịp trước nó; chưa thì lùi về đỉnh/đáy chính thức trước đó
        const offA = (up) => {
          let cur = up ? ms[i - 1].oTop : ms[i - 1].oBot, j = up ? ms[i - 1].oTopI : ms[i - 1].oBotI;
          for (let q = 0; q < 8 && j != null && ms[j]; q++) {
            const P = up ? ms[j].oTop : ms[j].oBot, Lx = up ? (ms[j].tBot != null ? ms[j].tBot : ms[j].oBot) : (ms[j].tTop != null ? ms[j].tTop : ms[j].oTop);
            if (P == null || Lx == null || P === cur) break;
            const r = up ? (P > Lx ? (cur - Lx) / (P - Lx) : null) : (Lx > P ? (Lx - cur) / (Lx - P) : null);
            if (r == null || r >= 0.5) break;
            cur = P; j = up ? ms[j].oTopI : ms[j].oBotI;
          }
          return { A: cur, AI: j };
        };
        if (m.ev === 2 && pd === -1 && ms[i - 1].oTop != null) { const o = offA(true); L = { d: -1, A: o.A, AI: o.AI, B: Math.min(pB, k.low), i0: i, t0: k.time, done: false, gaps: gaps.slice() }; }
        else if (m.ev === -2 && pd === 1 && ms[i - 1].oBot != null) { const o = offA(false); L = { d: 1, A: o.A, AI: o.AI, B: Math.max(pB, k.high), i0: i, t0: k.time, done: false, gaps: gaps.slice() }; }
        else if (L && ((m.ev === -2 && L.d === -1) || (m.ev === 2 && L.d === 1))) L = null;
        pd = m.ev > 0 ? 1 : -1; pA = null; pAI = null; pB = m.ev > 0 ? k.high : k.low; gaps = [];
      } else if (pd === -1) { pB = Math.min(pB, k.low); if (m.ev === -1 && m.nTop && pA == null) { pA = m.oTop; pAI = m.oTopI; } }
      else if (pd === 1) { pB = Math.max(pB, k.high); if (m.ev === 1 && m.nBot && pA == null) { pA = m.oBot; pAI = m.oBotI; } }
      if (pd === -1 && k.high < c[i - 2].low) gaps.push({ lo: k.high, hi: c[i - 2].low, i });
      if (pd === 1 && k.low > c[i - 2].high) gaps.push({ lo: c[i - 2].high, hi: k.low, i });
      if (gaps.length > 30) gaps.shift();
    }
    if (!L) return null;
    const z1 = L.B + (L.A - L.B) * lo, z2 = L.B + (L.A - L.B) * hi, zLo = Math.min(z1, z2), zHi = Math.max(z1, z2);
    const fvg = L.gaps.some((g) => g.lo <= zHi && g.hi >= zLo);
    return { side: L.d === -1 ? "SELL" : "BUY", A: L.A, aT: L.AI != null && c[L.AI] ? c[L.AI].time : L.t0, B: L.B, t0: L.t0, lo: zLo, hi: zHi, fvg, done: L.done, trade: L.trade || null };
  }

  // 13/11 (11:50): KB4 nhiều OF — mọi OF (nhịp đáy→đỉnh) trong pha cấu trúc khung nhỏ hiện tại (từ CHoCH cùng chiều H4) CHƯA hoàn thành mitigation:
  // chưa có nến đóng cửa quay về quá 50% Fibo của OF đó (và chưa thủng gốc OF). Mỗi OF có vùng OTE + EXT. Chỉ hiển thị, chưa kiểm chứng.
  function kb4More(c, ms, sg, opt, cur) {
    const n = c.length, lo = opt.oteLo ?? 0.705, hi = opt.oteHi ?? 0.79;
    if (n < 30 || !sg) return [];
    let s = -1; for (let i = n - 1; i > 0; i--) if (ms[i].ev === (sg === 1 ? 2 : -2)) { s = i; break; }
    if (s < 0) return [];
    const ob = sg === 1 ? ms[s].oBot : ms[s].oTop, oi = sg === 1 ? ms[s].oBotI : ms[s].oTopI;
    if (ob == null || oi == null) return [];
    let atr = 0; for (let i = n - 14; i < n; i++) atr += c[i].high - c[i].low; atr /= 14;
    const lowP = (m) => (sg === 1 ? [m.tBot, m.tBotI] : [m.tTop, m.tTopI]), upP = (m) => (sg === 1 ? [m.tTop, m.tTopI] : [m.tBot, m.tBotI]);
    const legs = []; let B = { p: sg * ob, i: oi }, L = null;
    for (let i = oi; i < n; i++) {
      const m = ms[i];
      if (i > oi && m.fm === sg) { const [p, pi] = lowP(m); if (p != null && pi > B.i) { B = { p: sg * p, i: pi }; L = null; } }
      if (m.fm === -sg) {
        const [p, pi] = upP(m);
        if (p != null && pi > B.i) { if (!L) { L = { a: B.p, aI: B.i, b: sg * p, bI: pi }; legs.push(L); } else if (sg * p > L.b) { L.b = sg * p; L.bI = pi; } }
      }
    }
    let hv = -Infinity, hI = oi; for (let q = oi; q < n; q++) { const v = sg === 1 ? c[q].high : -c[q].low; if (v > hv) { hv = v; hI = q; } }
    const out = [];
    // 13/11 (luật OF của chủ, kèm video ROF): mỗi đáy ứng viên (đáy gốc + các đáy tạm thời) chạy theo thời gian:
    //  • đóng cửa dưới đáy → OF hết hiệu lực (bỏ); • pull về ≥50% Fibo (đóng cửa) rồi giá vượt đỉnh OF → đã khai thác đủ (ROF), bỏ;
    //  • vượt đỉnh khi chưa pull ≥50% → đỉnh OF dời lên (đo từ đáy tới đỉnh cao nhất); • còn lại: OF chưa khai thác đủ → giữ, vẽ OTE+EXT.
    //  Đỉnh phải là đỉnh cao hơn các đỉnh trước đó trong pha (OF của cấu trúc, không phải nhịp hồi lower-high).
    // đáy/đỉnh thấp nhất của pha ngược trước CHoCH (vd 3852): cũng là gốc của một OF (OF1) — OB của CHoCH chỉ là đáy minor sau đó
    let ps = 0; for (let i = s - 1; i > 0; i--) if (ms[i].ev === (sg === 1 ? -2 : 2)) { ps = i; break; }
    let pl = Infinity, pli = -1; for (let q = ps; q <= oi; q++) { const v = sg === 1 ? c[q].low : -c[q].high; if (v < pl) { pl = v; pli = q; } }
    const cand = []; if (pli >= 0 && pli < oi && pl < sg * ob) cand.push({ a: pl, aI: pli });
    cand.push({ a: sg * ob, aI: oi }); for (const g of legs) cand.push({ a: g.a, aI: g.aI });
    const seenA = new Set();
    for (let ci = cand.length - 1; ci >= 0; ci--) {
      const g = cand[ci]; if (seenA.has(g.aI)) continue; seenA.add(g.aI);
      let T = g.a, TI = g.aI, pulled = false, dead = false, exh = false;
      for (let q = g.aI + 1; q < n; q++) {
        const cl = sg * c[q].close, hq = sg === 1 ? c[q].high : -c[q].low;
        if (cl < g.a) { dead = true; break; }
        if (hq > T) { if (pulled) { exh = true; break; } T = hq; TI = q; }
        else if (!pulled && T > g.a && cl <= T - 0.5 * (T - g.a)) pulled = true;
      }
      if (dead || exh || TI === g.aI) continue;
      let pk = -Infinity; for (let q = oi; q < g.aI; q++) { const v = sg === 1 ? c[q].high : -c[q].low; if (v > pk) pk = v; }
      if (g.aI > oi && !(T > pk)) continue;
      const sz = T - g.a; if (!(sz >= 2 * atr)) continue;
      const ra = sg * g.a, rb = sg * T;
      if (cur && cur.a != null && Math.abs(ra - cur.a) < 0.05 && Math.abs(rb - cur.b) < 0.05) continue;
      const e1 = sg * (T - sz * lo), e2 = sg * (T - sz * hi), ol = Math.min(e1, e2), oh = Math.max(e1, e2);
      out.push({ side: sg === 1 ? "BUY" : "SELL", a: ra, b: rb, aT: c[g.aI].time, bT: c[TI].time, lo: ol, hi: oh, exLo: sg === 1 ? c[g.aI].low : Math.min(c[g.aI].open, c[g.aI].close), exHi: sg === 1 ? Math.max(c[g.aI].open, c[g.aI].close) : c[g.aI].high, pulled }); /* 13/11: EXT chỉ theo thân + râu nến tại đáy/đỉnh OF */
      if (out.length >= 4) break;
    }
    return out;
  }

  function kb4Setup(c, ms, h4c, sec, opt = {}) {
    const n = c.length, lo = opt.oteLo ?? 0.705, hi = opt.oteHi ?? 0.79, buf = opt.slBuf ?? 3;
    let f = 0, t0 = null, j = 1, T = null, B = null, P = null, reg = 0;
    const sigs = [], mkZs = () => [{ w: null, done: false }, { w: null, done: false }];
    const h4Upto = closedIdx(h4c, sec, c[n - 1].time + (opt.tfSec || 300));
    for (let x = 1; x <= h4Upto; x++) {
      const k = h4c[x], p = h4c[x - 1];
      const nf = k.close < p.low && k.close < k.open ? -1 : k.close > p.high && k.close > k.open ? 1 : 0;
      if (nf && nf !== f) { f = nf; t0 = k.time; }
    }
    if (!f) return null;
    const nz = opt.kb4Noise === false ? null : h4Noise(structure(h4c, opt.eqTol ?? 1.5));
    for (let i = 1; i < n; i++) {
      const k = c[i], m = ms[i], r = (() => { const q = closedIdx(h4c, sec, k.time); while (j <= q) { const a = h4c[j], b = h4c[j - 1], nf = a.close < b.low && a.close < a.open ? -1 : a.close > b.high && a.close > a.open ? 1 : 0; if (nf) reg = nf; j++; } return reg; })();
      if (T && m.tTop != null && m.tTopI === i && m.tTop > T.p) T = { p: m.tTop, i };
      if (B && m.tBot != null && m.tBotI === i && m.tBot < B.p) B = { p: m.tBot, i };
      if (m.fm === -1 && m.tTop != null) T = { p: m.tTop, i: m.tTopI };
      if (m.fm === 1 && m.tBot != null) B = { p: m.tBot, i: m.tBotI };
      if (P && P.r !== r) P = null;
      if (P && m.trend !== P.r) P = null;   // cấu trúc khung nhỏ đổi ngược chiều H4: đứng ngoài, chờ CHoCH
      if (nz) { const q = closedIdx(h4c, sec, k.time); if (q >= 0 && nz[q]) { P = null; continue; } } // H4 nhiễu: đứng ngoài
      if (k.time < t0 || r !== f) continue;
      if (r === -1) {
        if (P && k.close > P.a) P = null;
        if (m.fm === 1 && m.tBot != null && T && m.tBotI > T.i && m.trend === -1) P = { r, a: T.p, aI: T.i, b: m.tBot, bI: m.tBotI, at: i, sb: i, ote: true, zs: mkZs() };
        else if (P && m.tBot != null && m.tBotI === i && m.tBot < P.b) { P.b = m.tBot; P.bI = i; P.ote = true; P.sb = i; P.zs = mkZs(); }
        if (P && k.close < P.b) P = null; // đã về TP hoặc thủng đáy nhịp: chờ nến tạo đáy mới
        if (P && P.ote && k.close > P.b + (P.a - P.b) * Math.max(lo, hi)) P.ote = false; // 13/11: đóng cửa vượt OTE: bỏ vùng OTE, còn vùng Extreme
      } else {
        if (P && k.close < P.a) P = null;
        if (m.fm === -1 && m.tTop != null && B && m.tTopI > B.i && m.trend === 1) P = { r, a: B.p, aI: B.i, b: m.tTop, bI: m.tTopI, at: i, sb: i, ote: true, zs: mkZs() };
        else if (P && m.tTop != null && m.tTopI === i && m.tTop > P.b) { P.b = m.tTop; P.bI = i; P.ote = true; P.sb = i; P.zs = mkZs(); }
        if (P && k.close > P.b) P = null;
        if (P && P.ote && k.close < P.b + (P.a - P.b) * Math.max(lo, hi)) P.ote = false; // 13/11: đóng cửa vượt OTE: bỏ vùng OTE, còn vùng Extreme
      }
      // 13/11: tín hiệu vào lệnh KB4 (chỉ hiển thị). Nến rút râu chạm vùng rồi đóng cửa quay lại ngoài vùng; nến rút râu kế tiếp
      // (retest vùng, đóng cửa ngoài vùng) → vào tại giá đóng cửa; SL ngoài râu + buf; TP = đáy/đỉnh nhịp. Áp cho cả vùng OTE và EXT.
      if (P && i > P.sb) {
        const sell = P.r === -1, q1 = P.b + (P.a - P.b) * lo, q2 = P.b + (P.a - P.b) * hi, qa = Math.min(q1, q2), qb = Math.max(q1, q2);
        for (let z = 0; z < 2; z++) {
          if (z === 0 && !P.ote) continue;
          const zl = z === 0 ? qa : sell ? qb : P.a, zh = z === 0 ? qb : sell ? P.a : qa, st = P.zs[z];
          if (st.done) continue;
          const rej = sell ? k.high >= zl && k.close < zl : k.low <= zh && k.close > zh;
          if (!rej) continue;
          if (!st.w) { st.w = { i, ext: sell ? k.high : k.low }; continue; }
          st.done = true;
          const en = k.close, sl = sell ? Math.max(st.w.ext, k.high) + buf : Math.min(st.w.ext, k.low) - buf, tp = P.b, rk = Math.abs(sl - en);
          if (rk > 0 && Math.abs(tp - en) / rk >= 1 && (sell ? en > tp : en < tp)) sigs.push({ zone: z === 0 ? "OTE" : "EXT", side: sell ? "SELL" : "BUY", i, wI: st.w.i, entry: en, sl, tp, rr: Math.abs(tp - en) / rk });
        }
      }
    }
    for (const g of sigs) {
      g.status = "open"; g.endI = null;
      for (let q = g.i + 1; q < n; q++) {
        const hitSL = g.side === "SELL" ? c[q].high >= g.sl : c[q].low <= g.sl, hitTP = g.side === "SELL" ? c[q].low <= g.tp : c[q].high >= g.tp;
        if (hitSL) { g.status = "SL"; g.endI = q; break; }
        if (hitTP) { g.status = "TP"; g.endI = q; break; }
      }
      g.t = c[g.i].time; g.endT = g.endI != null ? c[g.endI].time : null;
    }
    const sigOut = sigs.slice(-4);
    const noiseNow = !!(nz && h4Upto >= 0 && nz[h4Upto]);
    if (!P) return { signals: sigOut, side: f === -1 ? "SELL" : "BUY", t0, wait: true, tfTrend: ms[n - 1].trend, noise: noiseNow, need: noiseNow ? "noise" : ms[n - 1].trend === f ? "pair" : "choch" };
    const e1 = P.b + (P.a - P.b) * lo, e2 = P.b + (P.a - P.b) * hi;
    const stop = P.r === -1 ? P.a + buf : P.a - buf, risk = Math.abs(e1 - stop), rr = Math.abs(P.b - e1) / risk;
    let touched = false;
    for (let i = P.at + 1; i < n; i++) if (P.r === -1 ? c[i].high >= e1 : c[i].low <= e1) touched = true;
    return { signals: sigOut, side: P.r === -1 ? "SELL" : "BUY", t0, a: P.a, b: P.b, aT: c[P.aI].time, bT: c[P.bI].time, lo: Math.min(e1, e2), hi: Math.max(e1, e2), oteOn: P.ote, exLo: P.r === -1 ? Math.max(e1, e2) : P.a, exHi: P.r === -1 ? P.a : Math.min(e1, e2), entry: e1, sl: stop, tp: P.b, rr, touched };
  }

  // ───── phân tích đầy đủ: khung chart + H4, cả hai chiều ─────
  // opt: { oteLo, oteHi, eqTol, trendline, sweepWin, slBuf, tol, expiryH4, tfName, sessionOk(t), levels: {cw,pw,flip} }
  // ── Cấu trúc CHÍNH theo OF (luật người dùng/Mr.Nam chốt 20/11, CHỈ HIỂN THỊ, CHƯA kiểm chứng) ──
  // Trên nền sự kiện phá cấu trúc của structure(). Cấu trúc tăng (giảm đối xứng):
  //  · OF = nhịp từ một đáy (gốc) lên đỉnh. Gốc còn sống khi chưa có nến ĐÓNG CỬA dưới nó. Gốc trong cùng = gốc mới nhất còn sống.
  //  · Phá đỉnh chính (đỉnh cao nhất kể từ lần phá chính trước) = BOS. Nhịp hồi trước khi phá (râu thấp nhất từ sau đỉnh tới cây phá)
  //    về ≥50% của OF (gốc trong cùng → đỉnh) → "Major", đáy hồi thành ĐÁY MAJOR (xoá các gốc cũ); chưa tới 50% → "Minor", đáy hồi thành gốc minor.
  //  · CHoCH thật (đảo chiều; đỉnh cao nhất thành đỉnh major của cấu trúc giảm) khi: đóng cửa dưới ĐÁY MAJOR gần nhất, HOẶC
  //    structure() báo phá một đáy mà đáy đó đã khai thác ≥50% OF trong cùng còn sống (đáy major — ca 13:00 20/11).
  //  · structure() báo phá ngược chiều ở đáy hồi chưa tới 50% (đáy minor) → "False ChoCH".
  //  · structure() báo phá cùng chiều nhưng mức phá thấp hơn đỉnh chính (đỉnh hồi bên trong) → không vẽ nhãn.
  function mainStruct(c, ms, eqTol = 1.5) {
    const evs = [], sws = [];
    evs.sweeps = sws; // ✕$ (20/11): râu quét ĐÁY/ĐỈNH MINOR còn sống rồi đóng cửa quay lại, mỗi mức tính lần quét đầu
    let s = 0, maj = null, majI = null, stk = [], ext = null, extI = null, pull = Infinity, pullI = null, pHi = -Infinity, pHiI = null;
    // NHỊP PHỤ (20/11 20:40): sau cú False ChoCH đầu tiên, các cú phá tiếp theo cùng chiều đó xét Minor/Major theo OF của nhịp phụ
    // (hệ giá trị nhân -s). sstk[0] = đỉnh chính lúc bắt đầu (hoặc đỉnh hồi của cú Major phụ). Kết thúc khi phá đỉnh chính
    // (BOS chính) hoặc thành cấu trúc chính khi CHoCH.
    let sb = false, sstk = [], sx = null;
    // 25/11 (người dùng): QUAY LẠI CẤU TRÚC CŨ. rh = mọi đỉnh/đáy gốc của cấu trúc hiện tại (kể cả gốc đã bị cú Major xoá khỏi stk),
    // chết khi có nến ĐÓNG CỬA vượt. Sau CHoCH giữ lại cấu trúc cũ (oS/oRh/oStk); chiều mới CHƯA có cú phá cùng chiều nào mà giá
    // ĐÓNG CỬA vượt cực trị cũ (= mốc major mới) → về cấu trúc cũ: nhãn Major/Minor theo OF cũ (gốc trong cùng còn sống của cấu trúc cũ
    // → cực trị cũ), hồi = cực trị của nhịp CHoCH; KHÔNG phải CHoCH. Ca 06:15/07:15 15m 25/11: OF 3575 → đáy, hồi ≥50% → Major.
    let rh = [], oS = 0, oRh = null, oStk = null;
    // 16/12: chiều cấu trúc chính sau khi nến i đóng (1 tăng, -1 giảm, 0 chưa có) — Risk Entry sau quét chỉ vào thuận chiều này
    const dir = (evs.dir = new Array(c.length).fill(0));
    for (let i = 1; i < c.length; i++) {
      dir[i - 1] = s;
      const k = c[i], m = ms[i] || {};
      if (s === 0) {
        if (!m.ev || m.oBot == null || m.oTop == null) continue;
        s = m.ev > 0 ? 1 : -1;
        maj = s === 1 ? m.oBot : -m.oTop; majI = s === 1 ? m.oBotI : m.oTopI; stk = [{ p: maj, i: majI }];
        ext = s === 1 ? k.high : -k.low; extI = i; pull = Infinity; pullI = null; pHi = -Infinity; pHiI = null;
        evs.push({ i, kind: Math.abs(m.ev) === 2 ? "CHoCH" : "Major", dir: s, p: m.brk, from: m.brkI });
        rh = [{ p: maj, i: majI }];
        continue;
      }
      const H = s === 1 ? k.high : -k.low, L = s === 1 ? k.low : -k.high, C = s * k.close;
      rh = rh.filter((e) => C >= e.p); if (rh.length > 40) rh = rh.slice(-40);
      if (oRh) oRh = oRh.filter((e) => -C >= e.p);
      // về cấu trúc cũ: đóng cửa vượt cực trị cũ (mốc major hiện tại = stk[0] do CHoCH đặt), hoặc smcCore báo phá đúng mức đó
      if (oRh && (C < maj || ((m.ev > 0 ? 1 : m.ev < 0 ? -1 : 0) === -s && (m.brkI === majI || Math.abs(s * m.brk - maj) <= eqTol)))) {
        const T = -maj, Pb = -ext, PbI = extI, O = oRh.length ? oRh[oRh.length - 1] : { p: oStk[0].p, i: oStk[0].i };
        const pct = T - O.p > 0 ? (T - Pb) / (T - O.p) : 1;
        evs.push({ i, kind: pct >= 0.5 ? "Major" : "Minor", dir: oS, p: oS * T, from: majI, pct, of: [oS * O.p, oS * T], pb: oS * Pb, back: true });
        // 26/11 (người dùng: "sau CHoCH thì phải là minor/major nếu cấu trúc tiếp diễn sau CHoCH"): cấu trúc vừa rời (chiều CHoCH) trở thành
        // "cấu trúc cũ" — giá quay lại phá cực trị của nhịp về (mốc major mới) khi chưa có cú phá cùng chiều nào → lại là Major/Minor, không CHoCH.
        const lS = s, lRh = rh.slice(), lStk = stk.slice();
        s = oS;
        if (pct >= 0.5) { maj = Pb; majI = PbI; stk = [{ p: Pb, i: PbI }]; }
        else { maj = O.p; majI = O.i; stk = [{ p: O.p, i: O.i }, { p: Pb, i: PbI }]; }
        rh = [...oRh, { p: Pb, i: PbI }];
        ext = s === 1 ? k.high : -k.low; extI = i; pull = Infinity; pullI = null; pHi = -Infinity; pHiI = null;
        sb = false; sstk = []; sx = null; oS = lS; oRh = lRh; oStk = lStk;
        continue;
      }
      // râu hồi thấp nhất kể từ đỉnh (tính cả cây hiện tại) + đỉnh cao nhất kể từ râu hồi đó
      let pc = pull, pcI = pullI, ph = pHi, phI = pHiI;
      if (L < pc) { pc = L; pcI = i; ph = -Infinity; phI = null; } else if (H > ph) { ph = H; phI = i; }
      // ✕$ chỉ ở đáy minor (đáy hồi của cú BOS Minor, chưa khai thác đủ 50% — giá hay quay lại quét); bỏ qua đáy major (phần tử 0)
      for (let j = 1; j < stk.length; j++) { const e = stk[j]; if (!e.tk && L < e.p && C > e.p) { e.tk = true; sws.push({ i, side: s === 1 ? "bot" : "top", p: s * e.p, from: e.i, txt: `${s === 1 ? "đáy" : "đỉnh"} minor ${(s * e.p).toFixed(2)}` }); } }
      // 22/11 19:34 (người dùng): đang nhịp phụ mà smcCore báo phá CÙNG CHIỀU CHÍNH — mức bị phá là đáy/đỉnh của nhịp phụ?
      // 1 = minor của nhịp phụ (→ False ChoCH), 2 = major của nhịp phụ (→ CHoCH), 3 = gốc nhịp phụ = cực trị chính (→ BOS chính); kiểm TRƯỚC khi pop
      let sbHit = 0;
      if (sb && m.ev && (m.ev > 0 ? 1 : -1) === s) {
        for (let j = sstk.length - 1; j >= 0; j--) { const e = sstk[j]; if (e.i === m.brkI || Math.abs(e.p + s * m.brk) <= eqTol) { sbHit = j === 0 ? (e.mj ? 2 : 3) : 1; break; } }
      }
      if (sb) {
        // ✕$ ở đỉnh minor của nhịp phụ + OF phụ chết khi đóng cửa vượt gốc
        for (let j = 1; j < sstk.length; j++) { const e = sstk[j]; if (!e.tk && -H < e.p && -C > e.p) { e.tk = true; sws.push({ i, side: s === 1 ? "top" : "bot", p: -s * e.p, from: e.i, txt: `${s === 1 ? "đỉnh" : "đáy"} minor ${(-s * e.p).toFixed(2)}` }); } }
        while (sstk.length > 1 && -C < sstk[sstk.length - 1].p) sstk.pop();
      }
      const evDir = m.ev ? (m.ev > 0 ? 1 : -1) : 0;
      const chA = C < maj;
      let r = null, mnB = false;
      if (!chA) {
        // 22/11 (người dùng): mức bị phá là đáy/đỉnh MINOR (đáy hồi của cú Minor, còn trong stk) → luôn False ChoCH, dù OF đã kéo dài
        if (evDir === -s) mnB = stk.slice(1).some((e) => e.i === m.brkI || Math.abs(e.p - s * m.brk) <= eqTol);
        // OF chết khi đóng cửa dưới gốc (gốc major ở đáy mảng không bao giờ bị xoá ở đây vì C ≥ maj)
        while (stk.length > 1 && C < stk[stk.length - 1].p) stk.pop();
        // phá ngược chiều: mức bị phá đã khai thác ≥50% OF trong cùng còn sống (gốc → cực trị) → đó là đáy MAJOR → CHoCH
        if (evDir === -s) { const O = stk[stk.length - 1].p; r = ext - O > 0 ? (ext - s * m.brk) / (ext - O) : 1; }
      }
      // 22/11 17:08 (người dùng): đang NHỊP PHỤ, cú phá cùng chiều nhịp phụ mà đáy hồi phụ chưa tới 50% OF phụ → Minor (phụ), KHÔNG CHoCH
      // (hồi ≥50% OF phụ vẫn xét CHoCH theo nhánh b như ca 13:00 20/11)
      let sPct = null;
      if (sb && evDir === -s && !chA && (Math.abs(m.ev) === 1 || -s * m.brk >= sx - eqTol - 1e-9)) {
        const sp0 = s === 1 ? (m.oTop != null ? -m.oTop : null) : m.oBot, P0 = sp0 != null ? sp0 : -ph, O0 = sstk[sstk.length - 1];
        sPct = sx - O0.p > 0 ? (sx - P0) / (sx - O0.p) : 1;
      }
      if (chA || (evDir === -s && r >= 0.5 && !mnB && !(sPct != null && sPct < 0.5))) {
        // CHoCH thật → đảo chiều; mọi giá trị đổi dấu sang hệ của chiều mới
        evs.push({ i, kind: "CHoCH", dir: -s, p: chA ? s * maj : m.brk, from: chA ? majI : m.brkI, r, of: chA ? null : [s * stk[stk.length - 1].p, s * ext], maj: s * maj });
        // nhịp phụ (nếu có) trở thành cấu trúc chính, giữ các đỉnh minor/major của nó
        // mốc major mới = cực trị cũ (vd. đáy thấp nhất 3514,54), trừ khi nhịp phụ đã có cú Major (sstk[0] = đỉnh hồi major của nó)
        const nStk = sb ? (sstk[0].mj ? sstk : [{ p: -ext, i: extI }, ...sstk.slice(1)]) : [{ p: -ext, i: extI }];
        const nExt = -pc, nExtI = pcI, nPull = phI == null ? Infinity : -ph, nPullI = phI;
        oS = s; oRh = rh.slice(); oStk = stk.slice(); rh = nStk.map((e) => ({ p: e.p, i: e.i }));
        s = -s; stk = nStk; maj = stk[0].p; majI = stk[0].i; ext = nExt; extI = nExtI;
        pull = nPull; pullI = nPullI; pHi = -Infinity; pHiI = null; sb = false; sstk = []; sx = null;
        continue;
      }
      // mức phá lệch đỉnh chính ≤ eqTol vẫn là phá đỉnh chính (A.7 "bằng nhau": smcCore giữ mốc ở đỉnh đầu)
      // 20/11 21:00: structure() cùng chiều cấu trúc chính (không nhịp phụ) báo BOS thường (|ev|=1) → luôn là phá đáy/đỉnh chính,
      // kể cả khi râu đã quét sâu hơn mốc > eqTol mà structure() vẫn giữ mốc (A.7 nến quét) — ca 06:50/08:15 FXCM 5m 20/11
      // 22/11 19:34: đang nhịp phụ mà cú phá ĐÓNG CỬA vượt cực trị chính / phá đúng gốc nhịp phụ → vẫn là BOS chính (cấu trúc chính chưa đảo)
      if (evDir === s && ((!sb && Math.abs(m.ev) === 1) || s * m.brk >= ext - eqTol - 1e-9 || (sb && (C > ext || sbHit === 3)))) {
        // đáy hồi = đúng HL/LH mà structure() vừa đánh dấu (cùng mốc nó dùng để báo phá ngược chiều); thiếu thì dùng râu thấp nhất
        const sp = s === 1 ? m.oBot : m.oTop != null ? -m.oTop : null, P = sp != null ? sp : pc, PI = sp != null ? (s === 1 ? m.oBotI : m.oTopI) : pcI;
        const O = stk[stk.length - 1], T = ext, pct = T - O.p > 0 ? (T - P) / (T - O.p) : 1;
        if (pct >= 0.5) { maj = P; majI = PI; stk = [{ p: P, i: PI }]; } else stk.push({ p: P, i: PI });
        rh.push({ p: P, i: PI }); oS = 0; oRh = null; oStk = null;
        evs.push({ i, kind: pct >= 0.5 ? "Major" : "Minor", dir: s, p: m.brk, from: m.brkI, pct, of: [s * O.p, s * T], pb: s * P });
        ext = H; extI = i; pull = Infinity; pullI = null; pHi = -Infinity; pHiI = null; sb = false; sstk = []; sx = null;
        continue;
      }
      if (evDir === s && sb && (sbHit === 1 || sbHit === 2)) {
        // 22/11 19:34 (người dùng): phá đáy MINOR của nhịp phụ theo chiều chính → False ChoCH; nhịp phụ kết thúc, về cấu trúc chính
        // (phá đáy MAJOR của nhịp phụ → CHoCH, đối xứng luật chính)
        evs.push({ i, kind: sbHit === 1 ? "False ChoCH" : "CHoCH", fake: sbHit === 1, dir: s, p: m.brk, from: m.brkI, r: null, of: null, maj: s * maj, subEnd: true });
        sb = false; sstk = []; sx = null;
      }
      let sReset = false;
      if (evDir === -s && !sb) {
        // cú phá ngược chiều ĐẦU TIÊN ở đáy minor → False ChoCH, mở nhịp phụ (gốc = đỉnh chính)
        evs.push({ i, kind: "False ChoCH", fake: true, dir: -s, p: m.brk, from: m.brkI, r, of: [s * stk[stk.length - 1].p, s * ext], maj: s * maj });
        sb = true; sstk = [{ p: -ext, i: extI }]; sx = -pc; sReset = true;
      } else if (evDir === -s && sb && (Math.abs(m.ev) === 1 || -s * m.brk >= sx - eqTol - 1e-9)) {
        // cú phá thứ 2 trở đi cùng chiều nhịp phụ → Minor/Major theo OF phụ (gốc trong cùng → đáy thấp nhất, hồi = LH/HL của structure())
        const sp = s === 1 ? (m.oTop != null ? -m.oTop : null) : m.oBot, P = sp != null ? sp : -ph, PI = sp != null ? (s === 1 ? m.oTopI : m.oBotI) : phI;
        const O = sstk[sstk.length - 1], pct = sx - O.p > 0 ? (sx - P) / (sx - O.p) : 1;
        if (pct >= 0.5) sstk = [{ p: P, i: PI, mj: true }]; else sstk.push({ p: P, i: PI });
        evs.push({ i, kind: pct >= 0.5 ? "Major" : "Minor", dir: -s, p: m.brk, from: m.brkI, pct, of: [-s * O.p, -s * sx], pb: -s * P, sub: true });
        sx = -L; sReset = true;
      }
      if (sb && !sReset && -L > sx) sx = -L;
      if (H > ext) { ext = H; extI = i; pull = Infinity; pullI = null; pHi = -Infinity; pHiI = null; }
      else { pull = pc; pullI = pcI; pHi = ph; pHiI = phI; }
    }
    if (c.length) dir[c.length - 1] = s;
    // 23/12 14:35 (người dùng chốt): CHoCH CHƯA phải đổi cấu trúc. dirC chỉ đổi chiều khi sau CHoCH có cú phá Major/Minor CÙNG chiều mới. Khớp msC trong Pine 12-23 AJ.
    const dc = (evs.dirC = new Array(c.length).fill(0)), hit = {};
    evs.forEach((e) => { if (e.kind === "Major" || e.kind === "Minor") hit[e.i] = e.dir; });
    for (let i = 0, cur = 0; i < c.length; i++) { if (!cur || (dir[i] && hit[i] === dir[i])) cur = dir[i]; dc[i] = cur; }
    return evs;
  }

  // 18/12 (người dùng, lọc tín hiệu M1 fail nhiều): POI = vùng gốc nhịp (Extreme) của mỗi cú phá Major/Minor,
  // hết hiệu lực khi giá ĐÓNG CỬA xuyên qua — xác nhận bằng 2 ảnh thật (H4 + H1, 18/12 16:55-16:57): vùng EXT H1
  // bị đóng cửa phá thì vô hiệu hóa, vùng Extreme còn lại (không còn POI nào chắn phía trước) vẫn còn hiệu lực.
  // CHƯA dùng Volume Profile (POC/HVN/VAH/VAL) — để sau nếu bản này chưa đủ.
  // e.of[0] (từ mainStruct) là giá gốc nhịp đã quy về hệ trục thật; dò ngược chỉ số nến khớp low/high đó (không
  // sửa mainStruct vì hàm đó rất nhạy, nhiều trường hợp biên đã chốt qua nhiều phiên) để lấy vùng [cao,thấp] của
  // đúng cây nến gốc làm vùng POI (xấp xỉ OB/Extreme, không phải scan nhiều nến tìm OB thân ngược màu).
  function poiOriginIdx(c, dir, price, upTo, win = 3000) {
    const lim = Math.max(0, upTo - win);
    for (let j = upTo; j >= lim; j--) {
      if (dir === 1 ? Math.abs(c[j].low - price) < 0.01 : Math.abs(c[j].high - price) < 0.01) return j;
    }
    return null;
  }
  function poiZones(c, MSE) {
    const evAt = new Map(), chAt = new Map();
    for (const e of MSE) {
      if (["Major", "Minor"].includes(e.kind) && e.of) { if (!evAt.has(e.i)) evAt.set(e.i, []); evAt.get(e.i).push(e); }
      if (e.kind === "CHoCH") { if (!chAt.has(e.i)) chAt.set(e.i, []); chAt.get(e.i).push(e); }
    }
    const supp = [], res = [];
    const out = new Array(c.length);
    for (let i = 0; i < c.length; i++) {
      const k = c[i];
      // gỡ POI bị chính cây này đóng cửa phá qua TRƯỚC khi thêm POI mới (cùng nguyên tắc đã sửa ở mục A)
      for (let j = supp.length - 1; j >= 0; j--) if (k.close < supp[j].bot) supp.splice(j, 1);
      for (let j = res.length - 1; j >= 0; j--) if (k.close > res[j].top) res.splice(j, 1);
      // 18/12 (mục F, người dùng chốt): "đã khai thác" (z.touched) = giá đã GIAO DỊCH vào vùng ở 1 cây SAU cây tạo ra vùng
      // (i > z.i, không tính cây gốc là tự chạm); "tạo internal" (z.internal, điều kiện 3 = 1 AND 2 AND 3 lồng nhau) = SAU
      // KHI đã touched, có sự kiện CHoCH cùng chiều tại CHÍNH khung neo (dùng chung MSE đã tính cho khung này — xấp xỉ có
      // chủ đích, không dò khung nhỏ hơn riêng, vì CHoCH tại khung neo là xác nhận đảo chiều mạnh hơn, đã sẵn dữ liệu).
      const chs = chAt.get(i);
      for (const z of supp) {
        if (i > z.i) {
          if (z.touched == null && k.low <= z.top && k.high >= z.bot) z.touched = i;
          if (z.touched != null && z.internal == null && chs && chs.some((e) => e.dir === 1)) z.internal = i;
        }
      }
      for (const z of res) {
        if (i > z.i) {
          if (z.touched == null && k.low <= z.top && k.high >= z.bot) z.touched = i;
          if (z.touched != null && z.internal == null && chs && chs.some((e) => e.dir === -1)) z.internal = i;
        }
      }
      const evs = evAt.get(i);
      if (evs) for (const e of evs) {
        const oi = poiOriginIdx(c, e.dir, e.of[0], i);
        if (oi == null) continue;
        const oc = c[oi], zone = { top: oc.high, bot: oc.low, i: oi, touched: null, internal: null };
        if (e.dir === 1) { if (!supp.some((z) => z.i === oi)) { supp.push(zone); if (supp.length > 30) supp.shift(); } }
        else if (e.dir === -1) { if (!res.some((z) => z.i === oi)) { res.push(zone); if (res.length > 30) res.shift(); } }
      }
      // snapshot: deep-copy (toàn trường đều nguyên thuỷ) để KHÔNG bị thay đổi ngược bởi mutation của cây sau (nhân quả)
      out[i] = { supp: supp.map((z) => ({ ...z })), res: res.map((z) => ({ ...z })) };
    }
    return out;
  }
  // điều kiện 1: vùng còn hiệu lực + chồng lấn (giữ nguyên hành vi cũ — dùng để so sánh thống kê có/không phân biệt Kiểu)
  function poiOverlap(lo, hi, side, state) {
    const list = side === 1 ? state.supp : state.res;
    return list.some((z) => lo <= z.top && hi >= z.bot);
  }
  // 18/12 (mục F, đúng luật Kiểu ①/②): vùng CHƯA từng bị khai thác → điều kiện 1 (còn hiệu lực + chồng lấn) là đủ (Kiểu①);
  // vùng ĐÃ bị khai thác → cần đã "tạo internal" (điều kiện 3, tức đã có cả 1+2+3) tại khung neo mới coi là sẵn sàng (Kiểu②).
  function poiActive(lo, hi, side, state) {
    const list = side === 1 ? state.supp : state.res;
    return list.some((z) => lo <= z.top && hi >= z.bot && (z.touched == null || z.internal != null));
  }
  // nơi gọi (fbSetups/breakSetups/sweepEarly) tự dựng htf = SMC.aggregate(nến có sẵn, sec) hoặc nến khung lớn đã cache,
  // rồi htfMs = SMC.structure(htf), htfMSE = SMC.mainStruct(htf, htfMs), htfPoi = SMC.poiZones(htf, htfMSE),
  // cuối cùng poiAt = SMC.poiLookup(htf, htfPoi, sec) để truyền vào opt.poiAt của engine. Nhân quả: chỉ dùng cây HTF đã ĐÓNG CỬA.
  function poiLookup(htf, htfPoi, sec) {
    return (t) => {
      let lo = 0, hi = htf.length - 1, ans = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (htf[mid].time + sec <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
      return ans >= 0 ? htfPoi[ans] : { supp: [], res: [] };
    };
  }

  // 23/12 — POI v2 cho khung neo (doc bildol-fb-dang-ky-poi-v2-23-12.md), khớp fbZ*/htfSw trong Bildol_SMC_FB.pine 12-23 AF.
  // Vùng OB (nến ngược màu cuối trước cú đẩy) + râu đỉnh/đáy; giữ mọi vùng còn hiệu lực; đã khai thác (26/12 21:52) = active rồi chạy đủ 1 nhịp (cặp đỉnh–đáy).
  function poiV2(h,o={}){const ms=structure(h,1.5),out=[],mx=o.max??99,L={d:[],s:[]};
   const add=(a,z)=>{if(!a.some(x=>x.i===z.i&&x.k===z.k)){a.push({...z,t:false,used:false,st:0,n:false});if(a.length>30)a.shift()}};
   for(let i=0;i<h.length;i++){const m=ms[i],k=h[i],p=h[i-1]||k,bf=k.close>p.high&&k.close>k.open,tf=k.close<p.low&&k.close<k.open;
    L.d=L.d.filter(z=>k.close>=z.bot);L.s=L.s.filter(z=>k.close<=z.top);
    for(const [a,g] of [[L.d,1],[L.s,-1]])for(const z of a){
     if(k.low<=z.top&&k.high>=z.bot)z.t=true;
     if(z.used){const mk=g===1?bf:tf,op=g===1?tf:bf;if(z.st===0&&z.t2&&mk)z.st=1;else if(z.st===1){if(mk)z.st=2;else if(op)z.st=0;}
       if(k.low<=z.top&&k.high>=z.bot)z.t2=true;
       if(z.st===2&&m.ev===2*g)z.n=true}
     else if(z.t){if(g===1?bf:tf)z.leg=true;else if((g===1?tf:bf)&&z.leg)z.used=true}}
    const ob=(ix,g)=>{for(let q=ix;q>=Math.max(0,ix-5);q--)if(g===1?h[q].close<h[q].open:h[q].close>h[q].open)return q;return ix};
    if(m.nBot&&m.oBot!=null){const q=ob(m.oBotI,1);add(L.d,{k:'ob',i:m.oBotI,bot:m.oBot,top:h[q].high})}
    if(m.nTop&&m.oTop!=null){const q=ob(m.oTopI,-1);add(L.s,{k:'ob',i:m.oTopI,top:m.oTop,bot:h[q].low})}
    if(m.tBot!=null||m.nBot){const q=m.tBot!=null?m.tBotI:m.oBotI;add(L.d,{k:'w',i:q,bot:h[q].low,top:Math.min(h[q].open,h[q].close)})}
    if(m.tTop!=null||m.nTop){const q=m.tTop!=null?m.tTopI:m.oTopI;add(L.s,{k:'w',i:q,top:h[q].high,bot:Math.max(h[q].open,h[q].close)})}
    L.d=L.d.filter(z=>k.close>=z.bot);L.s=L.s.filter(z=>k.close<=z.top);
    const cp=(a,g)=>a.map(z=>({top:z.top,bot:z.bot,ok:!z.used||z.n,t:z.used,k:z.k})).sort((x,y)=>g===1?y.top-x.top:x.bot-y.bot).slice(0,mx);
    out.push({d:cp(L.d,1),s:cp(L.s,-1)});}
   return out}
  // 24/12 10:07 (người dùng, 2 ca 23/12 11:45 và 20:45): đáy (đỉnh) TẠM đã hình thành đủ, giá đã hồi ≥ 50% nhịp tạo ra nó → nến ĐÓNG CỬA phá qua
  // cũng là cú phá Major để xét FB. CHỈ dùng cho FB: không đổi cấu trúc, không vẽ nhãn Major trên SMC-LIQ. Thay chốt 23/12 14:37 riêng cho FB.
  // Nhịp tạo ra đáy = từ đỉnh cao nhất kể từ lần gần nhất giá thấp hơn đáy đó; hồi = High cao nhất từ sau cây đáy tới trước cây phá.
  function tempBreaks(c, ms, MSE) {
    const out = [], ev = new Set(MSE.filter((e) => e.kind === "Major" || e.kind === "Minor").map((e) => e.i + "|" + e.dir));
    for (const s of [1, -1]) {
      const H = (i) => (s === 1 ? c[i].high : -c[i].low), Lo = (i) => (s === 1 ? c[i].low : -c[i].high), C = (i) => s * c[i].close; let A = [];
      for (let i = 1; i < c.length; i++) {
        const m = ms[i] || {}; let best = null;
        for (const x of A) if (C(i) < x.p) {
          let hi = -Infinity; for (let k = x.i + 1; k < i; k++) hi = Math.max(hi, H(k));
          const r = x.o > x.p ? (hi - x.p) / (x.o - x.p) : 0;
          if (r >= 0.5 && (!best || x.i > best.x.i)) best = { x, r };
        }
        A = A.filter((x) => C(i) >= x.p);
        if (best && !ev.has(i + "|" + -s)) out.push({ i, kind: "Major", dir: -s, p: s * best.x.p, from: best.x.i, pct: best.r, tmp: true });
        const f = s * m.fm, B = s === 1 ? m.tBot : m.tTop, bI = s === 1 ? m.tBotI : m.tTopI, T = s === 1 ? m.tTop : m.tBot, tI = s === 1 ? m.tTopI : m.tBotI;
        if (B != null && bI != null && (f === 2 || (f === -1 && T != null && bI < tI)) && !A.some((x) => x.i === bI)) {
          let o = -Infinity; for (let k = bI; k >= Math.max(0, bI - 400) && !(k < bI && Lo(k) < s * B); k--) o = Math.max(o, H(k));
          A.push({ p: s * B, i: bI, o }); if (A.length > 8) A.shift();
        }
      }
    }
    return out.sort((a, b) => a.i - b.i);
  }
  // 24/12 08:36 + 13:09 (người dùng chốt): đáy khung neo TẠO Ở DISCOUNT, chưa bị khung neo ĐÓNG CỬA phá → còn ưu tiên chờ Buy dù sau đó có nến tạo đỉnh;
  // đỉnh TẠO Ở PREMIUM, chưa bị phá → còn ưu tiên chờ Sell. Không bắt buộc nến xác nhận (o.needCf = true để bắt buộc).
  // Vị trí đáy/đỉnh đo theo vùng đỉnh–đáy còn hiệu lực ngay TRƯỚC nến tạo. Dựa vào đáy cũ thì đáy setup phải về OTE/Extreme (từ 0.618 trở về mốc 1).
  // Nến tạo gần nhất nằm sai phía vùng thì không mở chiều của nó khi phía kia đang còn ưu tiên. Trả (t, s, giá đáy/đỉnh setup) => s hoặc 0.
  function anchorHoldAt(h, sec, o = {}) {
    const st = [], A = { 1: null, "-1": null }, ms = structure(h, 1.5), oT = [], oB = []; let z = 0, rT = null, rB = null;
    const live = (x) => !!(x && x.ok && (!o.needCf || x.cf));
    for (let i = 0; i < h.length; i++) {
      const k = h[i], m = ms[i] || {}, f = i ? (isBF(h, i) ? 1 : isTF(h, i) ? -1 : 0) : 0;
      for (const s of [1, -1]) { const a = A[s]; if (a) { a.far = s === 1 ? Math.max(a.far, k.high) : Math.min(a.far, k.low); if (s === 1 ? k.close < a.ext : k.close > a.ext) A[s] = null; } }
      if (f) {
        if (z !== f) {
          let q0 = i; do { q0--; } while (q0 > 0 && i - q0 < 60 && !(f === 1 ? isBF(h, q0) : isTF(h, q0))); q0 = Math.max(q0, 0);
          let e = null, ei = i; for (let q = q0; q <= i; q++) { const v = f === 1 ? h[q].low : h[q].high; if (e == null || (f === 1 ? v <= e : v >= e)) { e = v; ei = q; } }
          let far = f === 1 ? h[ei].high : h[ei].low; for (let q = ei; q <= i; q++) far = f === 1 ? Math.max(far, h[q].high) : Math.min(far, h[q].low);
          const pos = rT != null && rB != null && rT > rB ? (e - rB) / (rT - rB) : null;
          A[f] = { ext: e, far, cf: false, pos, ok: pos == null || (f === 1 ? pos < 0.5 : pos >= 0.5) };
        } else if (A[f]) A[f].cf = true;
        z = f;
      }
      // vùng đỉnh–đáy còn hiệu lực (khớp FBBT.htfRange / htfSw Pine) — dùng cho nến SAU
      for (let j = oT.length - 1; j >= 0; j--) if (k.close > oT[j].p) oT.splice(j, 1);
      for (let j = oB.length - 1; j >= 0; j--) if (k.close < oB[j].p) oB.splice(j, 1);
      if (m.nTop && m.oTop != null && !oT.some((x) => x.i === m.oTopI)) oT.push({ p: m.oTop, i: m.oTopI });
      if (m.tTop != null && !oT.some((x) => x.i === m.tTopI)) oT.push({ p: m.tTop, i: m.tTopI });
      if (m.nBot && m.oBot != null && !oB.some((x) => x.i === m.oBotI)) oB.push({ p: m.oBot, i: m.oBotI });
      if (m.tBot != null && !oB.some((x) => x.i === m.tBotI)) oB.push({ p: m.tBot, i: m.tBotI });
      rT = oT.length ? oT[oT.length - 1].p : null; rB = oB.length ? oB[oB.length - 1].p : null;
      st.push({ z, 1: A[1] && { ...A[1] }, "-1": A[-1] && { ...A[-1] } });
    }
    const fn = (t, s, bot) => {
      let a = 0, b = h.length - 1, k = -1; while (a <= b) { const q = (a + b) >> 1; if (h[q].time + sec <= t) { k = q; a = q + 1; } else b = q - 1; }
      if (k < 0) return 0; const x = st[k], d = x[s];
      if (x.z === s && ((d && d.ok) || !live(x[-s]))) return s;
      if (!live(d)) return 0; const lv = d.far - 0.618 * (d.far - d.ext);
      return (s === 1 ? bot <= lv : bot >= lv) ? s : 0;
    };
    fn.st = st; return fn;
  }
  // 23/12 13:16 (người dùng): chiều nến tạo gần nhất ĐÃ ĐÓNG của khung neo tại t (1 tạo đáy, -1 tạo đỉnh, 0 chưa có). Khớp fbNT() Pine.
  // Dùng: opt.poiHard = (t, s, lo, hi) => formAt(t) === s && poiAt(t, s, lo, hi)
  function anchorFormAt(h, sec) {
    const f = []; let z = 0; for (let i = 0; i < h.length; i++) { if (isBF(h, i)) z = 1; else if (isTF(h, i)) z = -1; f.push(z); }
    return (t) => { let a = 0, b = h.length - 1, k = -1; while (a <= b) { const q = (a + b) >> 1; if (h[q].time + sec <= t) { k = q; a = q + 1; } else b = q - 1; } return k < 0 ? 0 : f[k]; };
  }
  // hàm lọc cho opt.poiHard của fbSetups: chỉ dùng nến khung neo ĐÃ ĐÓNG
  function poiV2At(h, Z, sec) {
    return (t, s, lo, hi) => {
      let a = 0, b = h.length - 1, k = -1; while (a <= b) { const q = (a + b) >> 1; if (h[q].time + sec <= t) { k = q; a = q + 1; } else b = q - 1; }
      return k >= 0 && (s === 1 ? Z[k].d : Z[k].s).some((z) => z.ok && lo <= z.top && hi >= z.bot);
    };
  }
  function analyze(c, h4c, sec, opt) {
    const res = { ms: [], events: [], sweeps: [], sweepsShow: [], forms: [], liqH: [], liqL: [], tl: null, orders: [], frame: null, struct: "", plan: [] };
    if (c.length < 10 || h4c.length < 10) return res;
    const EQT = opt.eqTol ?? 1.5, ms = structure(c, EQT), h4s = structure(h4c, EQT), L = liquidity(c, ms, opt), H = liquidity(h4c, h4s, opt);
    const cm = mirror(c), hm = mirror(h4c), msM = structure(cm, EQT), h4sM = structure(hm, EQT);
    const LM = liquidity(cm, msM, opt), HM = liquidity(hm, h4sM, opt);
    const down = setupsDown(c, ms, L, h4c, h4s, H, sec, opt);
    const up = setupsDown(cm, msM, LM, hm, h4sM, HM, sec, opt);
    const neg = (x) => (x == null ? null : -x);
    const flipO = (o) => ({ ...o, side: o.side === "BUY" ? "SELL" : "BUY", entry: -o.entry, sl: -o.sl, tp1: neg(o.tp1), tp2: neg(o.tp2), tp3: neg(o.tp3), why: o.why.replace(/(\d+\.\d+)/g, (x) => (-parseFloat(x)).toFixed(2)).replace(/-/g, "").replace(/đáy/g, "§").replace(/đỉnh/g, "đáy").replace(/§/g, "đỉnh").replace(/IMB (\d)/, "IMB $1"), up: true });
    res.orders = [...down.orders, ...up.orders.map(flipO), ...(opt.kb4 && opt.tfSec === 900 ? kb4(c, ms, h4c, h4s, sec, opt) : [])].sort((a, b) => a.created - b.created);
    const f = (x) => (x == null || !isFinite(x) ? "—" : x.toFixed(2));
    for (const o of res.orders) {
      const name = `CL${o.cl}-KB${o.kb}`, kind = o.cl === 1 ? (o.side === "BUY" ? "Buy hồi" : "Sell hồi") : (o.side === "SELL" ? "Sell thuận" : "Buy thuận");
      o.name = name;
      o.txt = `[SMC] ${name} ${kind} ${o.kb === 2 ? "confirm" : "risk"}${o.kb === 3 ? " (dự phòng)" : ""} · ${o.why}`;
      o.time = c[o.created].time; o.i = o.created; o.type2 = o.type;
    }
    // sự kiện cấu trúc + thanh khoản (dữ liệu thật) để vẽ
    // BOS/CHoCH: cấu trúc CHÍNH theo OF (Major/Minor/False ChoCH/CHoCH) — mainStruct() ở trên, luật chốt 20/11 (phải khớp Pine)
    const MSE = mainStruct(c, ms, EQT);
    for (let i = 1, q = 0; i < c.length; i++) {
      const m = ms[i];
      if (m.nTop) res.events.push({ i: m.oTopI, kind: m.topHH ? "HH" : "LH", p: m.oTop, side: "top" });
      if (m.nBot) res.events.push({ i: m.oBotI, kind: m.botHL ? "HL" : "LL", p: m.oBot, side: "bot" });
      while (q < MSE.length && MSE[q].i <= i) res.events.push(MSE[q++]);
      if (L.sw[i]) { if (L.sw[i].bear) res.sweeps.push({ i, side: "top", txt: L.sw[i].bear.join(" + ") }); if (L.sw[i].bull) res.sweeps.push({ i, side: "bot", txt: L.sw[i].bull.join(" + ") }); }
      // nhãn ✕ để VẼ (20/11): bỏ loại "gần nhất" (đỉnh/đáy tạm), thay bằng quét đáy/đỉnh minor; EQH/EQL, trendline giữ nguyên.
      // res.sweeps (dữ liệu gốc) không đổi vì KB2/HEDGE đang dùng.
      for (const side of ["top", "bot"]) {
        const raw = L.sw[i] ? (side === "top" ? L.sw[i].bear : L.sw[i].bull) || [] : [];
        // 17/12 (người dùng, ca Gold M15 TVC 02/12 10:15): quét $ đỉnh/đáy GẦN NHẤT (cả tạm) cũng vẽ ✕$ + đường $ tới cây quét
        const t = [...MSE.sweeps.filter((w) => w.i === i && w.side === side).map((w) => w.txt), ...raw];
        if (t.length) {
          // mức sâu nhất của cú quét ($ và EQH/EQL có giá; trendline không) — để ẩn nhãn khi mức bị phá (20/11 21:14)
          const lv = t.filter((x) => !/trendline/.test(x)).map((x) => parseFloat((x.match(/([\d.]+)\s*$/) || [])[1])).filter((x) => isFinite(x));
          const tlp = L.sw[i] && t.some((x) => /trendline/.test(x)) ? (side === "top" ? L.sw[i].bearTl : L.sw[i].bullTl) : null;
          const eq = L.sw[i] ? (side === "top" ? L.sw[i].bearEq : L.sw[i].bullEq) : null; // 16/12 (a): đường EQH/EQL đã quét, dừng ở cây quét
          const nr = L.sw[i] ? (side === "top" ? L.sw[i].bearNr : L.sw[i].bullNr) : null;
          res.sweepsShow.push({ i, side, txt: t.join(" + "), lvl: lv.length ? (side === "top" ? Math.max(...lv) : Math.min(...lv)) : null, tl: tlp && tlp.b.i > tlp.a.i ? tlp : null, eq, nr });
        }
      }
    }
    // 20/11 21:14 (người dùng): mức đã bị giá ĐÓNG CỬA phá qua sau cú quét → cú quét hết giá trị → ẩn nhãn ✕ (chỉ $/EQH/EQL; TL giữ)
    // 21:18: cả ✕TL — trendline bị phá khi giá đóng cửa vượt giá trị kéo dài của nó; nhãn gộp chỉ ẩn khi MỌI phần đều đã bị phá
    res.sweepsShow = res.sweepsShow.filter((w) => {
      if (w.lvl == null && !w.tl) return true;
      const up = w.side === "top", k = w.tl ? (w.tl.b.p - w.tl.a.p) / (w.tl.b.i - w.tl.a.i) : 0;
      for (let j = w.i + 1; j < c.length; j++) {
        const brL = w.lvl == null || (up ? c[j].close > w.lvl : c[j].close < w.lvl);
        const tv = w.tl ? w.tl.b.p + k * (j - w.tl.b.i) : null, brT = !w.tl || (up ? c[j].close > tv : c[j].close < tv);
        if (brL && brT) return false;
      }
      return true;
    });
    if (opt.tfSec === 300 || opt.tfSec === 900) res.kb4 = kb4Setup(c, ms, h4c, sec, opt);
    if (res.kb4 && res.kb4.side && !res.kb4.noise) { const sg0 = res.kb4.side === "BUY" ? 1 : -1; res.kb4.more = kb4More(c, ms, sg0, opt, res.kb4.hi != null ? res.kb4 : null); }
    if (opt.tfSec === 900) res.kb8 = kb8Setup(c, ms, opt);
    res.re = reEntry(c, L, MSE.dir, { tfSec: opt.tfSec, slBuf: opt.slBuf });
    res.ms = ms; res.liqH = L.liqH; res.liqL = L.liqL; res.tl = L.tl; res.tlB = L.tlB; res.forms = formMarks(c, ms);
    // chỉ hiển thị: nến quét mức H4 cũ khi đang xem H4 (không tạo lệnh)
    if (sec === opt.tfSec) {
      const O = oldLevels(c, ms);
      res.oldSweeps = [];
      O.sw.forEach((x, i) => { if (!x) return; for (const q of x.bear || []) res.oldSweeps.push({ i, from: q.i, p: q.p, side: "top" }); for (const q of x.bull || []) res.oldSweeps.push({ i, from: q.i, p: q.p, side: "bot" }); });
    }
    // khung đang hoạt động: H4 giảm (down) hoặc H4 tăng (up, quy đổi về giá thật)
    const hk = closedIdx(h4c, sec, c[c.length - 1].time), hs = hk >= 0 ? h4s[hk] : null, m = ms[ms.length - 1];
    const T = (i) => (i == null ? null : h4c[i].time);
    if (hs && hs.trend === -1 && down.fin && down.fin.active) {
      const F = down.fin;
      res.frame = { dir: -1, hi: F.hi, lo: F.lo, fib05: F.fib05, ote: F.ote, hiT: T(F.hiI), cl1: F.h4Bot, cl2: F.h4TopAgain, rev1: F.rev1, rev2: F.rev2, z1: F.z1, z2: F.z2 };
    } else if (hs && hs.trend === 1 && up.fin && up.fin.active) {
      const F = up.fin;
      res.frame = { dir: 1, hi: -F.lo, lo: -F.hi, fib05: -F.fib05, ote: [-F.ote[1], -F.ote[0]], hiT: T(F.hiI), cl1: F.h4Bot, cl2: F.h4TopAgain, rev1: F.rev1, rev2: F.rev2,
        z1: F.z1 && { hi: -F.z1.lo, bot: -F.z1.top, ote: [-F.z1.ote[1], -F.z1.ote[0]], from: F.z1.from }, z2: F.z2 && { lo: -F.z2.hi, top: -F.z2.bot, ote: [-F.z2.ote[1], -F.z2.ote[0]], from: F.z2.from } };
    }
    const fr = res.frame;
    res.struct = `H4 ${hs ? (hs.trend === 1 ? "▲ tăng" : hs.trend === -1 ? "▼ giảm" : "—") : "—"} · ${opt.tfName} ${m.trend === 1 ? "▲" : m.trend === -1 ? "▼" : "—"}`;
    const live = res.orders.filter((o) => o.status === "pending" || o.status === "open");
    const desc = (o) => `${o.name} ${o.side} ${o.status === "pending" ? "LIMIT" : "đang chạy"} ${f(o.entry)} · SL ${f(o.sl)} · TP1 ${f(o.tp1)}${o.tpNote || ""}`;
    if (!fr) res.plan = ["Chưa đủ cấu trúc H4"];
    else if (fr.dir === -1) {
      const l1 = live.filter((o) => o.cl === 1), l2 = live.filter((o) => o.cl === 2);
      res.plan = [
        "CL1 Buy hồi: " + (l1.length ? l1.map(desc).join(" | ") : !fr.cl1 ? "chờ H4 đóng nến tạo đáy" : fr.rev1 ? `KB2 chờ hồi về ${f(fr.z1.lo)}–${f(fr.z1.top)} + quét/FVG` : `chờ nến quét H4 (KB1/KB3) hoặc ${opt.tfName} CHoCH▲ (KB2)`),
        "CL2 Sell thuận: " + (l2.length ? l2.map(desc).join(" | ") : `Premium > ${f(fr.fib05)} · OTE ${f(fr.ote[0])}–${f(fr.ote[1])} · Extreme → ${f(fr.hi)}` + (fr.cl2 ? (fr.rev2 ? ` · KB2 chờ hồi lên ${f(fr.z2.bot)}–${f(fr.z2.hi)}` : ` · H4 đã tạo đỉnh tạm, chờ ${opt.tfName} CHoCH▼`) : " · chờ H4 đóng nến tạo đỉnh tạm")),
      ];
    } else {
      const l1 = live.filter((o) => o.cl === 1), l2 = live.filter((o) => o.cl === 2);
      res.plan = [
        "CL1 Sell hồi: " + (l1.length ? l1.map(desc).join(" | ") : !fr.cl1 ? "chờ H4 đóng nến tạo đỉnh" : fr.rev1 ? `KB2 chờ hồi lên ${f(fr.z1.bot)}–${f(fr.z1.hi)} + quét/FVG` : `chờ nến quét H4 (KB1/KB3) hoặc ${opt.tfName} CHoCH▼ (KB2)`),
        "CL2 Buy thuận: " + (l2.length ? l2.map(desc).join(" | ") : `Discount < ${f(fr.fib05)} · OTE ${f(fr.ote[0])}–${f(fr.ote[1])} · Extreme → ${f(fr.lo)}` + (fr.cl2 ? (fr.rev2 ? ` · KB2 chờ hồi về ${f(fr.z2.lo)}–${f(fr.z2.top)}` : ` · H4 đã tạo đáy tạm, chờ ${opt.tfName} CHoCH▲`) : " · chờ H4 đóng nến tạo đáy tạm")),
      ];
    }
    return res;
  }

  // ───── Giờ giao dịch FXCM XAUUSD (để nến Binance 24/7 khớp nến TradingView) ─────
  // Phiên: Chủ nhật 18:00 → Thứ 6 17:00 giờ New York, nghỉ hằng ngày 17:00–18:00. Nến H4/D1 neo theo 18:00 New York.
  function nyOffset(t) { // giây, -4h (EDT) hoặc -5h (EST); DST Mỹ: CN thứ 2 tháng 3 02:00 → CN đầu tiên tháng 11 02:00
    const y = new Date(t * 1000).getUTCFullYear();
    const nthSun = (m, n) => { const d = new Date(Date.UTC(y, m, 1)); const first = (7 - d.getUTCDay()) % 7 + 1; return Date.UTC(y, m, first + 7 * (n - 1)) / 1000; };
    const start = nthSun(2, 2) + 7 * 3600, end = nthSun(10, 1) + 6 * 3600; // 02:00 EST = 07:00 UTC; 02:00 EDT = 06:00 UTC
    return t >= start && t < end ? -4 * 3600 : -5 * 3600;
  }
  // 14/11: mã chạy 24/7 (BTC) -> không lọc giờ FXCM, nến H4/D1 neo 00:00 UTC (như TradingView Bitstamp/Binance)
  let H24 = false;
  const setH24 = (v) => { H24 = !!v; };
  function fxOpen(t) { // nến mở lúc t (giây) có nằm trong giờ FXCM mở cửa không
    if (H24) return true;
    const L = t + nyOffset(t), d = new Date(L * 1000), wd = d.getUTCDay(), h = d.getUTCHours();
    if (h === 17) return false;                       // nghỉ hằng ngày 17:00–18:00
    if (wd === 6) return false;                       // thứ 7
    if (wd === 5 && h >= 17) return false;            // tối thứ 6
    if (wd === 0 && h < 18) return false;             // chủ nhật trước 18:00
    return true;
  }
  const mod = (a, m) => ((a % m) + m) % m;
  const bucketOf = (t, sec) => (H24 ? t - mod(t, sec) : t - mod(t + nyOffset(t) - 18 * 3600, sec)); // nến H4/D1 neo 18:00 New York
  // gộp nến nhỏ (đã lọc giờ mở cửa) thành nến khung lớn theo giờ FXCM
  function aggregate(rows, sec) {
    const out = [];
    for (const k of rows) {
      const t = bucketOf(k.time, sec), last = out[out.length - 1];
      if (last && last.time === t) { last.high = Math.max(last.high, k.high); last.low = Math.min(last.low, k.low); last.close = k.close; last.vol += k.vol || 0; last.delta += k.delta || 0; }
      else out.push({ time: t, open: k.open, high: k.high, low: k.low, close: k.close, vol: k.vol || 0, delta: k.delta || 0 });
    }
    return out;
  }
  // mốc bắt đầu tính cấu trúc khung chart (giây) — CÙNG công thức với Pine: 00:00 giờ VN của (hôm nay − ceil(nBars × tf × 1.4 / 1 ngày)), không sớm hơn mốc H4
  function ltfStart(nowSec, tfSec, nBars, h4From) {
    const day = 86400, tz = 7 * 3600, d0 = Math.floor((nowSec + tz) / day) * day - tz;
    return Math.max(d0 - Math.ceil((nBars * tfSec * 1.4) / day) * day, h4From);
  }

  return { tempBreaks, anchorHoldAt, anchorFormAt, poiV2, poiV2At, fbSetups, breakSetups, sweepEarly, reEntry, kb8Setup, h4Noise, structure, mainStruct, poiZones, poiOverlap, poiActive, poiLookup, liquidity, oldLevels, kb1v3, kb1v3Fill, kb4, kb4Setup, formMarks, analyze, htfAt, closedIdx, fxOpen, bucketOf, aggregate, ltfStart, nyOffset, setH24 };
})();
if (typeof module !== "undefined") module.exports = SMC;
