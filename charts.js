/* Grafici: il fiume del denaro (SVG + GSAP) e i grafici ECharts. */
window.Charts = (() => {
  'use strict';
  const C = { blue: '#184890', blueSoft: '#a9bedd', red: '#b8321f', redSoft: '#e3aba2', orange: '#f07818', ink: '#0f1d38', ink2: '#4a5870', line: '#e1e6ef' };
  const FONT = 'Onest, "Segoe UI", system-ui, sans-serif';
  const motion = () => !!window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Fiume: a sinistra l'incassato, a destra dove finisce. Il passaggio da una live all'altra e' continuo. */
  const NODES = [['profit', 'Resta', '#ffffff'], ['cost', 'Lotti', C.orange], ['fee', 'Commissioni', '#8fc1ee'], ['exp', 'Spese', '#b7a5e8']];
  const FIELDS = ['gross', 'profit', 'cost', 'fee', 'exp'];
  let last = null; // resta tra una pagina e l'altra
  function flow(host, eur, onValue) {
    host.innerHTML = `<svg role="img"><defs>${NODES.map(([k, , c]) => `<linearGradient id="g-${k}"><stop offset="0" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity=".82"/></linearGradient>`).join('')}</defs>
      <g>${NODES.map(([k]) => `<path data-r="${k}" fill="url(#g-${k})"/>`).join('')}</g><g data-dots></g>
      <rect data-src width="8" rx="4" fill="#fff"/><rect data-loss width="8" rx="4" fill="#ff8f75"/>
      ${NODES.map(([k, , c]) => `<rect data-n="${k}" width="8" rx="4" fill="${c}"/>`).join('')}
      <text class="n" data-in-n x="0" y="14">Incassato</text><text class="v" data-in-v x="0" y="35"></text>
      ${NODES.map(([k, n]) => `<g data-t="${k}"><text class="n">${n}</text><text class="v" dy="21"></text></g>`).join('')}</svg>`;
    const q = s => host.querySelector(s), svg = q('svg');
    const el = Object.fromEntries(NODES.map(([k]) => [k, { r: q(`[data-r=${k}]`), n: q(`[data-n=${k}]`), t: q(`[data-t=${k}]`) }]));
    let cur = { gross: 0, profit: 0, cost: 0, fee: 0, exp: 0 }, geo = {}, tween, burst;

    function draw() {
      const W = host.clientWidth, H = host.clientHeight, small = W < 520;
      if (!W) return;
      const top = 50, avail = H - top - 26, x0 = 8, x1 = W - (small ? 118 : 152), mx = (x0 + x1) / 2;
      const total = Math.max(cur.gross, cur.cost + cur.fee + cur.exp, .01);
      const vis = v => Math.max(0, Math.min(1, v / (total * .012)));
      const slot = (v, k) => v <= 0 ? 0 : Math.max(k * v, 46 * vis(v)) + 8 * vis(v);
      const used = k => NODES.reduce((s, [n]) => s + slot(cur[n], k), 0);
      let lo = 0, hi = avail / total;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; used(m) > avail ? hi = m : lo = m; }
      const k = lo, hL = k * total;
      let ly = top, ry = top + Math.max(0, avail - used(k)) / 2;
      for (const [n] of NODES) {
        const v = Math.max(0, cur[n]), h = k * v, s = slot(v, k), y = ry + (s - h) / 2, e = el[n], o = vis(v);
        e.r.setAttribute('d', `M${x0},${ly}C${mx},${ly} ${mx},${y} ${x1},${y}L${x1},${y + h}C${mx},${y + h} ${mx},${ly + h} ${x0},${ly + h}Z`);
        e.n.setAttribute('x', x1); e.n.setAttribute('y', y); e.n.setAttribute('height', h);
        e.t.setAttribute('transform', `translate(${x1 + 20},${y + h / 2 - 5})`);
        e.t.setAttribute('opacity', o);
        e.t.lastElementChild.textContent = eur(v);
        geo[n] = { a: ly, b: y, h, x0, x1, mx };
        ly += h; ry += s;
      }
      const gain = k * Math.min(cur.gross, total), lossH = Math.max(0, hL - gain);
      q('[data-src]').setAttribute('y', top); q('[data-src]').setAttribute('height', gain);
      q('[data-loss]').setAttribute('y', top + gain); q('[data-loss]').setAttribute('height', lossH);
      q('[data-in-v]').textContent = eur(cur.gross);
      onValue(cur.profit);
    }
    /* Gocce di denaro: corrono qualche secondo quando i numeri cambiano, poi si fermano */
    function stream(to) {
      burst?.kill();
      const g = q('[data-dots]'), dots = [], total = NODES.reduce((s, [n]) => s + Math.max(0, to[n]), 0) || 1;
      for (const [n, , c] of NODES) for (let i = 0; i < Math.round(64 * Math.max(0, to[n]) / total); i++) dots.push({ n, c, at: Math.random() * 2.4, off: .1 + Math.random() * .8, r: 1.4 + Math.random() * 1.8 });
      g.innerHTML = dots.map(d => `<circle r="${d.r.toFixed(1)}" fill="${d.c}" opacity="0"/>`).join('');
      const nodes = [...g.children], clock = { t: 0 };
      burst = gsap.to(clock, { t: 4.2, duration: 4.2, ease: 'none', onComplete: () => { g.innerHTML = ''; }, onUpdate() {
        dots.forEach((d, i) => {
          const p = (clock.t - d.at) / 1.8, z = geo[d.n];
          if (p <= 0 || p >= 1) return nodes[i].setAttribute('opacity', 0);
          const u = 1 - p, bx = u * u * u * z.x0 + 3 * u * p * z.mx + p * p * p * z.x1, by = (u * u * u + 3 * u * u * p) * z.a + (3 * u * p * p + p * p * p) * z.b;
          nodes[i].setAttribute('cx', bx); nodes[i].setAttribute('cy', by + d.off * z.h); nodes[i].setAttribute('opacity', Math.sin(p * Math.PI) * .95);
        });
      } });
    }
    const ro = new ResizeObserver(draw);
    ro.observe(host);
    return {
      set(t, delay = 0) {
        const to = Object.fromEntries(FIELDS.map(k => [k, t[k]]));
        svg.setAttribute('aria-label', `Incassato ${eur(t.gross)}: lotti ${eur(t.cost)}, commissioni ${eur(t.fee)}${t.exp ? `, spese ${eur(t.exp)}` : ''}, ${t.profit < 0 ? 'perdita' : 'resta'} ${eur(Math.abs(t.profit))}`);
        tween?.kill();
        if (!motion()) { cur = to; last = to; return draw(); }
        cur = last ? { ...last } : { gross: to.gross * .02, profit: Math.max(0, to.profit) * .02, cost: to.cost * .02, fee: to.fee * .02, exp: to.exp * .02 };
        last = cur;
        draw();
        tween = gsap.to(cur, { ...to, duration: 1.2, delay, ease: 'expo.inOut', onUpdate: draw });
        gsap.delayedCall(delay + .35, () => host.isConnected && stream(to));
      },
      destroy() { ro.disconnect(); tween?.kill(); burst?.kill(); }
    };
  }

  /* ECharts: base comune */
  const live = new Set();
  function mount(host) {
    if (!window.echarts) { host.innerHTML = '<p class="empty">Grafico non disponibile senza connessione. I numeri sono in Vendite e Report.</p>'; return null; }
    const chart = echarts.init(host, null, { renderer: 'canvas' });
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(host);
    const item = { chart, ro };
    live.add(item);
    return chart;
  }
  function clear() { live.forEach(i => { i.ro.disconnect(); i.chart.dispose(); }); live.clear(); }
  const base = () => ({
    animation: motion(), animationDuration: 800, animationEasing: 'cubicOut', animationDurationUpdate: 900, animationEasingUpdate: 'cubicInOut',
    textStyle: { fontFamily: FONT, color: C.ink },
    tooltip: { backgroundColor: C.ink, borderWidth: 0, padding: [10, 14], textStyle: { color: '#fff', fontFamily: FONT, fontSize: 14 }, extraCssText: 'border-radius:14px;box-shadow:0 12px 32px rgba(15,29,56,.3)', transitionDuration: .25, confine: true }
  });
  const axisText = { color: C.ink2, fontSize: 13, fontFamily: FONT };
  const zero = { silent: true, symbol: 'none', animation: false, label: { show: false }, lineStyle: { color: '#8b97ab', type: 'solid', width: 1 }, data: [{ yAxis: 0 }] };

  /* Quanto arriva a ogni live, con la media */
  function lives(host, { eur, eur0, onPick }) {
    const chart = mount(host);
    if (!chart) return () => {};
    let days = [];
    const inside = e => chart.containPixel('grid', [e.offsetX, e.offsetY]);
    chart.getZr().on('click', e => { if (days.length && inside(e)) { const d = days[chart.convertFromPixel({ xAxisIndex: 0 }, e.offsetX)]; if (d) onPick(d.id); } });
    chart.getZr().on('mousemove', e => chart.getZr().setCursorStyle(days.length && inside(e) ? 'pointer' : 'default'));
    return (list, avg) => {
      days = list;
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', `Arrivati per live, media ${eur(avg)}: ` + list.map(d => `${d.label} ${eur(d.value)}`).join(', '));
      chart.setOption({ ...base(), grid: { left: 4, right: 8, top: 30, bottom: 8, containLabel: true },
        tooltip: { ...base().tooltip, trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(24,72,144,.06)' } }, formatter: p => { const d = list[p[0].dataIndex]; return `<b>${d.label}: ${eur(d.value)}</b><br>Incassati ${eur(d.gross)}, ${d.n} aste<br>Commissioni ${eur(d.fee)}`; } },
        xAxis: { type: 'category', data: list.map(d => d.label), axisLine: { lineStyle: { color: '#8b97ab' } }, axisTick: { show: false }, axisLabel: { ...axisText, hideOverlap: true, margin: 14 } },
        yAxis: { type: 'value', axisLabel: { show: false }, splitLine: { show: false } },
        series: [{ id: 'main', type: 'bar', barMaxWidth: 72, barCategoryGap: host.clientWidth < 520 ? '12%' : '26%',
          markLine: { silent: true, symbol: 'none', lineStyle: { color: C.orange, type: 'dashed', width: 2 }, label: { show: false }, data: [{ yAxis: avg }] },
          label: { show: true, position: 'insideBottom', distance: 10, fontFamily: FONT, fontSize: host.clientWidth < 520 ? 11 : 14, fontWeight: 600, formatter: p => eur0(p.value) },
          data: list.map(d => ({ value: +d.value.toFixed(2), label: { color: d.on ? '#fff' : C.ink }, itemStyle: { borderRadius: [8, 8, 0, 0], color: d.on ? C.blue : C.blueSoft } })) }]
      });
    };
  }

  /* Giro dei soldi: scende quando compra un lotto, sale quando una live lo ripaga */
  function turn(host, { eur, eur0, day }) {
    const chart = mount(host);
    return moves => {
      if (!chart) return;
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', moves.length ? `Parti da zero, punto piu' basso ${eur(Math.min(0, ...moves.map(m => m.total)))}, alla fine ${eur(moves.at(-1).total)}` : 'Nessun movimento');
      const first = moves.length ? [[moves[0].date, 0]] : [];
      chart.setOption({ ...base(), grid: { left: 4, right: 16, top: 16, bottom: 8, containLabel: true },
        tooltip: { ...base().tooltip, trigger: 'item', formatter: p => { const m = moves[p.dataIndex - first.length]; return m ? `<b>${esc(m.what)}, ${day(m.date)}</b><br>${m.v < 0 ? 'Spesi' : 'Arrivati'} ${eur(Math.abs(m.v))}<br>Sei ${m.total < 0 ? 'sotto' : 'sopra'} di ${eur(Math.abs(m.total))}` : ''; } },
        xAxis: { type: 'time', axisLine: { show: false, onZero: false }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { ...axisText, hideOverlap: true, margin: 14, formatter: v => new Date(v).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) } },
        yAxis: { type: 'value', axisLine: { show: false }, axisTick: { show: false }, axisLabel: { ...axisText, formatter: v => eur0(v) }, splitNumber: 4, splitLine: { lineStyle: { color: C.line } } },
        series: [{ id: 'turn', type: 'line', step: 'end', symbol: 'circle', showAllSymbol: true, lineStyle: { color: C.ink2, width: 2 }, areaStyle: { color: C.blue, opacity: .08 }, markLine: zero,
          data: [...first.map(value => ({ value, symbolSize: 0 })), ...moves.map(m => ({ value: [m.date, +m.total.toFixed(2)], symbolSize: m.v < 0 ? 9 : 15, itemStyle: { color: m.v < 0 ? C.orange : C.blue, borderColor: '#fff', borderWidth: 2 } }))] }]
      });
    };
  }

  return { flow, turn, lives, clear, motion, forget() { last = null; }, C };
})();
