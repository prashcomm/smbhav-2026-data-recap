// Phone layout for the heatmaps. Below 600px the hour-by-row matrix becomes:
//  1) a floor "pulse": one bar per hour; tapping an hour re-ranks the list below by that hour
//  2) a ranked list: each row has a data bar, its total and a one-line heat strip of its day,
//     with the busiest hour outlined (sparkline-style small multiples)
// Rating matrices (o.stack) become 100% stacked bars instead.
window.SM.HEAT_BP = 600;
window.SM.hmWatch = function (el, o) {
  el._hmO = o;
  el._hmMode = el.clientWidth && el.clientWidth < window.SM.HEAT_BP ? 'm' : 'd';
  if (el._hmRO || !window.ResizeObserver) return;
  el._hmRO = new ResizeObserver(() => {
    const w = el.clientWidth; if (!w) return;
    const m = w < window.SM.HEAT_BP ? 'm' : 'd';
    if (m !== el._hmMode) window.SM.heat2(el, el._hmO);
  });
  el._hmRO.observe(el);
};
window.SM.hmEl = function (t, c, x) { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
window.SM.hmInk = function (c) { const k = d3.color(c).rgb(); return (0.299 * k.r + 0.587 * k.g + 0.114 * k.b) > 150 ? '#131921' : '#FFFFFF'; };

window.SM.heatList = function (el, o, ramp) {
  const S = window.SM, f0 = S.f0, mk = S.hmEl, n = o.cols.length, top = o.mobileTop || 10;
  el.replaceChildren();
  const g = (r, c) => o.get(r.key, c) || 0;
  const max = d3.max(o.rows, (r) => d3.max(o.cols, (c) => g(r, c))) || 1;
  const color = d3.scaleSequentialSqrt(d3.interpolateRgbBasis(ramp)).domain([0, max]);
  const sums = o.cols.map((c) => d3.sum(o.rows, (r) => g(r, c)));
  const sel = Number.isInteger(el._hmSel) && el._hmSel < n ? el._hmSel : null;
  const unit = o.unit || 'visits';
  const redraw = () => S.heatList(el, o, ramp);
  const pick = (i) => { el._hmSel = i === sel ? null : i; redraw(); };
  const wrap = mk('div', 'hm-m');
  wrap.style.setProperty('--n', n);
  ramp.forEach((c, i) => wrap.style.setProperty('--hm-' + i, c));

  const head = mk('div', 'hm-head');
  head.append(mk('span', 'hm-k', (o.colTotals || 'All') + ' by hour'), mk('span', 'hm-hint', 'Tap an hour to rank it'));
  const pulse = mk('div', 'hm-pulse' + (sel != null ? ' has' : ''));
  pulse.setAttribute('role', 'group'); pulse.setAttribute('aria-label', 'Pick an hour');
  const smax = d3.max(sums) || 1, speak = sums.indexOf(smax);
  o.cols.forEach((c, i) => {
    const b = mk('button', 'hm-pb' + (i === sel ? ' on' : ''));
    b.type = 'button'; b.setAttribute('aria-pressed', String(i === sel));
    b.setAttribute('aria-label', o.colLong(c) + ': ' + f0(sums[i]) + ' ' + unit);
    const showV = i === sel || (sel == null && i === speak);
    const pw = mk('span', 'hm-pw'), bar = mk('span', 'hm-pbar');
    bar.style.height = Math.max(3, sums[i] / smax * 100) + '%';
    if (sel == null && i === speak) bar.style.background = 'var(--hm-4)';
    pw.append(bar);
    b.append(mk('span', 'hm-pv', showV ? S.fK(sums[i]) : ''), pw, mk('span', 'hm-pl', o.colLabel(c, false)));
    b.addEventListener('click', () => pick(i));
    pulse.append(b);
  });

  const cap = mk('div', 'hm-cap');
  cap.append(mk('span', null, sel == null
    ? 'Ranked by ' + unit + ' across the whole day'
    : f0(sums[sel]) + ' ' + unit + ' in ' + o.colLong(o.cols[sel]) + ', ranked'));
  if (sel != null) { const rb = mk('button', 'hm-reset', 'Whole day'); rb.type = 'button'; rb.addEventListener('click', () => pick(sel)); cap.append(rb); }

  const val = (r) => (sel == null ? (o.totalValue ? o.totalValue(r) : d3.sum(o.cols, (c) => g(r, c))) : g(r, o.cols[sel]));
  const sorted = o.rows.slice().sort((a, b) => val(b) - val(a));
  const vmax = val(sorted[0]) || 1;
  const list = mk('ol', 'hm-list');
  sorted.slice(0, el._hmAll ? sorted.length : top).forEach((r, ri) => {
    const v = val(r), li = mk('li', 'hm-row' + (v ? '' : ' z'));
    const t = mk('div', 'hm-top'); t.style.setProperty('--w', (v / vmax * 100) + '%');
    t.append(mk('span', 'hm-rk', String(ri + 1)), mk('span', 'hm-lab', r.label), mk('span', 'hm-val', f0(v)));
    const rowMax = d3.max(o.cols, (c) => g(r, c)), pIdx = rowMax ? o.cols.findIndex((c) => g(r, c) === rowMax) : -1;
    const strip = mk('div', 'hm-strip');
    o.cols.forEach((c, ci) => {
      const cv = g(r, c), s = mk('span', 'hm-c' + (ci === sel ? ' on' : '') + (ci === pIdx ? ' pk' : ''));
      if (cv) s.style.background = color(cv);
      s.title = o.colLong(c) + ': ' + f0(cv) + ' ' + unit;
      s.addEventListener('click', () => pick(ci));
      strip.append(s);
    });
    const bot = mk('div', 'hm-bot');
    bot.append(strip, mk('span', 'hm-peak', pIdx >= 0 ? 'Peak ' + o.colLabel(o.cols[pIdx], true) : ''));
    li.append(t, bot); list.append(li);
  });

  const leg = mk('div', 'hm-leg');
  const sw = mk('i', 'hm-grad'); sw.style.background = 'linear-gradient(90deg,' + ramp.join(',') + ')';
  const pk = mk('i', 'hm-pkk');
  leg.append('Each strip runs ' + o.colLabel(o.cols[0], true) + ' → ' + o.colLabel(o.cols[n - 1], true) + '. ', sw, ' fewer → more ', pk, ' busiest hour');

  wrap.append(head, pulse, cap, leg, list);
  if (sorted.length > top) {
    const mb = mk('button', 'hm-more', el._hmAll ? 'Show top ' + top : 'Show all ' + sorted.length);
    mb.type = 'button'; mb.addEventListener('click', () => { el._hmAll = !el._hmAll; redraw(); });
    wrap.append(mb);
  }
  el.append(wrap);
};

window.SM.heatStack = function (el, o, ramp) {
  const S = window.SM, mk = S.hmEl;
  el.replaceChildren();
  const wrap = mk('div', 'hm-m');
  const fmt = (v) => (o.cellText ? o.cellText(v) : S.f0(v));
  const colr = (ci) => ramp[Math.min(ramp.length - 1, ci + ramp.length - o.cols.length)];
  const leg = mk('div', 'hm-sleg');
  o.cols.forEach((c, ci) => { const s = mk('span'), i = mk('i'); i.style.background = colr(ci); s.append(i, o.colLong(c)); leg.append(s); });
  wrap.append(leg);
  o.rows.forEach((r) => {
    const vals = o.cols.map((c) => o.get(r.key, c) || 0), tot = d3.sum(vals) || 1;
    const row = mk('div', 'hm-srow'), t = mk('div', 'hm-top2');
    t.append(mk('span', 'hm-lab', r.label), mk('span', 'hm-val', r.total));
    const bar = mk('div', 'hm-sbar');
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', r.label + ': ' + o.cols.map((c, ci) => o.colLong(c) + ' ' + fmt(vals[ci])).join(', '));
    vals.forEach((v, ci) => {
      if (!v) return;
      const p = v / tot * 100, s = mk('span', null, p >= 9 ? fmt(v) : ''), col = colr(ci);
      s.style.width = p + '%'; s.style.background = col; s.style.color = S.hmInk(col);
      s.title = o.colLong(o.cols[ci]) + ': ' + fmt(v);
      bar.append(s);
    });
    row.append(t, bar); wrap.append(row);
  });
  el.append(wrap);
};
