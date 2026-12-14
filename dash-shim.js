/* Minimal stand-in for the dashboard runtime, so the page runs as a plain static site.
   Loads data/<id>.json ({rows: [...]}) for each dataset, computes declared calcs,
   and calls each dash.draw() function on its [data-draw] elements. */
(function () {
  const DATASETS = ['kpis', 'funnel', 'reg_daily', 'segments', 'ticket_mix', 'checkins', 'booths', 'booth_heat',
    'keynote_entries', 'zones', 'zone_heat', 'spots_per_person', 'benefits', 'activities', 'points_dist',
    'leaders', 'ratings', 'best_parts', 'improvements', 'sources'];
  const store = {}, calcs = {}, draws = [], mounted = new WeakMap();
  const LOADING = { status: 'loading', data: [] };

  window.dash = {
    colors: ['#FF9900', '#232F3E', '#007185', '#FEBD69', '#146EB4', '#067D62'],
    data(id) {
      if (calcs[id]) return calcs[id].state;
      return store[id] || LOADING;
    },
    calc(id, spec) { calcs[id] = { spec, state: { status: 'loading', data: null } }; },
    loader() {},
    draw(name, spec) {
      if (spec === undefined) { renderOne(name); return; }
      draws.push({ name, spec });
    },
    onData(fn) { fn(); },
    params() { return {}; }, setParams() {}, resetParams() {}, setLink() {}, refresh() {}
  };

  function runCalcs() {
    Object.values(calcs).forEach((c) => {
      const ins = c.spec.inputs.map((i) => window.dash.data(i));
      if (ins.some((d) => d.status === 'error')) { c.state = { status: 'error', data: null }; return; }
      if (ins.some((d) => d.status !== 'ok')) return;
      try { c.state = { status: 'ok', data: c.spec.fn(...ins.map((d) => d.data)) }; }
      catch (e) { console.error(e); c.state = { status: 'error', data: null }; }
    });
  }

  function apply(d, el) {
    const s = d.spec;
    try {
      if (typeof s === 'function') { s(el); return; }
      let made = mounted.get(el);
      if (!made) { made = (s.mount && s.mount(el)) || {}; mounted.set(el, made); }
      if (s.update) s.update(el, made);
    } catch (e) { console.error('draw', d.name, e); }
  }
  function renderOne(name) {
    draws.filter((d) => d.name === name).forEach((d) =>
      document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => apply(d, el)));
  }
  function renderAll() { draws.forEach((d) => document.querySelectorAll('[data-draw="' + d.name + '"]').forEach((el) => apply(d, el))); }

  function start() {
    renderAll();
    Promise.all(DATASETS.map((id) =>
      fetch('data/' + id + '.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then((j) => { store[id] = { status: 'ok', data: j.rows, columns: j.rows[0] ? Object.keys(j.rows[0]) : [] }; })
        .catch((e) => { console.error('dataset', id, e); store[id] = { status: 'error', data: [] }; })
    )).then(() => { runCalcs(); renderAll(); });
    let w = window.innerWidth, t = 0;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => { if (Math.abs(window.innerWidth - w) > 4) { w = window.innerWidth; renderAll(); } }, 150);
    });
  }
  if (document.readyState === 'complete') setTimeout(start, 0); else window.addEventListener('load', start);
})();
