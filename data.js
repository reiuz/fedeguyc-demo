/* Dati inventati per la demo. Il generatore usa un seme fisso: stessi numeri a ogni ripristino. */
(function () {
  const KEY = 'fedeguyc-demo-v4';
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // tipo di carta, prezzo tipico, frequenza: servono solo a inventare prezzi credibili, su TikTok l'asta si chiama "Asta da 1 euro"
  const TITLES = [
    ['Holo vintage, Good, ITA', 13, 14], ['Holo vintage, Near Mint, ENG', 26, 9], ['Lapras ex, Good, ITA', 18, 6],
    ['Dragonite, Good, ITA', 22, 5], ['Gengar, Light Played, ITA', 34, 4], ['Mewtwo, Excellent, ITA', 27, 5],
    ['Umbreon, Near Mint, JAP', 48, 3], ['Charizard ex, Near Mint', 82, 2], ['Illustrazione rara, Near Mint', 19, 9],
    ['Carta gradata, voto 9', 64, 5], ['Carta gradata, voto 10', 118, 2], ['Lotto 20 reverse', 10, 10],
    ['Lotto 50 comuni', 6, 9], ['Bustina giapponese', 8, 10]
  ];
  // data, numero di aste, andamento dei prezzi, lotti comprati nei giorni prima
  const LIVES = [
    ['2026-10-30', 42, 1, [60, 85, 120, 150]], ['2026-11-06', 47, 1.04, [35, 50, 75, 100, 180]], ['2026-11-13', 45, .94, [200, 90, 140]],
    ['2026-11-20', 55, 1.06, [45, 75, 110, 130, 160]], ['2026-11-27', 38, .6, [320, 150, 95, 60]], ['2026-12-04', 58, 1.05, [80, 80, 125, 250]],
    ['2026-12-11', 61, 1.1, [50, 70, 95, 140, 210]], ['2026-12-18', 63, 1.08, [35, 50, 75, 100, 140, 300]]
  ];
  const LATELY = [['2026-12-20', 45], ['2026-12-22', 80]];
  const before = (d, n) => { const x = new Date(d + 'T12:00Z'); x.setUTCDate(x.getUTCDate() - n); return x.toISOString().slice(0, 10); };
  const BUYERS = ['marco_tcg', 'ele.cards', 'nicolo88', 'sleeve_lord', 'giuli_colleziona', 'dado.pack', 'ricky_holo', 'sara.binder', 'teo_sbusta', 'carte_da_nonno', 'vale.tcg', 'fra_collector', 'luca_mint', 'alby.cards'];
  const TOTAL_W = TITLES.reduce((s, c) => s + c[2], 0);

  function makeLots(date, count, factor, seed) {
    const rand = rng(seed), out = [];
    for (let i = 0; i < count; i++) {
      let w = rand() * TOTAL_W, k = 0;
      while ((w -= TITLES[k][2]) > 0) k++;
      const price = Math.max(1, Math.round(TITLES[k][1] * (.4 + rand() * 1.2) * factor * 2) / 2);
      out.push({ id: `${date}-${i + 1}`, live: date, n: i + 1, buyer: BUYERS[Math.floor(rand() * BUYERS.length)], price });
    }
    return out;
  }

  function seedState() {
    return {
      lives: LIVES.map(l => l[0]),
      lots: LIVES.flatMap(([d, n, f], i) => makeLots(d, n, f, 4200 + i * 97)),
      buys: [...LIVES.flatMap(([d, , , list]) => list.map((amount, i) => ({ id: `b${d}-${i}`, amount, note: '', date: before(d, 6 - i) }))), ...LATELY.map(([date, amount], i) => ({ id: 'bn' + i, amount, note: '', date }))],
      // un giro si chiude scrivendo quanto vale la merce avanzata
      closes: [60, 90, 70, 110, 280, 150, 120, 140].map((left, i) => ({ date: LIVES[i][0], left })),
      fee: 9, source: 'tiktok',
      expenses: [
        { id: 'e1', name: 'Buste, toploader e sleeve', amount: 46, kind: 'mese', date: '2026-10-01' },
        { id: 'e2', name: 'Internet per le live', amount: 27.9, kind: 'mese', date: '2026-10-01' },
        { id: 'e3', name: 'Luce ad anello', amount: 59, kind: 'una', date: '2026-11-12' },
        { id: 'e4', name: 'Etichettatrice', amount: 84.5, kind: 'una', date: '2026-12-02' }
      ]
    };
  }

  window.Demo = {
    makeLots,
    load() {
      try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.closes) return s; } catch (e) { /* archivio non disponibile */ }
      return seedState();
    },
    save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* la demo resta in memoria */ } },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* niente da rimuovere */ } return seedState(); }
  };
})();
