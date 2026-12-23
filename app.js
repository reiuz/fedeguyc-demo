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

  let period = last().slice(0, 4), sort = 'asta', query = '', reportMonth = null, layout = 'schede', leave = null;

  /* Calcoli: un solo punto da cui passano tutti i numeri */
  const feeOf = l => l.price * S.fee / 100;
  /* La spedizione la paga l'acquirente e la gestisce TikTok: non entra ne' nell'incassato ne' nei costi. */
  /* I lotti contano nel giorno in cui li compra e non si legano a una live: si mescolano e possono avanzare. */
  const buysOf = p => S.buys.filter(b => within(b.date, p));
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
  /* Conto di ogni live: lotti comprati dalla live precedente, venduto dagli ordini, guadagno.
     L'avanzo e' facoltativo: se c'e', quella merce non pesa su questa live ma sulla prossima. TikTok non puo' dircelo. */
  function rounds() {
    let from = '', start = 0;
    return S.lives.map(live => {
      const lots = lotsOf(live), gross = sum(lots, l => l.price), net = gross - sum(lots, feeOf);
      const bought = sum(S.buys.filter(b => b.date > from && b.date <= live), b => b.amount), left = S.left[live] ?? null;
      const r = { live, start, bought, gross, net, left, most: start + bought, gain: net - (start + bought - (left || 0)) };
      from = live; start = left || 0;
      return r;
    }).reverse();
  }
  function totals(p) {
    const lots = lotsOf(p);
    const t = {
      n: lots.length, gross: sum(lots, l => l.price), fee: sum(lots, feeOf),
      cost: sum(buysOf(p), b => b.amount), exp: sum(expOf(p), e => e.amount)
    };
    t.net = t.gross - t.fee;
    t.profit = t.net - t.cost - t.exp;
    return t;
  }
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
  let onPeriod = () => {}, days = true;
  function wirePicker(cb, withDays = true) {
    days = withDays;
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
    const amount = p => { const t = totals(p), v = p.length === 10 ? t.net : t.profit; return `<small class="${v < 0 ? 'loss' : ''}">${eur0(v)}</small>`; };
    const top = (label, prev, next) => `<div class="cal-top"><button data-go="-1" aria-label="Indietro" ${prev ? '' : 'disabled'}>${LEFT}</button><strong aria-live="polite">${label}</strong><button data-go="1" aria-label="Avanti" ${next ? '' : 'disabled'}>${RIGHT}</button></div>`;
    let body;
    if (cal.tab === 'day' || range) {
      const m = cal.month, first = (utc(m + '-01').getUTCDay() + 6) % 7;
      const cells = Array.from({ length: daysIn(m) }, (_, i) => {
        const d = `${m}-${String(i + 1).padStart(2, '0')}`, live = S.lives.includes(d);
        const off = range ? d > lastDay() || (cal.start && !inReach(cal.start, d)) : !live;
        const picked = (range ? cal.start || kind(period) === 'range' : kind(period) === 'day') && d >= from && d <= to;
        const cls = [live ? 'has' : '', picked ? (range && d !== from && d !== to ? 'in' : 'on') : ''].join(' ');
        return `<button class="d ${cls}" data-d="${d}" ${i ? '' : `style="grid-column:${first + 1}"`} ${off ? 'disabled' : ''} aria-pressed="${!!picked}" aria-label="${day(d)}${live ? ', live, arrivati ' + eur0(totals(d).net) : ''}">${i + 1}${live ? amount(d) : ''}</button>`;
      });
      const hint = !range ? 'Sono attivi i giorni con vendite.' : cal.start ? `Dal ${day(cal.start)}: ora scegli la fine, massimo 3 mesi.` : 'Scegli inizio e fine, massimo 3 mesi.';
      body = top(cap(month(m)), m > S.lives[0].slice(0, 7), m < lastDay().slice(0, 7)) + `<div class="week" aria-hidden="true">${['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map(x => `<span>${x}</span>`).join('')}</div><div class="days">${cells.join('')}</div>
        ${range ? '<div class="quick"><button class="btn" data-last="30">Ultimi 30 giorni</button><button class="btn" data-last="90">Ultimi 3 mesi</button></div>' : ''}<p class="cal-hint" aria-live="polite">${hint}</p>`;
    } else if (cal.tab === 'month') {
      const y = cal.year;
      body = top(y, y > years()[0], y < years().at(-1)) + `<div class="tiles">${Array.from({ length: 12 }, (_, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`, has = months().includes(m); return `<button data-p="${m}" ${has ? '' : 'disabled'} aria-pressed="${m === period}">${cap(day(m + '-01', { month: 'long' }))}${has ? amount(m) : ''}</button>`; }).join('')}</div>`;
    } else body = `<div class="tiles one">${years().map(y => `<button data-p="${y}" aria-pressed="${y === period}">${y}${amount(y)}</button>`).join('')}</div>`;

    if (!$('#cal-body')) {
      picker.innerHTML = seg('cal-tab', 'Tipo di periodo', [...(days ? [['day', 'Giorno']] : []), ['month', 'Mese'], ['year', 'Anno'], ['range', 'Intervallo']], cal.tab) + '<div id="cal-body"></div>';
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
    live: ['Live', '<path d="M4 6h16M4 12h16M4 18h10"/>', viewSales],
    lotti: ['Lotti', '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>', () => viewBuys()],
    spese: ['Spese', '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', viewExpenses],
    report: ['Report', '<path d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h4"/>', viewReport],
    dati: ['Dati', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', viewSettings]
  };
  const ORDER = Object.keys(VIEWS);
  $('#nav').innerHTML = '<span class="thumb" aria-hidden="true"></span>' + Object.entries(VIEWS).map(([k, [n, d]]) =>
    `<a href="#${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg><span>${n}</span></a>`).join('');
  const view = () => VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard';
  const moveNav = () => slide($('#nav'), $('#nav [aria-current]'));

  /* Dashboard: il giro dei soldi. I lotti si mescolano tra una live e l'altra, quindi il guadagno si legge sul periodo. */
  function viewDashboard(delay = 0) {
    if (kind(period) === 'day') period = period.slice(0, 7);
    main.innerHTML = head('Dashboard', '', livePicker() + syncButton() + '<button class="btn" id="simulate">Simula una nuova live</button>') + `
      <section class="hero" id="hero" aria-label="Dall'incassato a quello che resta"><div class="hero-text"><p class="lead" id="lead"></p><div class="big" id="big"></div><p id="ratio"></p></div><div class="flow" id="flow"></div></section>
      <section class="panel gap" id="rounds"></section>
      <section class="panel gap"><h2>Quando rientri della spesa</h2><p class="muted sub" id="turn-text"></p>
        <div class="chart" id="turn"></div><div class="key"><span><i style="--c:${Charts.C.orange}"></i>Compri un lotto, scende</span><span><i style="--c:${Charts.C.blue}"></i>Fai una live, sale</span></div></section>`;
    const river = Charts.flow($('#flow'), eur0, v => { $('#big').textContent = eur(Math.abs(v)); });
    const line = Charts.turn($('#turn'), { eur, eur0, day });

    function draw(wait = 0) {
      const t = totals(period);
      $('#lead').textContent = t.profit < 0 ? 'Sei sotto di' : 'Sei sopra di';
      $('#ratio').textContent = !t.n && !t.cost ? 'Nessun movimento in questo periodo.' : `Hai speso ${eur0(t.cost)} in lotti e te ne sono rientrati ${eur0(t.net)}, tolte le commissioni.${t.cost ? ` Ogni 100 € di lotti ne tornano ${Math.round(t.net / t.cost * 100)}.` : ''} Prima delle tasse.`;
      river.set(t, wait);
      let sum0 = 0;
      const moves = [...buysOf(period).map(b => ({ date: b.date, v: -b.amount, what: b.note || 'Lotto' })), ...S.lives.filter(l => within(l, period)).map(l => ({ date: l, v: totals(l).net, what: 'Live' }))]
        .sort((a, b) => a.date.localeCompare(b.date) || a.v - b.v).map(m => ({ ...m, total: sum0 += m.v }));
      const low = Math.min(0, ...moves.map(m => m.total)), back = moves.find((m, i) => m.total >= 0 && moves.slice(0, i).some(x => x.total < 0));
      $('#turn-text').textContent = !moves.length ? 'Nessun movimento in questo periodo.' : back ? `Sei arrivato a ${eur0(-low)} sotto, poi con la live del ${day(back.date)} sei tornato in pari. Spese escluse.` : sum0 < 0 ? `Mancano ${eur0(-sum0)} per rientrare di quello che hai speso. Spese escluse.` : 'Lotti comprati e live, uno dopo l\'altro. Spese escluse.';
      line(moves);
      drawRounds();
    }
    let every = false, editing = null;
    function drawRounds() {
      const all = rounds(), list = all.filter(r => within(r.live, period)), shown = every ? list : list.slice(0, 5);
      const ahead = sum(S.buys.filter(b => b.date > last()), b => b.amount), carried = all[0]?.left || 0;
      const cell = (n, v, note = '', cls = '') => `<div class="${cls}"><dt>${n}</dt><dd>${v}${note ? `<small>${note}</small>` : ''}</dd></div>`;
      const row = (r, i) => {
        const now = r === all[0], write = now ? r.left === null || editing === r.live : editing === r.live;
        return `<article class="round ${now ? 'now' : ''}"><h3>${cap(day(r.live, { weekday: 'long', day: 'numeric', month: 'long' }))}${now ? '<small>ultima live</small>' : ''}</h3>
          <dl>${cell('Comprato', eur(r.bought), r.start ? `più ${eur0(r.start)} avanzati prima` : '')}${cell('Venduto', eur(r.gross), `${eur0(r.net)} senza commissioni`)}${cell(r.gain < 0 ? 'Hai perso' : 'Hai guadagnato', `<span class="${r.gain < 0 ? 'loss' : ''}">${eur(Math.abs(r.gain))}</span>`, '', 'gain')}
          ${write ? '' : cell('Avanzato', r.left === null ? `<button class="link" data-edit="${r.live}">Scrivi, se vuoi</button>` : `${eur(r.left)} <button class="link" data-edit="${r.live}">Correggi</button>`)}</dl>
          ${write ? `<form class="left-over" data-live="${r.live}" autocomplete="off"><label class="field">Ti è avanzato qualcosa? <span>Facoltativo<input inputmode="decimal" placeholder="Es. 140" value="${r.left === null ? '' : String(r.left).replace('.', ',')}" aria-label="Valore di quello che è avanzato, facoltativo"></span></label><button class="btn">Salva</button><p aria-live="polite">Quanto l'hai pagato, a occhio. Se lo salti, quello che avanza diventa guadagno quando lo vendi.</p></form>` : ''}</article>`;
      };
      $('#rounds').innerHTML = `<div class="phead"><div><h2>Comprato, venduto, guadagnato</h2><p>Tu scrivi quanto hai speso. Finita la live, il resto arriva dagli ordini di TikTok.</p></div></div>
        <p class="ahead"><span>Per la prossima live hai già comprato per <b>${eur(ahead)}</b>${carried ? `, più <b>${eur(carried)}</b> avanzati` : ''}.</span><button class="btn" id="to-lots">Aggiungi un lotto</button></p>
        ${shown.map(row).join('') || '<p class="empty">Nessuna live in questo periodo.</p>'}${list.length > shown.length ? `<button class="btn" id="every">Mostra tutte le ${list.length} live</button>` : ''}`;
      $('#to-lots').onclick = () => { location.hash = 'lotti'; };
      $('#every')?.addEventListener('click', () => { every = true; drawRounds(); });
      $$('[data-edit]').forEach(b => { b.onclick = () => { editing = b.dataset.edit; drawRounds(); $(`.left-over[data-live="${editing}"] input`).focus(); }; });
      $$('.left-over').forEach(f => {
        const r = all.find(x => x.live === f.dataset.live), field = $('input', f);
        field.oninput = () => {
          const v = parse(field.value), g = r.net - (r.most - v);
          if (v >= 0 && v <= r.most) $('p', f).innerHTML = `Con ${eur(v)} avanzati ${g < 0 ? 'hai perso' : 'hai guadagnato'} <b>${eur(Math.abs(g))}</b>. L'avanzo passa alla prossima live.`;
        };
        f.onsubmit = e => {
          e.preventDefault();
          const empty = field.value.trim() === '', v = parse(field.value);
          if (!empty && !(v >= 0)) return toast('Scrivi un importo, per esempio 140');
          if (v > r.most) return toast(`Non può avanzare più di ${eur(r.most)}: è tutta la merce che avevi`);
          if (empty) delete S.left[r.live]; else S.left[r.live] = v;
          editing = null;
          save();
          drawRounds();
          toast(empty ? 'Avanzo tolto' : 'Avanzo salvato');
        };
      });
    }
    wirePicker(draw, false);
    wireSync();
    draw(delay);
    $('#simulate').onclick = () => {
      const before = last(), iso = addDays(before, 7), lots = Demo.makeLots(iso, 56, 1.06, 9000 + S.lives.length * 53);
      // Se dopo l'ultima live ha comprato poco, la demo aggiunge qualche lotto
      if (sum(S.buys.filter(b => b.date > before), b => b.amount) < 300) S.buys.push(...[75, 100, 120, 160].map((amount, i) => ({ id: `s${iso}-${i}`, amount, note: '', date: addDays(iso, -4 + i) })));
      S.lives.push(iso);
      S.lots.push(...lots);
      save();
      onPeriod(within(iso, period) ? period : iso.slice(0, 4));
      toast(`Nuova live: ${lots.length} vendite, ti arrivano ${eur0(totals(iso).net)}`);
    };
    leave = () => river.destroy();
  }
  const average = () => sum(S.lives, l => totals(l).net) / S.lives.length;
  const versus = (v, avg) => Math.abs(v - avg) < 1 ? 'nella tua media' : `${eur0(Math.abs(v - avg))} ${v > avg ? 'sopra' : 'sotto'} la tua media`;

  /* Server simulato. Nella versione vera e' una chiamata tipo
     GET /api/vendite?da=&a=&ordine=&cerca=&cursore=&limite=
     Ricerca, ordine e somme si calcolano sul database: il browser riceve solo una pagina alla volta. */
  const Server = {
    async sales({ period: p, sort: o, q, cursor = 0, limit = 24 }) {
      await new Promise(r => setTimeout(r, 260 + Math.random() * 200));
      const text = q.trim().toLowerCase();
      const all = lotsOf(p).filter(l => `${l.buyer} asta ${l.n}`.toLowerCase().includes(text)).sort(o === 'alte' ? (a, b) => b.price - a.price : (a, b) => b.live.localeCompare(a.live) || a.n - b.n);
      return { items: all.slice(cursor, cursor + limit), next: cursor + limit < all.length ? cursor + limit : null, total: all.length, gross: sum(all, l => l.price), fee: sum(all, feeOf) };
    }
  };

  /* Vendite: schede o elenco, caricate a pagine mentre si scorre */
  function viewSales() {
    main.innerHTML = head('Live', 'Ogni asta vinta è un ordine TikTok Shop: arriva da sola, con la sua commissione.', livePicker() + syncButton()) + `
      <section class="panel"><h2 id="live-title"></h2><p class="muted sub" id="live-text"></p><div class="chart" id="lives"></div><div class="key"><span><i class="dash"></i>La tua media</span></div></section>
      <h2 class="gap auctions">Le aste</h2>
      <div class="tools"><input id="q" type="search" placeholder="Cerca acquirente" aria-label="Cerca acquirente" value="${esc(query)}">
        ${seg('sort', 'Ordine', [['asta', 'In ordine di asta'], ['alte', 'Prezzo più alto']], sort)}</div>
      <div class="sumbar"><p class="sumline" id="sumline" aria-live="polite"></p>${seg('layout', 'Aspetto', [['schede', 'Schede'], ['elenco', 'Elenco']], layout)}</div>
      <div id="rows"></div><div id="more" class="more" role="status"></div>`;
    const rows = $('#rows'), more = $('#more');
    let ticket = 0, next = null, busy = false, group = '', seen = 0;

    const bars = Charts.lives($('#lives'), { eur, eur0, onPick: p => onPeriod(p) });
    function drawLives() {
      const avg = average(), one = kind(period) === 'day', t = totals(period), size = innerWidth < 640 ? 6 : 12;
      $('#live-title').textContent = one ? `Ti sono arrivati ${eur(t.net)}` : 'Quanto ti è arrivato, live per live';
      $('#live-text').textContent = one ? `${cap(versus(t.net, avg))}. Incassati ${eur(t.gross)}, commissioni ${eur(t.fee)}, ${t.n} aste.` : `Tolte le commissioni. In media ${eur0(avg)} a live. Clicca una live per aprirla.`;
      const end = Math.max(size, S.lives.findLastIndex(l => within(l, period)) + 1) || S.lives.length;
      bars(S.lives.slice(Math.max(0, end - size), end).map(l => { const x = totals(l); return { id: l, on: within(l, period), label: short(l), value: x.net, gross: x.gross, fee: x.fee, n: x.n }; }), avg);
    }
    const about = l => `${esc(l.buyer)}${sort === 'alte' ? ', ' + short(l.live) : ''}`;
    const card = l => `<article class="sale"><header><h3>Asta ${l.n}<small>${about(l)}</small></h3><strong>${eur(l.price)}</strong></header>
        <dl><div><dt>Commissione</dt><dd>${eur(feeOf(l))}</dd></div><div><dt>Ti arrivano</dt><dd>${eur(l.price - feeOf(l))}</dd></div></dl></article>`;
    const line = l => `<tr><td>Asta ${l.n}<small>${about(l)}</small></td><td class="num">${eur(l.price)}</td><td class="num hide-s">${eur(-feeOf(l))}</td><td class="num"><strong>${eur(l.price - feeOf(l))}</strong></td></tr>`;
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
    wirePicker(() => { drawLives(); load(true); });
    drawLives();
    wireSync();
    load(true);
    leave = () => { ticket++; eye.disconnect(); clearTimeout(wait); };
  }

  /* Lotti: solo importi e data. "35 + 50 + 75" o "35 50 75" valgono tre lotti. */
  const amounts = s => { const a = s.trim().split(/[+;\s]+/).filter(Boolean).map(parse); return a.length && a.every(n => n > 0) ? a : null; };
  function viewBuys() {
    const list = [...S.buys].sort((a, b) => b.date.localeCompare(a.date)), by = [...new Set(list.map(b => b.date.slice(0, 7)))];
    main.innerHTML = head('Lotti', 'Scrivi solo quanto hai speso. Cosa c\'è dentro non serve.') + `
      <section class="panel"><form id="calc" class="calc" autocomplete="off">
        <label class="field">Quanto hai speso?<input id="amounts" placeholder="35 + 50 + 75 + 100" aria-describedby="calc-out"></label>
        <label class="field">Quando<input id="when" type="date" required value="${today()}"></label>
        <label class="field">Nota, se vuoi<input id="note" maxlength="60" placeholder="Es. preso in fiera"></label>
        <button class="btn pri">Aggiungi</button><p id="calc-out" class="calc-out" aria-live="polite"></p></form></section>
      <section class="panel gap"><h2>Lotti comprati</h2>${by.map(m => { const a = list.filter(b => b.date.startsWith(m)); return `<div class="phead month"><h3>${cap(month(m))}</h3><strong class="num">${eur(sum(a, b => b.amount))}</strong></div><ul class="rows">${a.map(b => `<li data-buy="${b.id}"><span>${day(b.date)}${b.note ? `<small>${esc(b.note)}</small>` : ''}</span><span class="actions"><strong class="num">${eur(b.amount)}</strong><button class="link" data-del="${b.id}" aria-label="Rimuovi ${eur(b.amount)} del ${day(b.date)}">Rimuovi</button></span></li>`).join('')}</ul>`; }).join('') || '<p class="empty">Ancora nessun lotto.</p>'}</section>`;
    const field = $('#amounts'), out = $('#calc-out');
    const hint = () => { const a = amounts(field.value); out.innerHTML = a ? `${a.length === 1 ? '1 lotto' : a.length + ' lotti'}, totale <b>${eur(sum(a, n => n))}</b>` : 'Uno alla volta o tutti insieme, separati da + o da uno spazio.'; };
    field.oninput = hint;
    hint();
    $('#calc').onsubmit = e => {
      e.preventDefault();
      const a = amounts(field.value);
      if (!a) { field.focus(); return toast('Scrivi solo importi, per esempio 35 + 50 + 75'); }
      const note = $('#note').value.trim(), date = $('#when').value, id = Date.now(), fresh = a.map((amount, i) => ({ id: `n${id}-${i}`, amount, note, date }));
      S.buys.push(...fresh);
      save();
      viewBuys();
      if (motion()) gsap.from(fresh.map(b => $(`[data-buy="${b.id}"]`)), { opacity: 0, y: -10, duration: .5, ease: 'expo.out', stagger: .04, clearProps: 'all' });
      toast(`Aggiunti ${eur(sum(a, n => n))}`);
      $('#amounts').focus({ preventScroll: true });
    };
    $$('[data-del]').forEach(b => { b.onclick = () => { const x = S.buys.find(y => y.id === b.dataset.del); S.buys = S.buys.filter(y => y !== x); save(); const y = scrollY; viewBuys(); scrollTo(0, y); main.focus({ preventScroll: true }); toast(`Tolti ${eur(x.amount)}`); }; });
  }

  /* Spese */
  function viewExpenses() {
    const of = kind => S.expenses.filter(e => e.kind === kind);
    const list = kind => of(kind).map(e => `<li><span>${esc(e.name)}<small>${kind === 'mese' ? 'da ' + month(e.date.slice(0, 7)) : day(e.date)}</small></span><span class="actions"><strong class="num">${eur(e.amount)}</strong><button class="link" data-del="${e.id}" aria-label="Rimuovi ${esc(e.name)}">Rimuovi</button></span></li>`).join('') || '<li class="muted">Nessuna spesa.</li>';
    main.innerHTML = head('Spese', 'Quello che paghi oltre alla merce. Entra nel conto di mese, anno e intervallo.', '<button class="btn pri" id="add">Aggiungi spesa</button>') + `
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
      const rows = [['Incassato', t.gross], ['Commissioni TikTok', -t.fee], ['Lotti comprati', -t.cost], ['Spese del mese', -t.exp]];
      $('#rep').innerHTML = `<section class="panel"><h2>${cap(month(m))}</h2><table style="margin-top:12px"><tbody><tr><td>Vendite</td><td class="num">${t.n}</td></tr>${rows.map(([n, v]) => `<tr><td>${n}</td><td class="num">${eur(v)}</td></tr>`).join('')}
        <tr><td><strong>Differenza, prima delle tasse</strong></td><td class="num"><strong>${money(t.profit)}</strong></td></tr></tbody></table></section>
        <section class="panel gap"><h2>Le live del mese</h2><div class="scroll" style="margin-top:12px"><table><thead><tr><th>Live</th><th class="num hide-s">Vendite</th><th class="num">Incassato</th><th class="num hide-s">Commissioni</th><th class="num">Ti sono arrivati</th></tr></thead>
        <tbody>${S.lives.filter(l => l.startsWith(m)).map(l => { const x = totals(l); return `<tr><td>${cap(day(l, { weekday: 'long', day: 'numeric' }))}</td><td class="num hide-s">${x.n}</td><td class="num">${eur(x.gross)}</td><td class="num hide-s">${eur(-x.fee)}</td><td class="num"><strong>${eur(x.net)}</strong></td></tr>`; }).join('')}</tbody></table></div></section>`;
    };
    draw();
    wireSeg('months', v => { reportMonth = v; draw(); if (motion()) gsap.from('#rep', { opacity: .2, y: 8, duration: .4, ease: 'expo.out', clearProps: 'all' }); });
    $('#print').onclick = () => print();
    $('#csv').onclick = () => {
      const n = v => v === null ? '' : v.toFixed(2).replace('.', ',');
      const q = s => `"${String(s).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const lines = [...lotsOf(reportMonth).map(l => ['Vendita', l.live, q(`Asta ${l.n}, ${l.buyer}`), n(l.price), n(-feeOf(l))]), ...buysOf(reportMonth).map(b => ['Lotto', b.date, q(b.note || 'Lotto'), n(-b.amount), ''])].map(r => r.join(';'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + ['Tipo;Data;Voce;Importo;Commissione', ...lines].join('\r\n')], { type: 'text/csv' }));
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
          <li><span>Lotti comprati<small>solo l'importo, e quanto è avanzato se vuoi</small></span><span>Tu</span></li>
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
    const top = lotsOf(last()).sort((a, b) => b.price - a.price).slice(0, 4).reverse();
    $('#deck').innerHTML = top.map((l, i) => `<div class="tcard" style="--c:${SPOTS[i][3]}"><span>Asta ${l.n}</span><div><b>${eur(l.price)}</b><small>partita da 1 €</small></div></div>`).join('');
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
  $('#reset').onclick = () => { S = Demo.reset(); period = last().slice(0, 4); sort = 'asta'; query = '';  render(); toast('Demo ripristinata'); };
  let inside = false;
  try { inside = sessionStorage.getItem('fedeguyc-in') === '1'; } catch (e) { /* si parte dall'accesso */ }
  render();
  if (!inside) showLogin();
})();
