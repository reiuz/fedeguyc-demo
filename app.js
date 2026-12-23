(() => {
  'use strict';
  let S = Demo.load();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $('#app'), main = $('#main'), dlg = $('#dlg'), picker = $('#picker'), login = $('#login');
  const { motion } = Charts;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Formati */
  const fmt = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
  const fmt0 = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' });
  const eur = n => fmt.format(Math.abs(n) < .005 ? 0 : n).replace('-', '−');
  const eur0 = n => fmt0.format(Math.round(n) || 0).replace('-', '−');
  const day = (d, o = { day: 'numeric', month: 'long' }) => new Date(d + 'T12:00').toLocaleDateString('it-IT', o);
  const short = d => day(d, { day: 'numeric', month: 'short' });
  const month = m => day(m + '-01', { month: 'long', year: 'numeric' });
  const today = () => new Date().toLocaleDateString('sv');
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const parse = v => {
    const s = String(v).trim().replace(/\s|€/g, '');
    return s === '' ? NaN : Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  };
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
  const save = () => Demo.save(S);
  const last = () => S.lives[S.lives.length - 1];
  const money = n => `<span class="${n < 0 ? 'loss' : ''}">${eur(n)}</span>`;

  let period = last(), sort = 'asta', query = '', reportMonth = null, mode = 'resta', layout = 'schede', buyFor = '', leave = null;

  /* Calcoli: un solo punto da cui passano tutti i numeri */
  const feeOf = l => l.price * S.fee / 100;
  /* La spedizione la paga l'acquirente e la gestisce TikTok: non entra ne' nell'incassato ne' nei costi. */
  /* La merce conta per quanto e' costata in tutto, non carta per carta: ogni acquisto pesa sulla live per cui e' stato fatto. */
  const buysOf = p => S.buys.filter(b => b.live && within(b.live, p));
  const pending = () => S.buys.filter(b => !b.live);
  const utc = s => new Date(s + 'T12:00Z');
  const isoDay = d => d.toISOString().slice(0, 10);
  const daysIn = m => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();
  const addDays = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return isoDay(d); };
  const addMonths = (s, n) => { const d = utc(s), k = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(Math.min(k, daysIn(isoDay(d)))); return isoDay(d); };
  const kind = p => ({ 4: 'year', 7: 'month', 10: 'day' })[p.length] || 'range';
  const bounds = p => ({ year: () => [p + '-01-01', p + '-12-31'], month: () => [p + '-01', p + '-' + daysIn(p)], day: () => [p, p], range: () => p.split('..') })[kind(p)]();
  const within = (d, p) => { const [a, b] = bounds(p); return d >= a && d <= b; };
  const lotsOf = p => S.lots.filter(l => within(l.live, p));
  const years = () => [...new Set(S.lives.map(l => l.slice(0, 4)))];
  /* Le spese mensili pesano in proporzione ai giorni coperti: un mese intero vale 1. Nella singola giornata non entrano. */
  function expOf(p) {
    if (kind(p) === 'day') return [];
    const [a, b] = bounds(p), stop = last().slice(0, 7);
    return S.expenses.map(e => {
      if (e.kind !== 'mese') return { ...e, amount: within(e.date, p) ? e.amount : 0 };
      let share = 0;
      for (let m = e.date.slice(0, 7); m <= stop; m = addMonths(m + '-01', 1).slice(0, 7)) {
        const n = daysIn(m), x = a > m + '-01' ? a : m + '-01', y = b < `${m}-${n}` ? b : `${m}-${n}`;
        if (x <= y) share += (Math.round((utc(y) - utc(x)) / 864e5) + 1) / n;
      }
      return { ...e, amount: e.amount * share };
    }).filter(e => e.amount > 0);
  }
  function totals(p) {
    const lots = lotsOf(p);
    const t = {
      n: lots.length, gross: sum(lots, l => l.price), fee: sum(lots, feeOf),
      cost: sum(buysOf(p), b => b.amount), exp: sum(expOf(p), e => e.amount),
      miss: S.lives.filter(l => within(l, p) && !S.buys.some(b => b.live === l)).length
    };
    t.profit = t.gross - t.fee - t.cost - t.exp;
    return t;
  }
  const backOf = t => `ogni euro speso ne ha riportati ${(t.gross / t.cost).toFixed(2).replace('.', ',')}.`;
  const months = () => [...new Set(S.lives.map(l => l.slice(0, 7)))].reverse();
  const periodName = p => ({
    day: () => cap(day(p, { weekday: 'long', day: 'numeric', month: 'long' })), month: () => cap(month(p)), year: () => 'Anno ' + p,
    range: () => { const [a, b] = bounds(p); return `Dal ${short(a)} al ${short(b)}`; }
  })[kind(p)]();
  const head = (title, text, actions = '') => `<header class="head"><div><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</header>`;

  /* Selettore a segmenti con cursore che scorre */
  const seg = (id, label, opts, current) => `<div class="seg" id="${id}" role="group" aria-label="${label}"><span class="thumb" aria-hidden="true"></span>${opts.map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${v === current}">${n}</button>`).join('')}</div>`;
  function slide(box, target) {
    const t = $('.thumb', box);
    if (target) Object.assign(t.style, { width: target.offsetWidth + 'px', height: target.offsetHeight + 'px', transform: `translate(${target.offsetLeft}px,${target.offsetTop}px)` });
  }
  const moveSeg = (box, v) => { $$('button', box).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); slide(box, $('[aria-pressed=true]', box)); };
  function wireSeg(id, cb) {
    const box = $('#' + id);
    slide(box, $('[aria-pressed=true]', box));
    $$('button', box).forEach(b => { b.onclick = () => { moveSeg(box, b.dataset.v); cb(b.dataset.v); }; });
    return box;
  }

  /* Periodo: giorno 2026-12-18, mese 2026-12, anno 2026, intervallo 2026-11-01..2026-12-18 (massimo 3 mesi) */
  const arrow = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const LEFT = arrow('M15 5l-7 7 7 7'), RIGHT = arrow('M9 5l7 7-7 7');
  const livePicker = () => `<div class="live"><button class="step" data-step="-1" aria-label="Periodo precedente">${LEFT}</button><button class="open" id="open-picker" popovertarget="picker"><span id="period-name"></span>${arrow('M6 9l6 6 6-6')}</button><button class="step" data-step="1" aria-label="Periodo successivo">${RIGHT}</button></div>`;
  function neighbour(dir) {
    const k = kind(period);
    if (k === 'range') {
      const [a, b] = bounds(period), len = Math.round((utc(b) - utc(a)) / 864e5) + 1, na = addDays(a, dir * len), nb = addDays(b, dir * len);
      return (dir < 0 ? nb >= S.lives[0] : na <= last()) ? `${na}..${nb}` : null;
    }
    const list = k === 'day' ? S.lives : k === 'month' ? months().reverse() : years();
    return list[list.indexOf(period) + dir] || null;
  }
  let onPeriod = () => {};
  function wirePicker(cb) {
    const sync = () => {
      $('#period-name').textContent = periodName(period);
      $$('[data-step]').forEach(b => { b.disabled = !neighbour(Number(b.dataset.step)); });
    };
    onPeriod = p => { period = p; sync(); cb(); };
    $$('[data-step]').forEach(b => { b.onclick = () => { const p = neighbour(Number(b.dataset.step)); if (p) onPeriod(p); }; });
    sync();
  }

  const cal = { tab: 'day', month: '', year: '', start: null };
  const lastDay = () => last() > today() ? last() : today();
  const inReach = (a, b) => { const [x, y] = a < b ? [a, b] : [b, a]; return y < addMonths(x, 3); };
  function choose(p) { picker.hidePopover(); onPeriod(p); }
  function drawCalendar(dir = 0, focus = '') {
    const range = cal.tab === 'range', [from, to] = cal.start ? [cal.start, cal.start] : bounds(period);
    const amount = p => { const v = totals(p).profit; return `<small class="${v < 0 ? 'loss' : ''}">${eur0(v)}</small>`; };
    const top = (label, prev, next) => `<div class="cal-top"><button data-go="-1" aria-label="Indietro" ${prev ? '' : 'disabled'}>${LEFT}</button><strong aria-live="polite">${label}</strong><button data-go="1" aria-label="Avanti" ${next ? '' : 'disabled'}>${RIGHT}</button></div>`;
    let body;
    if (cal.tab === 'day' || range) {
      const m = cal.month, first = (utc(m + '-01').getUTCDay() + 6) % 7;
      const cells = Array.from({ length: daysIn(m) }, (_, i) => {
        const d = `${m}-${String(i + 1).padStart(2, '0')}`, live = S.lives.includes(d);
        const off = range ? d > lastDay() || (cal.start && !inReach(cal.start, d)) : !live;
        const picked = (range ? cal.start || kind(period) === 'range' : kind(period) === 'day') && d >= from && d <= to;
        const cls = [live ? 'has' : '', picked ? (range && d !== from && d !== to ? 'in' : 'on') : ''].join(' ');
        return `<button class="d ${cls}" data-d="${d}" ${i ? '' : `style="grid-column:${first + 1}"`} ${off ? 'disabled' : ''} aria-pressed="${!!picked}" aria-label="${day(d)}${live ? ', live, ' + eur0(totals(d).profit) : ''}">${i + 1}${live ? amount(d) : ''}</button>`;
      });
      const hint = !range ? 'Sono attivi i giorni con vendite.' : cal.start ? `Dal ${day(cal.start)}: ora scegli la fine, massimo 3 mesi.` : 'Scegli inizio e fine, massimo 3 mesi.';
      body = top(cap(month(m)), m > S.lives[0].slice(0, 7), m < lastDay().slice(0, 7)) + `<div class="week" aria-hidden="true">${['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map(x => `<span>${x}</span>`).join('')}</div><div class="days">${cells.join('')}</div>
        ${range ? '<div class="quick"><button class="btn" data-last="30">Ultimi 30 giorni</button><button class="btn" data-last="90">Ultimi 3 mesi</button></div>' : ''}<p class="cal-hint" aria-live="polite">${hint}</p>`;
    } else if (cal.tab === 'month') {
      const y = cal.year;
      body = top(y, y > years()[0], y < years().at(-1)) + `<div class="tiles">${Array.from({ length: 12 }, (_, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`, has = months().includes(m); return `<button data-p="${m}" ${has ? '' : 'disabled'} aria-pressed="${m === period}">${cap(day(m + '-01', { month: 'long' }))}${has ? amount(m) : ''}</button>`; }).join('')}</div>`;
    } else body = `<div class="tiles one">${years().map(y => `<button data-p="${y}" aria-pressed="${y === period}">${y}${amount(y)}</button>`).join('')}</div>`;

    if (!$('#cal-body')) {
      picker.innerHTML = seg('cal-tab', 'Tipo di periodo', [['day', 'Giorno'], ['month', 'Mese'], ['year', 'Anno'], ['range', 'Intervallo']], cal.tab) + '<div id="cal-body"></div>';
      wireSeg('cal-tab', v => { cal.tab = v; cal.start = null; drawCalendar(); });
    }
    const box = $('#cal-body');
    box.innerHTML = body;
    if (dir && motion()) gsap.from($('.days, .tiles', box), { x: dir * 28, opacity: 0, duration: .4, ease: 'expo.out', clearProps: 'all' });
    $$('[data-go]', box).forEach(b => { b.onclick = () => {
      const n = Number(b.dataset.go);
      if (cal.tab === 'month') cal.year = String(Number(cal.year) + n); else cal.month = addMonths(cal.month + '-01', n).slice(0, 7);
      drawCalendar(n, `[data-go="${n}"]`);
    }; });
    $$('[data-p]', box).forEach(b => { b.onclick = () => choose(b.dataset.p); });
    $$('[data-last]', box).forEach(b => { b.onclick = () => { const end = lastDay(); choose(`${b.dataset.last === '30' ? addDays(end, -29) : addDays(addMonths(end, -3), 1)}..${end}`); }; });
    const cells = $$('.d', box);
    cells.forEach((b, i) => {
      b.onclick = () => {
        const d = b.dataset.d;
        if (!range) return choose(d);
        if (!cal.start) { cal.start = d; return drawCalendar(0, `[data-d="${d}"]`); }
        const [a, z] = d < cal.start ? [d, cal.start] : [cal.start, d];
        cal.start = null;
        choose(`${a}..${z}`);
      };
      b.onmouseenter = b.onfocus = () => { if (cal.start) cells.forEach(c => { const d = c.dataset.d, [a, z] = b.dataset.d < cal.start ? [b.dataset.d, cal.start] : [cal.start, b.dataset.d]; c.classList.toggle('in', !c.disabled && d >= a && d <= z && d !== cal.start); }); };
      b.onkeydown = e => {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (!step) return;
        e.preventDefault();
        let j = i + step;
        while (cells[j]?.disabled) j += step;
        cells[j]?.focus();
      };
    });
    if (focus) ($(focus + ':not(:disabled)', box) || $('button:not(:disabled)', box))?.focus();
  }
  picker.addEventListener('beforetoggle', e => {
    if (e.newState !== 'open') return;
    const end = bounds(period)[1] > lastDay() ? last() : bounds(period)[1];
    Object.assign(cal, { tab: kind(period), month: end.slice(0, 7), year: end.slice(0, 4), start: null });
    picker.innerHTML = '';
    const r = $('#open-picker').getBoundingClientRect(), w = Math.min(400, innerWidth - 24);
    picker.style.top = r.bottom + 10 + 'px';
    picker.style.maxHeight = Math.min(560, innerHeight - r.bottom - 22) + 'px';
    picker.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
  });
  picker.addEventListener('toggle', e => {
    if (e.newState !== 'open') return;
    drawCalendar();
    ($('#cal-body [aria-pressed=true]') || $('#cal-tab button')).focus({ preventScroll: true });
  });
  addEventListener('scroll', () => { if (picker.matches(':popover-open')) picker.hidePopover(); }, { passive: true });

  /* Aggiornamento da TikTok. Automatico ogni 15 minuti, a mano al massimo ogni 2.
     Nella versione vera attesa e coda stanno sul server, una per negozio: piu' schede o persone non moltiplicano le richieste.
     Se TikTok risponde 429 o 36009002 il server rallenta e "until" si allunga. */
  const AUTO = 15 * 6e4, PAUSE = 2 * 6e4;
  let syncing = false;
  const syncedAt = () => Math.max(S.sync?.at || 0, Math.floor(Date.now() / AUTO) * AUTO);
  const pause = () => Math.max(0, Math.ceil(((S.sync?.until || 0) - Date.now()) / 1000));
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const syncButton = () => S.source !== 'tiktok' ? '' : `<button class="btn sync" id="sync">${arrow('M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.3L20 15.5M20 20v-4.5h-4.5')}<span>Aggiorna<small></small></span></button>`;
  function wireSync() {
    const b = $('#sync');
    if (!b) return;
    let timer;
    const draw = () => {
      clearTimeout(timer);
      if (!b.isConnected) return;
      const wait = pause();
      b.classList.toggle('busy', syncing);
      b.setAttribute('aria-disabled', syncing || wait > 0);
      $('small', b).textContent = syncing ? 'Chiedo a TikTok' : wait ? `di nuovo tra ${clock(wait)}` : `ultimo alle ${new Date(syncedAt()).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
      timer = setTimeout(draw, syncing || wait ? 500 : 15000);
    };
    b.onclick = async () => {
      if (syncing) return;
      if (pause()) return toast(`Dati appena aggiornati. Puoi richiederli tra ${clock(pause())}`);
      syncing = true;
      draw();
      await new Promise(r => setTimeout(r, 1600));
      syncing = false;
      const turn = (S.sync?.turn || 0) + 1, live = last(), n = Math.max(...lotsOf(live).map(l => l.n));
      // Nella demo un aggiornamento su due trova vendite nuove
      const fresh = turn % 2 ? Demo.makeLots(live, 2, 1.1, 700 + turn * 31 + n).map((l, i) => ({ ...l, id: `${live}-${n + i + 1}`, n: n + i + 1 })) : [];
      S.lots.push(...fresh);
      S.sync = { at: Date.now(), until: Date.now() + PAUSE, turn };
      save();
      draw();
      toast(fresh.length ? `${fresh.length === 1 ? 'Una vendita nuova' : fresh.length + ' vendite nuove'} da TikTok` : 'Tutto aggiornato, nessuna novità');
      if (fresh.length && b.isConnected) onPeriod(period);
    };
    draw();
  }

  /* Navigazione */
  const VIEWS = {
    dashboard: ['Dashboard', '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>', viewDashboard],
    vendite: ['Vendite', '<path d="M4 6h16M4 12h16M4 18h10"/>', viewSales],
    acquisti: ['Acquisti', '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>', () => viewBuys()],
    spese: ['Spese', '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', viewExpenses],
    report: ['Report', '<path d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h4"/>', viewReport],
    dati: ['Dati', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', viewSettings]
  };
  const ORDER = Object.keys(VIEWS);
  $('#nav').innerHTML = '<span class="thumb" aria-hidden="true"></span>' + Object.entries(VIEWS).map(([k, [n, d]]) =>
    `<a href="#${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg><span>${n}</span></a>`).join('');
  const view = () => VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard';
  const moveNav = () => slide($('#nav'), $('#nav [aria-current]'));

  /* Dashboard */
  function viewDashboard(delay = 0) {
    main.innerHTML = head('Dashboard', '', livePicker() + syncButton() + '<button class="btn" id="simulate">Simula una nuova live</button>') + `
      <section class="hero" id="hero" aria-label="Dall'incassato a quello che resta"><div class="hero-text"><p class="lead" id="lead"></p><div class="big" id="big"></div><p id="ratio"></p><div class="hero-alert" id="alert"></div></div><div class="flow" id="flow"></div></section>
      <section class="panel gap"><div class="phead"><div><h2 id="ex-title"></h2><p>Clicca una live per aprirla. Spese del mese escluse.</p></div>${seg('mode', 'Dettaglio del grafico', [['resta', 'Quanto resta'], ['confronto', 'Comprato e venduto']], mode)}</div>
        <div class="chart" id="lives"></div><div class="key" id="ex-key"></div></section>
      <div class="split gap"><section class="panel" id="bought"></section><section class="panel" id="tops"></section></div>`;
    const river = Charts.flow($('#flow'), eur0, v => { $('#big').textContent = eur(Math.abs(v)); });
    const chart = Charts.lives($('#lives'), { eur, eur0, onPick: p => onPeriod(p) });

    function drawChart() {
      const both = mode === 'confronto', key = (c, n) => `<span><i style="--c:${c}"></i>${n}</span>`;
      $('#ex-title').textContent = both ? 'Comprato e venduto, live per live' : 'Quanto è rimasto, live per live';
      $('#ex-key').innerHTML = both ? key(Charts.C.orange, 'Comprato') + key(Charts.C.blue, 'Venduto') : key(Charts.C.blue, 'In guadagno') + key(Charts.C.red, 'In perdita');
      const size = innerWidth < 640 ? (both ? 4 : 6) : 10, sel = S.lives.findLastIndex(l => within(l, period)), end = sel >= 0 && sel < S.lives.length - size ? Math.max(sel + 1, size) : S.lives.length;
      chart(S.lives.slice(Math.max(0, end - size), end).map(l => { const t = totals(l); return { id: l, on: within(l, period), label: short(l), value: +t.profit.toFixed(2), cost: t.cost, gross: t.gross, n: t.n }; }), both);
    }
    function draw(wait = 0) {
      const t = totals(period), one = kind(period) === 'day', list = buysOf(period);
      $('#lead').textContent = (t.profit < 0 ? 'Hai perso' : 'Ti restano') + (t.miss ? ', per ora' : '');
      $('#ratio').textContent = !t.n ? 'Nessuna vendita in questo periodo.' : !t.cost ? 'Prima delle tasse.' : `Hai comprato per ${eur0(t.cost)} e venduto per ${eur0(t.gross)}: ${backOf(t)} Prima delle tasse.`;
      $('#alert').innerHTML = t.miss ? `<p>${one ? 'Non hai ancora scritto quanto hai speso per questa live' : t.miss === 1 ? 'Per una live non hai scritto quanto hai speso' : `Per ${t.miss} live non hai scritto quanto hai speso`}: la cifra vera è più bassa.</p><button class="btn hot" id="fix">Scrivi quanto hai speso</button>` : '';
      const go = () => { buyFor = one ? period : S.lives.find(l => within(l, period) && !S.buys.some(b => b.live === l)) || ''; location.hash = 'acquisti'; };
      $('#fix')?.addEventListener('click', go);
      river.set(t, wait);
      $('#bought').innerHTML = `<div class="phead"><h2>${one ? 'Comprato per questa live' : 'Comprato nel periodo'}</h2><strong class="num">${eur(t.cost)}</strong></div>
        ${one ? `<ul class="chips">${list.map(b => `<li>${eur(b.amount)}</li>`).join('') || '<li class="muted">Ancora niente.</li>'}</ul>` : `<ul class="rows">${S.lives.filter(l => within(l, period)).slice(-5).reverse().map(l => `<li><span>${cap(day(l))}</span><strong class="num">${eur(totals(l).cost)}</strong></li>`).join('')}</ul>`}
        <button class="btn" id="add-buy">Aggiungi acquisto</button><p class="muted next">Già comprato per la prossima live: <b>${eur(sum(pending(), b => b.amount))}</b></p>`;
      $('#add-buy').onclick = () => { buyFor = one ? period : ''; location.hash = 'acquisti'; };
      const top = lotsOf(period).sort((a, b) => b.price - a.price).slice(0, 5);
      $('#tops').innerHTML = `<h2>Le vendite più alte</h2><ul class="rows">${top.map(l => `<li><span>${esc(l.name)}<small>asta ${l.n}, ${esc(l.buyer)}${one ? '' : ', ' + short(l.live)}</small></span><strong class="num">${eur(l.price)}</strong></li>`).join('') || '<li class="muted">Nessuna vendita.</li>'}</ul>`;
      drawChart();
    }
    wireSeg('mode', v => { mode = v; drawChart(); });
    wirePicker(draw);
    wireSync();
    draw(delay);
    $('#simulate').onclick = () => {
      const iso = addDays(last(), 7), lots = Demo.makeLots(iso, 56, 1.06, 9000 + S.lives.length * 53);
      // Quello che era "per la prossima live" passa a questa. Se e' poco, la demo aggiunge qualche lotto.
      const extra = sum(pending(), b => b.amount) < 300 ? [75, 100, 120, 160] : [];
      S.buys.push(...extra.map((amount, i) => ({ id: `b${iso}-${i}`, amount, note: '', live: null })));
      pending().forEach(b => { b.live = iso; });
      S.lives.push(iso);
      S.lots.push(...lots);
      save();
      onPeriod(iso);
      toast(`Nuova live: ${lots.length} vendite, ${eur0(totals(iso).cost)} di acquisti`);
    };
    leave = () => river.destroy();
  }

  /* Server simulato. Nella versione vera e' una chiamata tipo
     GET /api/vendite?da=&a=&ordine=&cerca=&cursore=&limite=
     Ricerca, ordine e somme si calcolano sul database: il browser riceve solo una pagina alla volta. */
  const Server = {
    async sales({ period: p, sort: o, q, cursor = 0, limit = 24 }) {
      await new Promise(r => setTimeout(r, 260 + Math.random() * 200));
      const text = q.trim().toLowerCase();
      const all = lotsOf(p).filter(l => (l.name + ' ' + l.buyer).toLowerCase().includes(text)).sort(o === 'alte' ? (a, b) => b.price - a.price : (a, b) => b.live.localeCompare(a.live) || a.n - b.n);
      return { items: all.slice(cursor, cursor + limit), next: cursor + limit < all.length ? cursor + limit : null, total: all.length, gross: sum(all, l => l.price), fee: sum(all, feeOf) };
    }
  };

  /* Vendite: schede o elenco, caricate a pagine mentre si scorre */
  function viewSales() {
    main.innerHTML = head('Vendite', 'Ogni asta vinta è un ordine TikTok Shop: arriva da sola, con la sua commissione.', livePicker() + syncButton()) + `
      <div class="tools"><input id="q" type="search" placeholder="Cerca titolo o acquirente" aria-label="Cerca titolo o acquirente" value="${esc(query)}">
        ${seg('sort', 'Ordine', [['asta', 'In ordine di asta'], ['alte', 'Prezzo più alto']], sort)}</div>
      <div class="sumbar"><p class="sumline" id="sumline" aria-live="polite"></p>${seg('layout', 'Aspetto', [['schede', 'Schede'], ['elenco', 'Elenco']], layout)}</div>
      <div id="rows"></div><div id="more" class="more" role="status"></div>`;
    const rows = $('#rows'), more = $('#more');
    let ticket = 0, next = null, busy = false, group = '', seen = 0;

    const about = l => `asta ${l.n}, ${esc(l.buyer)}${sort === 'alte' ? ', ' + short(l.live) : ''}`;
    const card = l => `<article class="sale"><header><h3>${esc(l.name)}<small>${about(l)}</small></h3><strong>${eur(l.price)}</strong></header>
        <dl><div><dt>Commissione</dt><dd>${eur(feeOf(l))}</dd></div><div><dt>Ti arrivano</dt><dd>${eur(l.price - feeOf(l))}</dd></div></dl></article>`;
    const line = l => `<tr><td>${esc(l.name)}<small>${about(l)}</small></td><td class="num">${eur(l.price)}</td><td class="num hide-s">${eur(-feeOf(l))}</td><td class="num"><strong>${eur(l.price - feeOf(l))}</strong></td></tr>`;
    const ghost = n => `<div class="sales-grid ghosts" aria-hidden="true">${'<div class="sale ghost"></div>'.repeat(n)}</div>`;

    function append(items) {
      const fresh = [];
      for (const l of items) {
        const g = sort === 'alte' ? 'alte' : l.live;
        if (g !== group) {
          group = g;
          const title = `<h2 class="day-title">${sort === 'alte' ? 'Dalla più alta' : cap(day(l.live, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>`;
          rows.insertAdjacentHTML('beforeend', title + (layout === 'schede' ? '<div class="sales-grid"></div>' : '<div class="panel"><table class="sales"><thead><tr><th>Vendita</th><th class="num">Prezzo</th><th class="num hide-s">Commissione</th><th class="num">Ti arrivano</th></tr></thead><tbody></tbody></table></div>'));
        }
        const box = layout === 'schede' ? rows.lastElementChild : $('tbody', rows.lastElementChild);
        box.insertAdjacentHTML('beforeend', layout === 'schede' ? card(l) : line(l));
        fresh.push(box.lastElementChild);
      }
      if (motion() && fresh.length) gsap.from(fresh, { opacity: 0, y: 16, duration: .5, ease: 'expo.out', stagger: .015, clearProps: 'all' });
    }
    async function load(reset = false) {
      if (busy && !reset) return;
      const mine = reset ? ++ticket : ticket;
      busy = true;
      if (reset) { rows.classList.add('stale'); next = null; if (!rows.children.length) rows.innerHTML = ghost(9); } else more.innerHTML = ghost(3);
      const r = await Server.sales({ period, sort, q: query, cursor: reset ? 0 : next });
      if (mine !== ticket || !rows.isConnected) return; // e' gia' partita una ricerca piu' recente
      if (reset) { rows.innerHTML = ''; rows.classList.remove('stale'); group = ''; seen = 0; }
      $('#sumline').innerHTML = !r.total ? '' : `<strong>${r.total}</strong> ${r.total === 1 ? 'vendita' : 'vendite'}, incassati <strong>${eur(r.gross)}</strong>, tolte le commissioni <strong>${eur(r.gross - r.fee)}</strong>`;
      append(r.items);
      seen += r.items.length;
      next = r.next;
      busy = false;
      if (!r.total) rows.innerHTML = '<p class="empty">Nessuna vendita trovata. Prova un altro periodo o un\'altra parola.</p>';
      more.textContent = next === null ? (r.total > 24 ? `Hai visto tutte le ${r.total} vendite` : '') : `${seen} di ${r.total}`;
      eye.unobserve(more); // riparte da capo: senza, uno scorrimento durante il caricamento andrebbe perso
      if (next !== null) eye.observe(more);
    }
    const eye = new IntersectionObserver(e => { if (e[0].isIntersecting && next !== null) load(); }, { rootMargin: '500px' });

    let wait;
    $('#q').oninput = e => { query = e.target.value; clearTimeout(wait); wait = setTimeout(() => load(true), 250); };
    wireSeg('sort', v => { sort = v; load(true); });
    wireSeg('layout', v => { layout = v; rows.innerHTML = ''; load(true); });
    wirePicker(() => load(true));
    wireSync();
    load(true);
    leave = () => { ticket++; eye.disconnect(); clearTimeout(wait); };
  }

  /* Acquisti: solo importi, senza nomi. "35 + 50 + 75" o "35 50 75" valgono tre lotti. */
  const amounts = s => { const a = s.trim().split(/[+;\s]+/).filter(Boolean).map(parse); return a.length && a.every(n => n > 0) ? a : null; };
  function viewBuys(openId) {
    const groups = [['', 'Per la prossima live'], ...[...S.lives].reverse().map(l => [l, cap(day(l, { weekday: 'long', day: 'numeric', month: 'long' }))])];
    const mine = id => S.buys.filter(b => (b.live || '') === id);
    if (openId === undefined) openId = buyFor;
    main.innerHTML = head('Acquisti', 'Scrivi solo quanto hai speso. Niente nomi, niente magazzino da scaricare.') + `
      <section class="panel"><form id="calc" class="calc" autocomplete="off">
        <label class="field">Quanto hai speso?<input id="amounts" inputmode="text" placeholder="35 + 50 + 75 + 100" aria-describedby="calc-out"></label>
        <label class="field">Per quale live<select id="for">${groups.map(([id, n]) => `<option value="${id}" ${id === buyFor ? 'selected' : ''}>${id ? n : 'La prossima'}</option>`).join('')}</select></label>
        <label class="field">Nota, se vuoi<input id="note" maxlength="60" placeholder="Es. preso in fiera"></label>
        <button class="btn pri">Aggiungi</button><p id="calc-out" class="calc-out" aria-live="polite"></p></form></section>
      <section class="panel gap buys"><div class="buy-head" aria-hidden="true"><span>Live</span><span class="num">Comprato</span><span class="num">Venduto</span><span class="num hide-s">Resta</span></div>
        ${groups.map(([id, n]) => {
          const list = mine(id), t = id ? totals(id) : null, tot = sum(list, b => b.amount);
          return `<details data-live="${id}" ${id === openId ? 'open' : ''}><summary><span>${n}<small>${list.length ? list.length + (list.length === 1 ? ' lotto' : ' lotti') : 'niente di scritto'}</small></span><span class="num" data-l="Comprato">${eur(tot)}</span><span class="num" data-l="Venduto">${t ? eur(t.gross) : ''}</span><strong class="num hide-s">${t ? money(t.profit) : ''}</strong></summary>
            <ul class="rows">${list.map(b => `<li><span class="num">${eur(b.amount)}${b.note ? `<small>${esc(b.note)}</small>` : ''}</span><button class="link" data-del="${b.id}" aria-label="Rimuovi ${eur(b.amount)}">Rimuovi</button></li>`).join('') || '<li class="muted">Scrivi qui sopra quanto hai speso.</li>'}</ul></details>`;
        }).join('')}</section>`;
    const f = $('#calc'), field = $('#amounts'), out = $('#calc-out');
    const hint = () => { const a = amounts(field.value); out.innerHTML = a ? `${a.length === 1 ? '1 lotto' : a.length + ' lotti'}, totale <b>${eur(sum(a, n => n))}</b>` : 'Uno alla volta o tutti insieme, separati da + o da uno spazio.'; };
    field.oninput = hint;
    hint();
    $('#for').onchange = e => { buyFor = e.target.value; };
    f.onsubmit = e => {
      e.preventDefault();
      const a = amounts(field.value);
      if (!a) { field.focus(); return toast('Scrivi solo importi, per esempio 35 + 50 + 75'); }
      const note = $('#note').value.trim(), id = Date.now();
      S.buys.push(...a.map((amount, i) => ({ id: `n${id}-${i}`, amount, note, live: buyFor || null })));
      save();
      viewBuys(buyFor);
      toast(`Aggiunti ${eur(sum(a, n => n))}`);
      $('#amounts').focus({ preventScroll: true });
    };
    $$('[data-del]').forEach(b => { b.onclick = () => { const x = S.buys.find(y => y.id === b.dataset.del); S.buys = S.buys.filter(y => y !== x); save(); viewBuys(x.live || ''); $(`details[open] summary`)?.focus({ preventScroll: true }); toast(`Tolti ${eur(x.amount)}`); }; });
  }

  /* Spese */
  function viewExpenses() {
    const of = kind => S.expenses.filter(e => e.kind === kind);
    const list = kind => of(kind).map(e => `<li><span>${esc(e.name)}<small>${kind === 'mese' ? 'da ' + month(e.date.slice(0, 7)) : day(e.date)}</small></span><span class="actions"><strong class="num">${eur(e.amount)}</strong><button class="link" data-del="${e.id}" aria-label="Rimuovi ${esc(e.name)}">Rimuovi</button></span></li>`).join('') || '<li class="muted">Nessuna spesa.</li>';
    main.innerHTML = head('Spese', 'Quello che paghi oltre alla merce. Entra nei risultati di mese, anno e intervallo, non della singola live.', '<button class="btn pri" id="add">Aggiungi spesa</button>') + `
      <div class="cols"><section class="panel"><div class="phead"><h2>Ogni mese</h2><strong class="num">${eur(sum(of('mese'), e => e.amount))}</strong></div><ul class="rows">${list('mese')}</ul></section>
      <section class="panel"><div class="phead"><h2>Una volta sola</h2><strong class="num">${eur(sum(of('una'), e => e.amount))}</strong></div><ul class="rows">${list('una')}</ul></section></div>`;
    $$('[data-del]').forEach(b => {
      b.onclick = () => { S.expenses = S.expenses.filter(e => e.id !== b.dataset.del); save(); viewExpenses(); toast('Spesa rimossa'); };
    });
    $('#add').onclick = () => {
      open(`<h2 id="dlg-title">Aggiungi spesa</h2><form class="form">
        <label class="field">Descrizione<input name="name" required maxlength="80" placeholder="Es. Buste imbottite"></label>
        <div class="two"><label class="field">Importo<input name="amount" inputmode="decimal" required placeholder="0,00"></label><label class="field">Frequenza<select name="kind"><option value="una">Una volta</option><option value="mese">Ogni mese</option></select></label></div>
        <label class="field">Data<input name="date" type="date" required value="${today()}"></label>
        <div class="actions"><button type="button" class="btn" data-close>Annulla</button><button class="btn pri">Aggiungi spesa</button></div></form>`);
      const f = $('form', dlg);
      f.onsubmit = e => {
        e.preventDefault();
        const x = f.elements, a = parse(x.amount.value);
        if (!(a >= 0)) return toast('Scrivi un importo, per esempio 24,90');
        S.expenses.push({ id: 'e' + Date.now(), name: x.name.value.trim() || 'Senza nome', amount: a, kind: x.kind.value, date: x.date.value });
        save();
        dlg.close();
        viewExpenses();
        toast('Spesa aggiunta');
      };
    };
  }

  /* Report */
  function viewReport() {
    if (!months().includes(reportMonth)) reportMonth = months()[0];
    main.innerHTML = head('Report', 'Il riepilogo da tenere o da mandare a chi segue i conti.', '<button class="btn" id="print">Stampa o salva PDF</button><button class="btn pri" id="csv">Scarica per Excel</button>') + `
      ${seg('months', 'Mese', months().slice(0, 4).reverse().map(m => [m, cap(day(m + '-01', { month: 'long' }))]), reportMonth)}<div id="rep" class="gap"></div>`;
    const draw = () => {
      const m = reportMonth, t = totals(m);
      const rows = [['Incassato', t.gross], ['Commissioni TikTok', -t.fee], ['Acquisti di merce', -t.cost], ['Spese del mese', -t.exp]];
      $('#rep').innerHTML = `<section class="panel"><h2>${cap(month(m))}</h2><table style="margin-top:12px"><tbody><tr><td>Vendite</td><td class="num">${t.n}</td></tr>${rows.map(([n, v]) => `<tr><td>${n}</td><td class="num">${eur(v)}</td></tr>`).join('')}
        <tr><td><strong>Utile prima delle tasse</strong></td><td class="num"><strong>${money(t.profit)}</strong></td></tr></tbody></table>
        ${t.miss ? `<p class="muted" style="margin-top:16px">Provvisorio: ${t.miss === 1 ? 'per una live non hai' : `per ${t.miss} live non hai`} scritto quanto hai speso.</p>` : ''}</section>
        <section class="panel gap"><h2>Le live del mese</h2><div class="scroll" style="margin-top:12px"><table><thead><tr><th>Live</th><th class="num hide-s">Vendite</th><th class="num hide-s">Comprato</th><th class="num">Venduto</th><th class="num">Resta</th></tr></thead>
        <tbody>${S.lives.filter(l => l.startsWith(m)).map(l => { const x = totals(l); return `<tr><td>${cap(day(l, { weekday: 'long', day: 'numeric' }))}</td><td class="num hide-s">${x.n}</td><td class="num hide-s">${eur(x.cost)}</td><td class="num">${eur(x.gross)}</td><td class="num">${money(x.profit)}</td></tr>`; }).join('')}</tbody></table></div></section>`;
    };
    draw();
    wireSeg('months', v => { reportMonth = v; draw(); if (motion()) gsap.from('#rep', { opacity: .2, y: 8, duration: .4, ease: 'expo.out', clearProps: 'all' }); });
    $('#print').onclick = () => print();
    $('#csv').onclick = () => {
      const n = v => v === null ? '' : v.toFixed(2).replace('.', ',');
      const q = s => `"${String(s).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const lines = [...lotsOf(reportMonth).map(l => ['Vendita', l.live, q(l.name), n(l.price), n(-feeOf(l))]), ...buysOf(reportMonth).map(b => ['Acquisto', b.live, q(b.note || 'Lotto'), n(-b.amount), ''])].map(r => r.join(';'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + ['Tipo;Live;Voce;Importo;Commissione', ...lines].join('\r\n')], { type: 'text/csv' }));
      a.download = `report-${reportMonth}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast('File scaricato');
    };
  }

  /* Dati */
  function viewSettings() {
    const src = [
      ['tiktok', 'Collegamento a TikTok Shop', 'Vendite e commissioni si aggiornano da sole. Richiede l\'autorizzazione di TikTok.'],
      ['file', 'File esportato da Seller Center', 'Carichi il file dopo la live. Il resto funziona allo stesso modo.']
    ];
    main.innerHTML = head('Dati', 'Da dove arrivano le vendite e come si aggiornano.') + `
      <div class="cols"><section class="panel"><h2>Origine delle vendite</h2>
        <form id="src" style="margin-top:8px">${src.map(([v, n, d]) => `<label class="opt"><input type="radio" name="s" value="${v}" ${S.source === v ? 'checked' : ''}><span>${n}<small>${d}</small></span></label>`).join('')}</form>
        <h2 class="gap">Chi mette cosa</h2><ul class="rows">
          <li><span>Prezzo, ordine e acquirente<small>ogni asta vinta è un ordine TikTok Shop</small></span><span>Da TikTok</span></li>
          <li><span>Commissioni e trattenute<small>l'importo vero di ogni ordine, stimato finché TikTok non lo paga</small></span><span>Da TikTok</span></li>
          <li><span>Spedizione<small>la paga l'acquirente, la gestisce TikTok</small></span><span>Fuori dal conto</span></li>
          <li><span>Acquisti di merce<small>solo il totale speso per ogni live</small></span><span>Tu</span></li>
          <li><span>Spese extra<small>materiale, abbonamenti, attrezzatura</small></span><span>Tu</span></li></ul></section>
      <section class="panel"><h2>Aggiornamento</h2><ul class="rows">
          <li><span>Automatico<small>anche quando non sei collegato</small></span><span>Ogni 15 minuti</span></li>
          <li><span>A mano, con Aggiorna<small>quando vuoi dati freschi</small></span><span>Ogni 2 minuti</span></li>
          <li><span>Se TikTok chiede di rallentare<small>i dati già scaricati restano visibili</small></span><span>Aspettiamo noi</span></li></ul></section></div>`;
    $('#src').onchange = e => { S.source = e.target.value; save(); toast('Origine aggiornata'); };
  }

  /* Finestre e avvisi */
  function open(html) {
    dlg.innerHTML = html;
    $('[data-close]', dlg).onclick = () => dlg.close();
    dlg.showModal();
    $('input', dlg)?.focus();
  }
  let timer;
  function toast(m) {
    const t = $('#toast');
    t.textContent = m;
    t.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => t.classList.remove('on'), 3400);
  }

  /* Cambio pagina: il contenuto entra dal lato della sezione scelta */
  let shown = -1;
  function render(delay = 0) {
    const v = view(), i = ORDER.indexOf(v), dir = shown < 0 || shown === i ? 0 : Math.sign(i - shown);
    leave?.();
    leave = null;
    Charts.clear();
    $$('#nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    moveNav();
    VIEWS[v][2](delay);
    if (dir && motion()) gsap.fromTo(main, { opacity: 0, x: dir * 36 }, { opacity: 1, x: 0, duration: .55, ease: 'expo.out', overwrite: true, clearProps: 'all' });
    shown = i;
  }

  /* Accesso: carte con i prezzi delle ultime aste. Entrando, lo sfondo si chiude nella testata della dashboard. */
  const SPOTS = [[-246, 44, -15, 'var(--gold)'], [250, 52, 14, 'var(--orange)'], [-88, -34, -5, 'oklch(0.86 0.05 250)'], [82, -10, 5, '#fff']];
  let parallax = null;
  function showLogin() {
    const top = lotsOf(last()).sort((a, b) => b.price - a.price).filter((l, i, a) => a.findIndex(x => x.name === l.name) === i).slice(0, 4).reverse();
    $('#deck').innerHTML = top.map((l, i) => `<div class="tcard" style="--c:${SPOTS[i][3]}"><span>${esc(l.name)}</span><div><b>${eur(l.price)}</b><small>partita da 1 €</small></div></div>`).join('');
    login.hidden = false;
    login.style.clipPath = '';
    app.inert = true;
    document.body.style.overflow = 'hidden';
    const cards = $$('.tcard'), k = innerWidth < 960 ? .62 : 1;
    const rest = i => ({ x: SPOTS[i][0] * k, y: SPOTS[i][1] * k, rotation: SPOTS[i][2] });
    if (!window.gsap) return;
    if (!motion()) return cards.forEach((c, i) => gsap.set(c, rest(i)));
    gsap.set('.login-form > *', { opacity: 1, y: 0 });
    cards.forEach((c, i) => gsap.fromTo(c, { x: 0, y: innerHeight * .9, rotation: 0, rotationY: -70, opacity: 1 }, { ...rest(i), rotationY: 0, duration: 1.3, delay: .1 + i * .11, ease: 'expo.out' }));
    gsap.from('.login-form > *', { y: 18, duration: .8, delay: .15, ease: 'expo.out', stagger: .05 });
    const turn = cards.map((c, i) => [gsap.quickTo(c, 'rotationY', { duration: .9, ease: 'power3' }), gsap.quickTo(c, 'rotationX', { duration: .9, ease: 'power3' }), 9 + i * 3]);
    parallax = e => { const px = e.clientX / innerWidth - .5, py = e.clientY / innerHeight - .5; turn.forEach(([ry, rx, a]) => { ry(px * a * 2); rx(-py * a * 1.6); }); };
    gsap.delayedCall(1.7, () => { if (parallax) login.addEventListener('pointermove', parallax); });
  }
  function enter() {
    try { sessionStorage.setItem('fedeguyc-in', '1'); } catch (e) { /* si rientra a mano */ }
    if (parallax) login.removeEventListener('pointermove', parallax);
    parallax = null;
    const done = () => { login.hidden = true; login.style.clipPath = ''; if (window.gsap) gsap.set('#logo, #login-logo, .login-form > *', { clearProps: 'all' }); main.focus({ preventScroll: true }); };
    app.inert = false;
    document.body.style.overflow = '';
    if (location.hash !== '#dashboard') history.replaceState(null, '', '#dashboard');
    scrollTo(0, 0);
    shown = -1;
    Charts.forget();
    const animate = motion();
    render(animate ? .75 : 0);
    if (!animate) return done();
    const h = $('#hero').getBoundingClientRect(), a = $('#login-logo').getBoundingClientRect(), b = $('#logo').getBoundingClientRect();
    const box = { t: 0, r: 0, b: 0, l: 0, c: 0 };
    gsap.killTweensOf('.tcard, .login-form > *');
    gsap.timeline({ onComplete: done })
      .to('.login-form > *', { opacity: 0, y: -14, duration: .3, stagger: .02, ease: 'power2.in' }, 0)
      .to('.tcard', { x: i => (i % 2 ? 1 : -1) * innerWidth * .5, y: -innerHeight, rotation: i => (i % 2 ? 40 : -40), duration: .75, stagger: .04, ease: 'power3.in' }, 0)
      .to(box, { t: h.top, l: h.left, r: innerWidth - h.right, b: Math.max(0, innerHeight - h.bottom), c: 28, duration: .95, ease: 'expo.inOut', onUpdate: () => { login.style.clipPath = `inset(${box.t}px ${box.r}px ${box.b}px ${box.l}px round ${box.c}px)`; } }, .3)
      .from('#logo', { x: a.left - b.left, y: a.top - b.top, scale: a.width / b.width, transformOrigin: '0 0', duration: .95, ease: 'expo.inOut' }, .3)
      .from('#nav, #logout, .head', { opacity: 0, y: -12, duration: .5, ease: 'expo.out', stagger: .06, clearProps: 'all' }, .95)
      .to(login, { opacity: 0, duration: .3, clearProps: 'opacity' }, 1.25);
  }
  $('#login-form').onsubmit = e => { e.preventDefault(); enter(); };
  $('#pw-toggle').onclick = e => {
    const i = $('[name=password]'), on = i.type === 'password';
    i.type = on ? 'text' : 'password';
    e.currentTarget.textContent = on ? 'Nascondi' : 'Mostra';
    e.currentTarget.setAttribute('aria-pressed', on);
  };
  $('#logout').onclick = () => { try { sessionStorage.removeItem('fedeguyc-in'); } catch (e) { /* niente da rimuovere */ } showLogin(); $('.login .btn').focus(); };

  /* Avvio */
  window.gsap?.ticker.lagSmoothing(0); // le animazioni durano sempre il tempo previsto
  $('.skip').onclick = e => { e.preventDefault(); main.focus(); };
  addEventListener('hashchange', () => { if (dlg.open) dlg.close(); render(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
  const realign = () => { moveNav(); $$('.seg').forEach(b => slide(b, $('[aria-pressed=true]', b))); };
  addEventListener('resize', realign);
  document.fonts?.ready.then(realign);
  $('#reset').onclick = () => { S = Demo.reset(); period = last(); sort = 'asta'; query = ''; mode = 'resta'; buyFor = ''; render(); toast('Demo ripristinata'); };
  let inside = false;
  try { inside = sessionStorage.getItem('fedeguyc-in') === '1'; } catch (e) { /* si parte dall'accesso */ }
  render();
  if (!inside) showLogin();
})();
