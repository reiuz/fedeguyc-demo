/* Dati inventati per la demo. Il generatore usa un seme fisso: stessi numeri a ogni ripristino. */
(function () {
  const KEY = 'fedeguyc-demo-v1';
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const r2 = n => Math.round(n * 100) / 100;

  // nome, tipo, costo per pezzo, peso nelle aste, giacenza residua
  const CATALOG = [
    ['Bustina singola, espansione recente', 'Sigillato', 4.1, 22, 64],
    ['Bustina singola giapponese', 'Sigillato', 3.2, 14, 38],
    ['Box Allenatore Fuoriclasse', 'Sigillato', 39, 4, 5],
    ['Mini tin', 'Sigillato', 8.2, 8, 11],
    ['Collezione con carta promo', 'Sigillato', 19.5, 5, 4],
    ['Carte illustrazione rara, lotto novembre', 'Lotto', 6.4, 16, 27],
    ['Carte ex, lotto novembre', 'Lotto', 1.9, 20, 83],
    ['Reverse e olografiche, lotto misto', 'Lotto', 0.6, 14, 210],
    ['Umbreon ex, full art', 'Singola', 31, 2, 1],
    ['Gengar ex, full art', 'Singola', 22, 2, 2],
    ['Charizard ex, illustrazione speciale', 'Singola', 68, 1, 1],
    ['Pikachu, promo giapponese', 'Singola', 12.5, 4, 3],
    ['Eevee, illustrazione rara', 'Singola', 9.8, 5, 6]
  ];
  // data, numero di aste, andamento dei prezzi
  const LIVES = [
    ['2026-10-30', 38, 1], ['2026-11-06', 44, 1.04], ['2026-11-13', 41, 0.94], ['2026-11-20', 52, 1.08],
    ['2026-11-27', 47, 0.7], ['2026-12-04', 55, 1.06], ['2026-12-11', 58, 1.12], ['2026-12-18', 61, 1.05]
  ];
  const BUYERS = ['marco_tcg', 'ele.cards', 'nicolo88', 'sleeve_lord', 'giuli_colleziona', 'dado.pack', 'ricky_holo', 'sara.binder', 'teo_sbusta', 'carte_da_nonno', 'vale.tcg', 'fra_collector', 'luca_mint', 'alby.cards'];
  const UNKNOWN = [['Lucario, carta con timbro', 24], ['Set di 3 carte allenatore', 13.5], ['Snorlax, promo sigillata', 18]];
  const TOTAL_W = CATALOG.reduce((s, c) => s + c[3], 0);

  function makeLots(date, count, factor, seed, missing) {
    const rand = rng(seed), out = [];
    for (let i = 0; i < count; i++) {
      let w = rand() * TOTAL_W, k = 0;
      while ((w -= CATALOG[k][3]) > 0) k++;
      const price = Math.max(1, Math.round(CATALOG[k][2] * (0.72 + rand() * 1.55) * factor * 2) / 2);
      out.push({ id: `${date}-${i + 1}`, live: date, n: i + 1, item: 'i' + k, name: CATALOG[k][0], buyer: BUYERS[Math.floor(rand() * BUYERS.length)], price, ship: r2(0.55 + rand() * 0.5) });
    }
    // Vendite che TikTok conosce ma il magazzino no
    UNKNOWN.slice(0, missing).forEach(([name, price], j) => Object.assign(out[6 + j * 11], { item: null, name, price, cost: null }));
    return out;
  }

  function seedState() {
    const lots = LIVES.flatMap(([d, n, f], i) => makeLots(d, n, f, 4200 + i * 97, i === 7 ? 3 : 0));
    const stock = CATALOG.map(([name, type, unit, , left], k) => {
      const qty = lots.filter(l => l.item === 'i' + k).length + left;
      return { id: 'i' + k, name, type, qty, total: r2(unit * qty), date: '2026-10-24' };
    });
    return {
      lives: LIVES.map(l => l[0]), lots, stock, fee: 9, source: 'tiktok',
      expenses: [
        { id: 'e1', name: 'Buste, toploader e sleeve', amount: 46, kind: 'mese', date: '2026-10-01' },
        { id: 'e2', name: 'Internet per le live', amount: 27.9, kind: 'mese', date: '2026-10-01' },
        { id: 'e3', name: 'Luce ad anello', amount: 59, kind: 'una', date: '2026-11-12' },
        { id: 'e4', name: 'Etichettatrice', amount: 84.5, kind: 'una', date: '2026-12-02' }
      ],
      people: [{ name: 'Fede', role: 'Titolare' }]
    };
  }

  window.Demo = {
    makeLots,
    load() {
      try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.lots) return s; } catch (e) { /* archivio non disponibile */ }
      return seedState();
    },
    save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* la demo resta in memoria */ } },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* niente da rimuovere */ } return seedState(); }
  };
})();
