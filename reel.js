(function () {
  const S = window.SM, f0 = S.f0;
  const RC = (window.RC = window.RC || { counters: new Map() });
  const FM = { pct: (v) => d3.format('.1f')(v) + '%', int: (v) => f0(Math.round(v)) };
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Count-up overlay for each big scene number. The marked figure beside it holds the exact value.
  dash.draw('rccount', {
    mount(el) {
      const api = {
        v: null, raf: 0,
        play() {
          if (api.v == null || reduce()) return;
          cancelAnimationFrame(api.raf);
          const num = el.parentElement, f = FM[el.dataset.fmt] || FM.int, to = api.v, t0 = performance.now(), dur = 1400;
          if (num) num.classList.add('counting');
          const step = (t) => {
            const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
            el.textContent = f(to * e);
            if (p < 1) api.raf = requestAnimationFrame(step);
            else { api.raf = 0; if (num) num.classList.remove('counting'); }
          };
          api.raf = requestAnimationFrame(step);
        }
      };
      RC.counters.set(el, api);
      return api;
    },
    update(el, api) {
      const r = S.rows('kpis');
      api.v = r && r[0] ? Number(r[0][el.dataset.field]) : null;
      if (!api.raf) el.textContent = api.v == null ? '' : (FM[el.dataset.fmt] || FM.int)(api.v);
    },
    unmount(el, api) { cancelAnimationFrame(api.raf); RC.counters.delete(el); }
  });

  // Timeline: steps through the scenes once, then rests on the summary.
  dash.draw('reelctl', {
    mount(el) {
      const root = el.closest('.rc');
      if (!root) return {};
      const scenes = Array.from(root.querySelectorAll('.rc-scene'));
      const segs = Array.from(root.querySelectorAll('.rc-seg'));
      const replay = root.querySelector('.rc-replay');
      const DUR = 3200, last = scenes.length - 1;
      let timer = 0, auto = false;
      root.style.setProperty('--rc-dur', DUR + 'ms');
      function show(k) {
        clearTimeout(timer);
        scenes.forEach((s, j) => s.classList.toggle('on', j === k));
        segs.forEach((s, j) => { s.classList.toggle('done', j < k); s.classList.toggle('cur', j === k); s.setAttribute('aria-current', j === k ? 'step' : 'false'); });
        root.classList.toggle('auto', auto && k < last);
        scenes[k].querySelectorAll('.rc-count').forEach((c) => { const a = RC.counters.get(c); if (a) a.play(); });
        if (auto && k < last) timer = setTimeout(() => show(k + 1), DUR);
      }
      const onSeg = segs.map((s, j) => { const h = () => { auto = false; show(j); }; s.addEventListener('click', h); return h; });
      const onReplay = () => { auto = !reduce(); show(auto ? 0 : last); };
      if (replay) replay.addEventListener('click', onReplay);
      const onPrint = () => clearTimeout(timer);
      window.addEventListener('beforeprint', onPrint);
      return {
        started: false,
        start() { this.started = true; auto = !reduce(); show(auto ? 0 : last); },
        stop() {
          clearTimeout(timer);
          segs.forEach((s, j) => s.removeEventListener('click', onSeg[j]));
          if (replay) replay.removeEventListener('click', onReplay);
          window.removeEventListener('beforeprint', onPrint);
        }
      };
    },
    update(el, m) { if (m.start && !m.started && S.st('kpis') !== 'loading') m.start(); },
    unmount(el, m) { if (m.stop) m.stop(); }
  });

  dash.draw('rcspark', (el) => {
    const d = S.rows('reg_daily'); el.replaceChildren(); if (!d || !d.length) return;
    const W = Math.max(200, el.clientWidth), H = Math.max(120, el.clientHeight);
    const x = d3.scaleLinear().domain([0, d.length - 1]).range([4, W - 8]);
    const y = d3.scaleLinear().domain([0, d3.max(d, (r) => Number(r.cumulative)) || 1]).range([H - 4, 8]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H);
    const g = svg.append('defs').append('linearGradient').attr('id', 'rcGrad').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    g.append('stop').attr('offset', '0%').attr('stop-color', '#FF9900').attr('stop-opacity', 0.35);
    g.append('stop').attr('offset', '100%').attr('stop-color', '#FF9900').attr('stop-opacity', 0);
    svg.append('path').datum(d).attr('class', 'rc-area').attr('d', d3.area().x((r, i) => x(i)).y0(H).y1((r) => y(Number(r.cumulative))));
    svg.append('path').datum(d).attr('class', 'rc-line').attr('pathLength', 1).attr('d', d3.line().x((r, i) => x(i)).y((r) => y(Number(r.cumulative))));
    svg.append('circle').attr('class', 'rc-end-dot').attr('r', 6).attr('cx', x(d.length - 1)).attr('cy', y(Number(d[d.length - 1].cumulative)));
  });

  dash.draw('rcdots', (el) => {
    const r = S.rows('kpis'); el.replaceChildren(); if (!r || !r[0]) return;
    const lit = Math.round(Number(r[0].show_rate));
    for (let i = 0; i < 100; i++) {
      const s = document.createElement('span'); s.className = 'rc-dot' + (i < lit ? ' lit' : '');
      s.style.setProperty('--d', (300 + i * 14) + 'ms'); el.append(s);
    }
  });

  dash.draw('rcbooths', (el) => {
    const d = S.rows('booths'); el.replaceChildren(); if (!d) return;
    const max = d3.max(d, (b) => Number(b.visits)) || 1;
    d.forEach((b, i) => {
      const s = document.createElement('span'); s.className = 'rc-booth';
      s.style.setProperty('--o', (0.25 + 0.75 * Number(b.visits) / max).toFixed(2));
      s.style.setProperty('--d', (250 + i * 45) + 'ms'); el.append(s);
    });
  });

  dash.draw('rcbars', (el) => {
    const d = S.rows('points_dist'); el.replaceChildren(); if (!d) return;
    const max = d3.max(d, (b) => Number(b.players)) || 1;
    d.forEach((b, i) => {
      const w = document.createElement('div'); w.className = 'rc-barw';
      const f = document.createElement('div'); f.className = 'rc-barf' + (i === d.length - 1 ? ' top' : '');
      f.style.setProperty('--h', Math.max(3, Number(b.players) / max * 82) + '%'); f.style.setProperty('--d', (250 + i * 110) + 'ms');
      const l = document.createElement('div'); l.className = 'rc-barl'; l.textContent = b.points;
      w.append(f, l); el.append(w);
    });
  });

  dash.draw('rcring', (el) => {
    const r = S.rows('kpis'); el.replaceChildren(); if (!r || !r[0]) return;
    const pct = Number(r[0].wa_read_pct);
    const svg = d3.select(el).append('svg').attr('viewBox', '0 0 120 120');
    svg.append('circle').attr('class', 'rc-ring-bg').attr('cx', 60).attr('cy', 60).attr('r', 48);
    svg.append('circle').attr('class', 'rc-ring-fg').attr('cx', 60).attr('cy', 60).attr('r', 48).attr('pathLength', 100).style('--off', String(100 - pct));
    svg.append('text').attr('x', 60).attr('y', 58).attr('text-anchor', 'middle').text('read');
    svg.append('text').attr('x', 60).attr('y', 74).attr('text-anchor', 'middle').style('font-weight', '400').style('font-size', '10px').style('fill', '#AAB7B8').text('on WhatsApp');
  });

  dash.draw('rcstars', (el) => {
    const r = S.rows('kpis'); el.replaceChildren(); if (!r || !r[0]) return;
    const row = document.createElement('div'); row.className = 'rc-starrow'; row.textContent = '★★★★★';
    const fill = document.createElement('div'); fill.className = 'rc-starfill'; fill.textContent = '★★★★★';
    fill.style.setProperty('--w', (Number(r[0].cert_rating) / 5 * 100).toFixed(1) + '%');
    row.append(fill); el.append(row);
  });
})();
