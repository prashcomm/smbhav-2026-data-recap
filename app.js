/* Chart helpers and every chart on the page. Data comes from data/*.json via dash-shim.js. */
window.SM = (function () {
  const C = { orange: '#FF9900', orangeD: '#E47911', ink: 'var(--az-ink)', teal: '#007185', yellow: '#FEBD69', blue: '#146EB4', green: '#067D62', red: '#CC0C39' };
  const SERIES = [C.orange, '#232F3E', C.teal, C.yellow, C.blue, C.green];
  const f0 = d3.format(','), fK = (v) => (v >= 1000 ? d3.format('.2~s')(v).replace('k', 'K') : f0(v));
  function st(id) { return dash.data(id).status; }
  function rows(id) { const d = dash.data(id); return d.status === 'ok' && Array.isArray(d.data) ? d.data : null; }
  function wait(el, ids) {
    const s = ids.map(st);
    if (s.every((x) => x !== 'loading')) el.classList.remove('dash-skeleton');
    el.replaceChildren();
    const p = document.createElement('div'); p.className = 'sm-empty';
    p.textContent = s.includes('error') ? 'This chart could not load.' : '—';
    el.append(p);
  }
  function tip(el) {
    const t = document.createElement('div'); t.className = 'sm-tip'; el.append(t);
    return {
      show(lines, ev) {
        t.replaceChildren();
        lines.forEach((l, i) => { const e = document.createElement(i ? 'span' : 'b'); e.textContent = l; t.append(e); });
        t.style.display = 'block';
        const r = el.getBoundingClientRect();
        let x = ev.clientX - r.left + 12, y = ev.clientY - r.top + 12;
        const w = t.offsetWidth, h = t.offsetHeight;
        if (x + w > el.clientWidth) x = Math.max(0, ev.clientX - r.left - w - 12);
        if (y + h > el.clientHeight + 40) y = ev.clientY - r.top - h - 12;
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.style.display = 'none'; }
    };
  }
  function hbar(el, data, o) {
    el.replaceChildren();
    const max = o.max || d3.max(data, o.value) || 1;
    const wrap = document.createElement('div'); wrap.className = 'sm-hbar';
    wrap.setAttribute('role', 'img'); wrap.setAttribute('aria-label', o.aria);
    const tp = tip(el);
    data.forEach((d, i) => {
      const r = document.createElement('div'); r.className = 'sm-hrow';
      const l = document.createElement('div'); l.className = 'sm-hl'; l.textContent = o.label(d);
      const t = document.createElement('div'); t.className = 'sm-ht';
      const f = document.createElement('div'); f.className = 'sm-hf';
      f.style.width = (o.value(d) / max * 100) + '%'; f.style.background = o.color ? o.color(d, i) : C.orange;
      t.append(f);
      const v = document.createElement('div'); v.className = 'sm-hv'; v.textContent = o.fmt ? o.fmt(d) : f0(o.value(d));
      r.append(l, t, v);
      r.addEventListener('pointermove', (ev) => tp.show([o.label(d), o.tip ? o.tip(d) : v.textContent], ev));
      r.addEventListener('pointerleave', () => tp.hide());
      wrap.append(r);
    });
    el.append(wrap);
  }
  function hour(h) { return h === 12 ? '12p' : h < 12 ? h + 'a' : (h - 12) + 'p'; }
  function hourLong(h) { return (h % 12 || 12) + ' ' + (h < 12 ? 'AM' : 'PM') + '–' + ((h + 1) % 12 || 12) + ' ' + (h + 1 < 12 ? 'AM' : 'PM'); }
  // vertical bars with optional line on a right axis
  function cols(el, data, o) {
    el.replaceChildren();
    const W = Math.max(260, el.clientWidth), H = o.height || 200;
    const m = { t: 14, r: o.line ? 44 : 6, b: 24, l: 38 };
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
    const x = d3.scaleBand().domain(data.map(o.x)).range([m.l, W - m.r]).padding(o.pad ?? 0.18);
    const y = d3.scaleLinear().domain([0, d3.max(data, o.y) || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(fK))
      .call((g) => g.select('.domain').remove()).call((g) => g.selectAll('.tick line').style('stroke', 'var(--cds-chart-grid)'));
    const n = data.length, step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - m.l - m.r) / (o.tickW || 56)))));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickSize(0).tickPadding(8).tickValues(data.map(o.x).filter((v, i) => i % step === 0)).tickFormat(o.xfmt || ((v) => v)))
      .call((g) => g.select('.domain').style('stroke', 'var(--cds-chart-axis)'));
    svg.append('g').selectAll('rect').data(data).join('rect').attr('x', (d) => x(o.x(d))).attr('width', x.bandwidth())
      .attr('y', (d) => y(o.y(d))).attr('height', (d) => y(0) - y(o.y(d))).attr('rx', Math.min(3, x.bandwidth() / 3))
      .style('fill', (d) => (o.color ? o.color(d) : C.orange));
    if (o.labels && x.bandwidth() > 26) {
      svg.append('g').selectAll('text').data(data).join('text').attr('x', (d) => x(o.x(d)) + x.bandwidth() / 2).attr('y', (d) => y(o.y(d)) - 4)
        .attr('text-anchor', 'middle').style('fill', 'var(--color-fg)').style('font-weight', '700').style('font-variant-numeric', 'tabular-nums').text((d) => f0(o.y(d)));
    }
    if (o.line) {
      const y2 = d3.scaleLinear().domain([0, d3.max(data, o.line) || 1]).nice().range([H - m.b, m.t]);
      svg.append('g').attr('transform', `translate(${W - m.r},0)`).call(d3.axisRight(y2).ticks(4).tickSize(0).tickPadding(6).tickFormat(fK))
        .call((g) => g.select('.domain').remove());
      svg.append('path').datum(data).attr('fill', 'none').style('stroke', 'var(--color-fg)').attr('stroke-width', 2)
        .attr('d', d3.line().x((d) => x(o.x(d)) + x.bandwidth() / 2).y((d) => y2(o.line(d))));
    }
    const tp = tip(el);
    svg.append('g').selectAll('rect').data(data).join('rect').attr('x', (d) => x(o.x(d)) - x.step() * x.paddingInner() / 2)
      .attr('width', x.step()).attr('y', m.t).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointermove', (ev, d) => tp.show(o.tip(d), ev)).on('pointerleave', () => tp.hide());
  }
  return { C, SERIES, f0, fK, st, rows, wait, tip, hbar, cols, hour, hourLong };
})();

// Readable heatmap: graded colour scale, values in every cell, row and column highlight on hover,
// mini bars beside row totals, optional column totals and a colour legend.
window.SM.heat2 = function (el, o) {
  const S = window.SM, f0 = S.f0;
  const SCHEMES = {
    orange: ['#FFF6EA', '#FFE0B8', '#FFC37A', '#FF9F2E', '#E47911', '#9C4E00'],
    teal: ['#EAF6F6', '#BFE3E3', '#82C8CB', '#3FA3AA', '#007185', '#00434F']
  };
  const ramp = SCHEMES[o.scheme || 'orange'];
  S.hmWatch(el, o);
  if (el._hmMode === 'm') return o.stack ? S.heatStack(el, o, ramp) : S.heatList(el, o, ramp);
  el.replaceChildren();
  const W = Math.max(300, el.clientWidth);
  const n = o.cols.length, totW = o.totalLabel ? 96 : 0;
  const top = 34, ch = o.rowH || 30, gap = 14, footH = o.colTotals ? 40 : 0, legH = 44;
  const uid = 'hg' + Math.random().toString(36).slice(2, 8);
  const svg = d3.select(el).append('svg').attr('width', W).attr('role', 'img').attr('aria-label', o.aria)
    .style('font-family', 'var(--sm-font)');
  const lab = svg.append('g').selectAll('text').data(o.rows).join('text')
    .attr('dominant-baseline', 'middle').attr('x', 0).attr('y', (d, i) => top + i * ch + (ch - 3) / 2)
    .style('font-size', '12.5px').style('fill', 'var(--color-fg)').text((d) => d.label);
  const maxL = Math.min(W * 0.34, 240);
  lab.each(function () { let s = this.textContent; while (this.getComputedTextLength() > maxL && s.length > 4) { s = s.slice(0, -2); this.textContent = s + '…'; } });
  const lw = Math.min(maxL, d3.max(lab.nodes(), (nd) => nd.getComputedTextLength()) || 60);
  const x0 = lw + gap, cw = Math.max(14, (W - x0 - totW - 10) / n), wide = cw >= 46;
  const H = top + o.rows.length * ch + footH + legH;
  svg.attr('height', H);
  const vals = [];
  o.rows.forEach((r) => o.cols.forEach((c) => vals.push(o.get(r.key, c) || 0)));
  const max = d3.max(vals) || 1;
  const color = d3.scaleSequentialSqrt(d3.interpolateRgbBasis(ramp)).domain([0, max]);
  const ink = (c) => { const k = d3.color(c).rgb(); return (0.299 * k.r + 0.587 * k.g + 0.114 * k.b) > 150 ? '#131921' : '#FFFFFF'; };
  const short = (v) => (v >= 1000 ? d3.format('.1f')(v / 1000).replace(/\.0$/, '') + 'K' : String(v));
  const bandR = svg.append('rect').attr('x', 0).attr('height', ch).attr('width', W).attr('rx', 6)
    .style('fill', 'var(--color-border-line)').style('opacity', 0);
  const bandC = svg.append('rect').attr('y', top - 26).attr('width', cw).attr('height', o.rows.length * ch + 26 + footH).attr('rx', 6)
    .style('fill', 'var(--color-border-line)').style('opacity', 0);
  lab.raise();
  const colLab = svg.append('g').selectAll('text').data(o.cols).join('text').attr('text-anchor', 'middle')
    .attr('x', (c, i) => x0 + i * cw + (cw - 3) / 2).attr('y', 14)
    .style('font-size', '11.5px').style('font-weight', '600').style('fill', 'var(--color-fg-muted)')
    .text((c, i) => (!wide && cw < 24 && i % 2 ? '' : o.colLabel(c, wide)));
  const tp = S.tip(el);
  const g = svg.append('g');
  const fs = cw >= 38 ? '12px' : cw >= 26 ? '10.5px' : '9px';
  o.rows.forEach((r, ri) => {
    const y = top + ri * ch;
    const rowMax = d3.max(o.cols, (cc) => o.get(r.key, cc) || 0);
    o.cols.forEach((c, ci) => {
      const v = o.get(r.key, c) || 0, x = x0 + ci * cw;
      const fill = v ? color(v) : 'none';
      g.append('rect').attr('x', x).attr('y', y).attr('width', cw - 3).attr('height', ch - 3).attr('rx', 4)
        .style('fill', v ? fill : 'var(--color-border-line)').style('fill-opacity', v ? 1 : 0.25);
      if (v && o.peak && v === rowMax) {
        g.append('rect').attr('x', x - 0.5).attr('y', y - 0.5).attr('width', cw - 2).attr('height', ch - 2).attr('rx', 4.5)
          .style('fill', 'none').style('stroke', 'var(--color-fg)').style('stroke-width', 2);
        g.append('rect').attr('x', x + 1.5).attr('y', y + 1.5).attr('width', cw - 6).attr('height', ch - 6).attr('rx', 3)
          .style('fill', 'none').style('stroke', '#FFFFFF').style('stroke-opacity', 0.85).style('stroke-width', 1);
      }
      if (v && cw >= 20) {
        g.append('text').attr('x', x + (cw - 3) / 2).attr('y', y + (ch - 3) / 2).attr('text-anchor', 'middle').attr('dominant-baseline', 'central')
          .style('font-size', fs).style('font-weight', v === rowMax ? '700' : '500').style('font-variant-numeric', 'tabular-nums')
          .style('fill', ink(fill)).style('pointer-events', 'none').text(o.cellText ? o.cellText(v) : (cw >= 34 ? f0(v) : short(v)));
      }
      g.append('rect').attr('x', x).attr('y', y).attr('width', cw).attr('height', ch).style('fill', 'transparent').style('cursor', 'crosshair')
        .on('pointermove', (ev) => {
          bandR.attr('y', y - 1).style('opacity', 0.35); bandC.attr('x', x - 1.5).style('opacity', 0.35);
          lab.style('font-weight', (d, i) => (i === ri ? '700' : '400'));
          colLab.style('fill', (d, i) => (i === ci ? 'var(--color-fg)' : 'var(--color-fg-muted)'));
          tp.show([r.label, o.colLong(c), o.tipText(v, r, c)], ev);
        })
        .on('pointerleave', () => {
          bandR.style('opacity', 0); bandC.style('opacity', 0);
          lab.style('font-weight', '400'); colLab.style('fill', 'var(--color-fg-muted)'); tp.hide();
        });
    });
    if (o.totalLabel) {
      const tx = W - totW + 8;
      if (o.totalValue) {
        const tmax = d3.max(o.rows, (rr) => o.totalValue(rr)) || 1;
        g.append('rect').attr('x', tx).attr('y', y + ch / 2 - 4).attr('height', 6).attr('rx', 3)
          .attr('width', Math.max(2, 34 * o.totalValue(r) / tmax)).style('fill', ramp[4]);
      }
      g.append('text').attr('x', W).attr('y', y + (ch - 3) / 2).attr('text-anchor', 'end').attr('dominant-baseline', 'central')
        .style('font-size', '12.5px').style('font-weight', '700').style('font-variant-numeric', 'tabular-nums').style('fill', 'var(--color-fg)').text(r.total);
    }
  });
  if (o.totalLabel) {
    svg.append('text').attr('x', W).attr('y', 14).attr('text-anchor', 'end').style('font-size', '11.5px').style('font-weight', '600')
      .style('fill', 'var(--color-fg-muted)').text(o.totalLabel);
  }
  if (o.colTotals) {
    const fy = top + o.rows.length * ch + 6;
    svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', fy).attr('y2', fy).style('stroke', 'var(--color-border-line)');
    svg.append('text').attr('x', 0).attr('y', fy + 18).attr('dominant-baseline', 'central').style('font-size', '12.5px').style('font-weight', '700')
      .style('fill', 'var(--color-fg)').text(o.colTotals);
    o.cols.forEach((c, ci) => {
      const s = d3.sum(o.rows, (r) => o.get(r.key, c) || 0);
      svg.append('text').attr('x', x0 + ci * cw + (cw - 3) / 2).attr('y', fy + 18).attr('text-anchor', 'middle').attr('dominant-baseline', 'central')
        .style('font-size', cw >= 38 ? '12px' : '10px').style('font-weight', '700').style('font-variant-numeric', 'tabular-nums')
        .style('fill', 'var(--color-fg)').text(cw >= 34 ? f0(s) : short(s));
    });
  }
  const ly = H - legH + 16, lwid = Math.min(220, W * 0.45);
  const grad = svg.append('defs').append('linearGradient').attr('id', uid);
  ramp.forEach((c, i) => grad.append('stop').attr('offset', (i / (ramp.length - 1) * 100) + '%').attr('stop-color', c));
  const lg = svg.append('g').attr('transform', `translate(${x0},${ly})`);
  const lowT = lg.append('text').attr('x', 0).attr('y', 9).attr('dominant-baseline', 'central').style('font-size', '11px').style('fill', 'var(--color-fg-muted)').text(o.legendLow || 'Fewer');
  const gx = Math.ceil(lowT.node().getComputedTextLength()) + 8;
  lg.append('rect').attr('x', gx).attr('y', 3).attr('width', lwid).attr('height', 12).attr('rx', 6).style('fill', `url(#${uid})`);
  lg.append('text').attr('x', gx + lwid + 8).attr('y', 9).attr('dominant-baseline', 'central').style('font-size', '11px').style('fill', 'var(--color-fg-muted)')
    .text((o.legendHigh || 'More') + ' (max ' + (o.cellText ? o.cellText(max) : f0(max)) + ')');
  if (o.peak) {
    const hiT = lg.select('text:last-of-type').node(), px = gx + lwid + 8 + Math.ceil(hiT.getComputedTextLength()) + 20;
    if (px + 150 < W - x0) {
      lg.append('rect').attr('x', px).attr('y', 2).attr('width', 14).attr('height', 14).attr('rx', 3).style('fill', 'none').style('stroke', 'var(--color-fg)').style('stroke-width', 2);
      lg.append('text').attr('x', px + 20).attr('y', 9).attr('dominant-baseline', 'central').style('font-size', '11px').style('fill', 'var(--color-fg-muted)').text('Busiest hour in the row');
    }
  }
};

(function () {
  const S = window.SM, f0 = S.f0;
  const C = S.C;

  dash.calc('peak_hour', {
    inputs: ['booth_heat'],
    fn: (booth_heat) => {
      const by = d3.rollups(booth_heat, (v) => d3.sum(v, (r) => Number(r.visits)), (r) => Number(r.hour)).sort((a, b) => b[1] - a[1]);
      return by.length ? [{ hour: by[0][0], visits: by[0][1] }] : [];
    }
  });
  const fmts = { pct: (v) => d3.format('.1f')(v) + '%', dec: (v) => d3.format('.1f')(v), dec2: (v) => d3.format('.2f')(v) };

  dash.draw('kpi', (el) => {
    const r = S.rows('kpis');
    if (S.st('kpis') !== 'loading') el.classList.remove('dash-skeleton');
    if (!r || !r[0]) { el.textContent = '—'; return; }
    const v = Number(r[0][el.dataset.field]);
    el.textContent = isFinite(v) ? (fmts[el.dataset.fmt] || f0)(v) : '—';
  });

  function cell(id, test, field) { const d = S.rows(id); if (!d) return null; const r = d.find(test); return r ? r[field] : null; }
  dash.draw('pctv', (el) => {
    const id = el.dataset.source, [k, v] = el.dataset.where.split('=');
    const x = cell(id, (r) => String(r[k]) === v, el.dataset.field);
    el.textContent = x == null ? '—' : d3.format('.1f')(x) + '%';
  });
  dash.draw('certn', (el) => { const x = cell('ratings', (r) => r.dimension === 'Certificate moment', 'n'); el.textContent = x == null ? '—' : f0(x); });
  dash.draw('peakv', (el) => { const d = dash.data('peak_hour'); el.textContent = d.status === 'ok' && d.data && d.data[0] ? f0(d.data[0].visits) : '—'; });
  dash.draw('peakh', (el) => { const d = dash.data('peak_hour'); el.textContent = d.status === 'ok' && d.data && d.data[0] ? S.hourLong(d.data[0].hour) : '—'; });

  dash.draw('funnel', (el) => {
    const d = S.rows('funnel'); if (!d) return S.wait(el, ['funnel']);
    el.classList.remove('dash-skeleton');
    const base = Number(d[0].people) || 1;
    S.hbar(el, d, {
      label: (r) => r.stage, value: (r) => Number(r.people),
      fmt: (r) => f0(r.people) + ' · ' + Math.round(r.people / base * 100) + '%',
      tip: (r) => f0(r.people) + ' people, ' + d3.format('.1f')(r.people / base * 100) + '% of registrations',
      color: (r, i) => (i === d.length - 1 ? C.teal : i === 0 ? '#232F3E' : C.orange), max: base,
      aria: 'Attendee journey from registration to certificate'
    });
  });

  dash.draw('segments', (el) => {
    const d = S.rows('segments'); if (!d) return S.wait(el, ['segments']);
    el.classList.remove('dash-skeleton'); el.replaceChildren();
    const max = d3.max(d, (r) => Number(r.registered)) || 1, tp = S.tip(el);
    const wrap = document.createElement('div'); wrap.className = 'sm-seg';
    wrap.setAttribute('role', 'img'); wrap.setAttribute('aria-label', 'Registered versus checked-in people by segment');
    d.forEach((r) => {
      const row = document.createElement('div'); row.className = 'sm-segrow';
      const l = document.createElement('div'); l.textContent = r.segment;
      const bars = document.createElement('div'); bars.className = 'sm-segbars';
      ['registered', 'checked_in'].forEach((k) => {
        const t = document.createElement('div'); t.className = 'sm-ht';
        const f = document.createElement('div'); f.className = 'sm-hf';
        f.style.width = (r[k] / max * 100) + '%'; f.style.background = k === 'registered' ? '#8D9096' : C.orange;
        t.append(f); bars.append(t);
      });
      const tx = document.createElement('div'); tx.className = 'sm-segtxt';
      tx.textContent = f0(r.checked_in) + ' of ' + f0(r.registered) + ' checked in · ' + d3.format('.0f')(r.show_pct) + '%';
      bars.append(tx); row.append(l, bars);
      row.addEventListener('pointermove', (ev) => tp.show([r.segment, f0(r.registered) + ' registered', f0(r.checked_in) + ' checked in (' + r.show_pct + '%)', f0(r.played) + ' played the venue game'], ev));
      row.addEventListener('pointerleave', () => tp.hide());
      wrap.append(row);
    });
    el.append(wrap);
  });

  dash.draw('tickets', (el) => {
    const d = S.rows('ticket_mix'); if (!d) return S.wait(el, ['ticket_mix']);
    el.classList.remove('dash-skeleton'); el.replaceChildren();
    const tot = d3.sum(d, (r) => Number(r.people)) || 1, tp = S.tip(el);
    const bar = document.createElement('div'); bar.className = 'sm-stack';
    bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', 'How tickets were issued');
    const leg = document.createElement('div'); leg.className = 'sm-legend';
    d.forEach((r, i) => {
      const c = S.SERIES[i % S.SERIES.length], p = r.people / tot * 100;
      const s = document.createElement('div'); s.style.width = p + '%'; s.style.background = c;
      s.addEventListener('pointermove', (ev) => tp.show([r.ticket, f0(r.people) + ' tickets · ' + d3.format('.1f')(p) + '%'], ev));
      s.addEventListener('pointerleave', () => tp.hide());
      bar.append(s);
      const li = document.createElement('span'), sw = document.createElement('i'); sw.style.background = c;
      li.append(sw, document.createTextNode(r.ticket + ' — ' + f0(r.people) + ' (' + d3.format('.0f')(p) + '%)'));
      leg.append(li);
    });
    el.append(bar, leg);
  });

  const pd = d3.utcParse('%Y-%m-%d'), fd = d3.utcFormat('%b %-d'), fdl = d3.utcFormat('%a %-d %b');
  dash.draw('regs', (el) => {
    const d = S.rows('reg_daily'); if (!d) return S.wait(el, ['reg_daily']);
    el.classList.remove('dash-skeleton');
    S.cols(el, d, {
      x: (r) => r.date, y: (r) => Number(r.registrations), line: (r) => Number(r.cumulative), pad: 0.12, tickW: 64, height: 220,
      xfmt: (v) => fd(pd(v)), aria: 'Registrations per day with running total',
      tip: (r) => [fdl(pd(r.date)), f0(r.registrations) + ' registrations', f0(r.cumulative) + ' total so far']
    });
  });
  dash.draw('regpeak', (el) => {
    const d = S.rows('reg_daily'); if (!d) { el.textContent = '—'; return; }
    const pk = d.reduce((a, b) => (Number(b.registrations) > Number(a.registrations) ? b : a), d[0]);
    el.replaceChildren();
    const a = document.createElement('span'); a.textContent = fdl(pd(pk.date));
    const b = document.createElement('span'); b.textContent = f0(pk.registrations);
    el.append('Busiest day: ', a, ' with ', b, ' sign-ups.');
  });

  dash.draw('checkins', (el) => {
    const d = S.rows('checkins'); if (!d) return S.wait(el, ['checkins']);
    el.classList.remove('dash-skeleton');
    const pk = d3.max(d, (r) => Number(r.badges));
    S.cols(el, d, {
      x: (r) => r.time, y: (r) => Number(r.badges), pad: 0.1, tickW: 50, height: 220,
      xfmt: (v) => { const [h, m] = v.split(':').map(Number); return m ? '' : S.hour(h); },
      color: (r) => (Number(r.badges) === pk ? C.orange : '#37475A'), aria: 'Badges printed every 15 minutes on event day',
      tip: (r) => [r.time + ' – +15 min', f0(r.badges) + ' badges printed']
    });
  });
  dash.draw('checkpeak', (el) => {
    const d = S.rows('checkins'); if (!d) { el.textContent = '—'; return; }
    const pk = d.reduce((a, b) => (Number(b.badges) > Number(a.badges) ? b : a), d[0]);
    el.replaceChildren();
    const a = document.createElement('span'); a.textContent = pk.time;
    const b = document.createElement('span'); b.textContent = f0(pk.badges);
    el.append('Badges printed every 15 minutes. Peak slot (orange) ', a, ' with ', b, ' badges.');
  });

  const HOURS = d3.range(8, 19);
  dash.draw('boothheat', (el) => {
    const h = S.rows('booth_heat'), b = S.rows('booths'); if (!h || !b) return S.wait(el, ['booth_heat', 'booths']);
    el.classList.remove('dash-skeleton');
    const m = new Map(h.map((r) => [r.booth + '|' + r.hour, Number(r.visits)]));
    S.heat2(el, {
      rows: b.map((r) => ({ key: r.booth, label: (r.tier === 'Gold booth' ? '★ ' : '') + r.booth, total: f0(r.visits), n: Number(r.visits) })),
      cols: HOURS, get: (k, c) => m.get(k + '|' + c), colLabel: (c, w) => (w ? (c % 12 || 12) + (c < 12 ? ' AM' : ' PM') : S.hour(c)), colLong: S.hourLong, totalLabel: 'Total',
      tipText: (v) => f0(v) + ' booth visits in this hour', aria: 'Heatmap of booth visits by hour on 10 December', rowH: 28, peak: true,
      scheme: 'orange', colTotals: 'All booths', unit: 'booth visits', totalValue: (r) => r.n, legendLow: 'Fewer visits', legendHigh: 'More visits'
    });
  });

  dash.draw('actheat', (el) => {
    const h = S.rows('zone_heat'), z = S.rows('zones'); if (!h || !z) return S.wait(el, ['zone_heat', 'zones']);
    el.classList.remove('dash-skeleton');
    const m = new Map(h.map((r) => [r.zone + '|' + r.hour, Number(r.visitors)]));
    S.heat2(el, {
      rows: z.map((r) => ({ key: r.zone, label: r.zone, total: f0(r.visitors), n: Number(r.visitors) })),
      cols: HOURS, get: (k, c) => m.get(k + '|' + c), colLabel: (c, w) => (w ? (c % 12 || 12) + (c < 12 ? ' AM' : ' PM') : S.hour(c)), colLong: S.hourLong, totalLabel: 'Visitors',
      scheme: 'teal', peak: true, colTotals: 'All zones', unit: 'zone visitors', totalValue: (r) => r.n, legendLow: 'Fewer visitors', legendHigh: 'More visitors',
      tipText: (v) => f0(v) + ' visitors scanned in this hour', aria: 'Heatmap of activity zone visitors by hour', rowH: 30
    });
  });

  dash.draw('perperson', (el) => {
    const d = S.rows('spots_per_person'); if (!d) return S.wait(el, ['spots_per_person']);
    el.classList.remove('dash-skeleton');
    S.cols(el, d, {
      x: (r) => r.spots, y: (r) => Number(r.people), labels: true, pad: 0.25, tickW: 30,
      aria: 'Attendees by number of booths and activity zones visited', tip: (r) => [r.spots + ' stops', f0(r.people) + ' attendees']
    });
  });

  dash.draw('keynotes', (el) => {
    const d = S.rows('keynote_entries'); if (!d) return S.wait(el, ['keynote_entries']);
    el.classList.remove('dash-skeleton'); el.replaceChildren();
    const W = Math.max(260, el.clientWidth), H = 200, m = { t: 14, r: 6, b: 24, l: 38 };
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Keynote hall entries every 15 minutes, morning and afternoon');
    const x = d3.scaleBand().domain(d.map((r) => r.time)).range([m.l, W - m.r]).padding(0.12);
    const y = d3.scaleLinear().domain([0, d3.max(d, (r) => Number(r.morning) + Number(r.afternoon)) || 1]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(S.fK))
      .call((g) => g.select('.domain').remove()).call((g) => g.selectAll('.tick line').style('stroke', 'var(--cds-chart-grid)'));
    const step = Math.max(1, Math.ceil(d.length / Math.max(2, Math.floor((W - m.l - m.r) / 44))));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickSize(0).tickPadding(8).tickValues(d.map((r) => r.time).filter((v, i) => i % step === 0 && v.endsWith(':00'))).tickFormat((v) => S.hour(Number(v.slice(0, 2)))))
      .call((g) => g.select('.domain').style('stroke', 'var(--cds-chart-axis)'));
    const g = svg.append('g');
    d.forEach((r) => {
      const a = Number(r.morning), b = Number(r.afternoon);
      g.append('rect').attr('x', x(r.time)).attr('width', x.bandwidth()).attr('y', y(a)).attr('height', y(0) - y(a)).attr('rx', 2).style('fill', C.orange);
      g.append('rect').attr('x', x(r.time)).attr('width', x.bandwidth()).attr('y', y(a + b)).attr('height', y(a) - y(a + b)).attr('rx', 2).style('fill', '#37475A');
    });
    const tp = S.tip(el);
    svg.append('g').selectAll('rect').data(d).join('rect').attr('x', (r) => x(r.time) - x.step() * x.paddingInner() / 2).attr('width', x.step())
      .attr('y', m.t).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointermove', (ev, r) => tp.show([r.time + ' – +15 min', f0(r.morning) + ' into the morning keynote', f0(r.afternoon) + ' into the afternoon keynote'], ev))
      .on('pointerleave', () => tp.hide());
  });

  dash.draw('benefits', (el) => {
    const d = S.rows('benefits'); if (!d) return S.wait(el, ['benefits']);
    el.classList.remove('dash-skeleton');
    S.hbar(el, d, { label: (r) => r.benefit, value: (r) => Number(r.claims), tip: (r) => f0(r.claims) + ' claims', color: () => C.teal, aria: 'Partner benefit claims by offer' });
  });

  dash.draw('acttable', (tb) => {
    const d = S.rows('activities'); tb.replaceChildren();
    if (!d) { const tr = tb.insertRow(), td = tr.insertCell(); td.colSpan = 5; td.className = 'sm-empty'; td.textContent = S.st('activities') === 'error' ? 'This table could not load.' : '—'; return; }
    const max = d3.max(d, (r) => Number(r.guests)) || 1;
    d.forEach((r) => {
      const tr = tb.insertRow();
      const c1 = tr.insertCell(); c1.textContent = r.activity;
      const c2 = tr.insertCell(); c2.textContent = r.section; c2.style.color = 'var(--color-fg-muted)';
      const c3 = tr.insertCell(); c3.className = 'n';
      const bar = document.createElement('span'); bar.className = 'sm-mini'; bar.style.width = Math.max(3, r.guests / max * 80) + 'px'; bar.style.background = C.orange;
      const num = document.createElement('span'); num.textContent = f0(r.guests); c3.append(bar, num);
      const c4 = tr.insertCell(); c4.className = 'n'; c4.textContent = f0(r.messages);
      const c5 = tr.insertCell();
      const pill = document.createElement('span'); pill.className = 'sm-pill'; pill.textContent = d3.format('.1f')(r.read_pct) + '%';
      const good = r.read_pct >= 85, low = r.read_pct < 80;
      pill.style.background = good ? 'rgba(6,125,98,.14)' : low ? 'rgba(228,121,17,.16)' : 'rgba(35,47,62,.10)';
      pill.style.color = good ? '#067D62' : low ? '#C45500' : 'var(--color-fg)'; c5.append(pill);
    });
  });

  dash.draw('srctable', (tb) => {
    const d = S.rows('sources'); tb.replaceChildren();
    if (!d) { const tr = tb.insertRow(), td = tr.insertCell(); td.colSpan = 5; td.className = 'sm-empty'; td.textContent = S.st('sources') === 'error' ? 'This table could not load.' : '—'; return; }
    d.forEach((r) => {
      const tr = tb.insertRow();
      const c1 = tr.insertCell(); c1.textContent = r.file; c1.style.wordBreak = 'break-all'; c1.style.fontSize = '12px';
      tr.insertCell().textContent = r.sheet;
      const c3 = tr.insertCell(); c3.className = 'n'; c3.textContent = f0(r.rows);
      const c4 = tr.insertCell(); c4.textContent = r.feeds; c4.style.color = 'var(--color-fg-muted)';
      const c5 = tr.insertCell(), sp = document.createElement('span');
      sp.textContent = (String(r.check).startsWith('Re-counted') ? '✓ ' : '⚠ ') + r.check; sp.className = String(r.check).startsWith('Re-counted') ? 'sm-ok' : '';
      c5.append(sp);
    });
  });

  dash.draw('points', (el) => {
    const d = S.rows('points_dist'); if (!d) return S.wait(el, ['points_dist']);
    el.classList.remove('dash-skeleton');
    S.cols(el, d, {
      x: (r) => r.points, y: (r) => Number(r.players), labels: true, pad: 0.2, tickW: 40,
      color: (r) => (r.points === '800+' ? C.orange : '#37475A'), aria: 'Venue game players by points band',
      tip: (r) => [r.points + ' points', f0(r.players) + ' players']
    });
  });

  dash.draw('leaders', (tb) => {
    const d = S.rows('leaders'); tb.replaceChildren();
    if (!d) { const tr = tb.insertRow(), td = tr.insertCell(); td.colSpan = 4; td.className = 'sm-empty'; td.textContent = S.st('leaders') === 'error' ? 'This table could not load.' : '—'; return; }
    d.forEach((r) => {
      const tr = tb.insertRow();
      const c0 = tr.insertCell(), b = document.createElement('span'); b.className = 'sm-rank' + (r.rank <= 3 ? ' g' + r.rank : ''); b.textContent = r.rank; c0.append(b);
      tr.insertCell().textContent = r.name;
      const c2 = tr.insertCell(); c2.textContent = r.organisation; c2.style.color = 'var(--color-fg-muted)';
      const c3 = tr.insertCell(); c3.className = 'n'; c3.style.fontWeight = '700'; c3.textContent = f0(r.points);
    });
  });

  dash.draw('ratings', (el) => {
    const d = S.rows('ratings'); if (!d) return S.wait(el, ['ratings']);
    el.classList.remove('dash-skeleton');
    const m = new Map();
    d.forEach((r) => [1, 2, 3, 4, 5].forEach((s) => m.set(r.dimension + '|' + s, r.n ? r['r' + s] / r.n * 100 : 0)));
    S.heat2(el, {
      rows: d.map((r) => ({ key: r.dimension, label: r.dimension + ' (' + f0(r.n) + ')', total: d3.format('.2f')(r.avg) + ' ★' })),
      cols: [1, 2, 3, 4, 5], get: (k, c) => m.get(k + '|' + c), colLabel: (c) => '★'.repeat(c), colLong: (c) => c + ' star' + (c > 1 ? 's' : ''),
      totalLabel: 'Average', stack: true, cellMin: 34, cellText: (v) => (v < 0.5 ? '<1%' : Math.round(v) + '%'), scheme: 'teal', legendLow: 'Fewer responses', legendHigh: 'More responses',
      tipText: (v) => d3.format('.1f')(v) + '% of responses', aria: 'Heatmap of rating distribution by aspect', rowH: 34
    });
  });

  dash.draw('best', (el) => {
    const d = S.rows('best_parts'); if (!d) return S.wait(el, ['best_parts']);
    el.classList.remove('dash-skeleton');
    S.hbar(el, d, { label: (r) => r.part, value: (r) => Number(r.mentions), tip: (r) => f0(r.mentions) + ' mentions', color: () => C.green, aria: 'Best parts of the event by mentions' });
  });
  dash.draw('improve', (el) => {
    const d = S.rows('improvements'); if (!d) return S.wait(el, ['improvements']);
    el.classList.remove('dash-skeleton');
    S.hbar(el, d, { label: (r) => r.area, value: (r) => Number(r.mentions), tip: (r) => f0(r.mentions) + ' mentions', color: () => C.orangeD, aria: 'Areas to improve by mentions' });
  });
})();
