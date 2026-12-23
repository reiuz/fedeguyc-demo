/* Tour guidato: solo per la proposta, nel prodotto finale questo file non c'e'.
   Parte da solo al primo accesso, si riapre dal pulsante arancione o con ?tour=1. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const app = $('#app'), login = $('#login'), SEEN = 'fedeguyc-tour';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));
  const until = async (sel, ms = 3000) => { const t = performance.now(); while (!$(sel) && performance.now() - t < ms) await new Promise(r => setTimeout(r, 60)); return $(sel); };
  const goTo = async (view, sel) => { if (location.hash !== '#' + view) { location.hash = view; await wait(150); } await until(sel); };
  const press = sel => { const b = $(sel); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); };
  const sales = async v => { await goTo('vendite', '#filter'); press('#layout [data-v=schede]'); press(`#filter [data-v=${v}]`); await wait(700); };

  const STEPS = [
    { title: 'Benvenuto nella demo', text: '<p>Ti mostriamo in due minuti come vedere <b>quanto ti resta davvero</b> dopo ogni live, senza Excel.</p><p>Vendite, nomi e importi sono inventati.</p>', before: () => goTo('dashboard', '#hero') },
    { target: '#hero', title: 'Dove finiscono i soldi', text: '<p>A sinistra quello che hai incassato, a destra dove va: merce, commissioni TikTok, spedizioni. Il numero grande è quello che ti resta.</p>', before: () => goTo('dashboard', '#hero') },
    { target: '.live', title: 'Scegli il periodo', text: '<p>Con le frecce passi da una live all\'altra. Cliccando la data si apre il calendario: un giorno, un mese, un anno o un intervallo fino a 3 mesi.</p>', before: () => goTo('dashboard', '.live') },
    { target: '#sync', title: 'Dati freschi quando vuoi', text: '<p>Si aggiorna da solo ogni 15 minuti. Se hai fretta premi <b>Aggiorna</b>: tra una richiesta e l\'altra passano 2 minuti, così restiamo nei limiti di TikTok.</p>', before: () => goTo('dashboard', '#sync') },
    { target: '.panel:has(#explode)', title: 'Le live a confronto', text: '<p>Una barra per ogni live. In rosso quelle in cui hai perso.</p><p>Vai avanti: una live si apre nelle sue aste.</p>', before: async () => { await goTo('dashboard', '#mode'); press('#mode [data-v=live]'); } },
    { target: '.panel:has(#explode)', title: 'Asta per asta', text: '<p>Ogni cerchio è una vendita: sopra la linea hai guadagnato, sotto hai perso. Passaci sopra per vedere quale.</p>', before: async () => { await goTo('dashboard', '#mode'); press('#mode [data-v=aste]'); await wait(500); } },
    { target: '.sale', title: 'Ogni vendita spiegata', text: '<p>La barra divide il prezzo: merce, commissione, spedizione e quello che ti resta. Se preferisci le righe, c\'è <b>Elenco</b>.</p>', before: () => sales('tutte') },
    { target: '#filter', title: 'Trova subito le perdite', text: '<p>Un tocco e vedi solo le aste in perdita, in guadagno o ancora senza costo. Puoi anche cercare una carta o un acquirente.</p>', before: () => sales('perdita') },
    { target: '.sale:has(.cost-form)', title: 'Se manca un costo, lo vedi', text: '<p>Quando una carta non è collegata al magazzino te lo diciamo, invece di mostrarti un guadagno sbagliato. Scrivi il costo e il conto si aggiorna.</p>', before: () => sales('senza') },
    { target: '.panel:has(#treemap)', title: 'I soldi fermi in magazzino', text: '<p>Più grande è il riquadro, più soldi hai fermi in quell\'articolo.</p>', before: () => goTo('magazzino', '#treemap') },
    { target: '.head .actions', title: 'Carichi la merce una volta', text: '<p>Scrivi cosa hai comprato, quanti pezzi e quanto hai speso: il costo al pezzo lo calcoliamo noi. Oppure importi il tuo Excel.</p>', before: () => goTo('magazzino', '#xls') },
    { target: '.cols', title: 'Le altre spese', text: '<p>Buste, abbonamenti, attrezzatura. Entrano nel conto del mese, non della singola live.</p>', before: async () => { await goTo('spese', '.cols'); await wait(200); } },
    { target: '#rep .panel', title: 'Il riepilogo del mese', text: '<p>Pronto da stampare, salvare in PDF o scaricare per Excel.</p>', before: () => goTo('report', '#rep .panel') },
    { target: '.cols .panel', title: 'Da dove arrivano i dati', text: '<p>Dal tuo TikTok Shop, se TikTok autorizza il collegamento: lo verifichiamo insieme sul tuo negozio. In alternativa carichi il file di Seller Center dopo la live.</p>', before: async () => { await goTo('dati', '#src'); await wait(200); } },
    { target: '#simulate', title: 'Ora prova tu', text: '<p>Premi <b>Simula una nuova live</b> e guarda cambiare i numeri. Puoi toccare tutto: <b>Ripristina la demo</b>, in fondo alla pagina, riporta tutto all\'inizio.</p><p>Il tour si riapre dal pulsante arancione.</p>', before: async () => { await goTo('dashboard', '#simulate'); press('#mode [data-v=live]'); } }
  ];

  let at = 0, run = 0, ui = null, target = null, frame = 0, watch = null;

  function place() {
    if (!ui) return;
    const { spot, card } = ui, W = innerWidth, H = innerHeight;
    const box = target?.isConnected ? target.getBoundingClientRect() : null;
    card.classList.toggle('center', !box);
    spot.classList.toggle('none', !box);
    if (!box) { card.style.left = (W - card.offsetWidth) / 2 + 'px'; card.style.top = Math.max(16, (H - card.offsetHeight) / 2) + 'px'; return; }
    const pad = 8, top = Math.max(6, box.top - pad), left = Math.max(6, box.left - pad), bottom = Math.min(H - 6, box.bottom + pad), right = Math.min(document.documentElement.clientWidth - 6, box.right + pad);
    Object.assign(spot.style, { top: top + 'px', left: left + 'px', width: Math.max(0, right - left) + 'px', height: Math.max(0, bottom - top) + 'px' });
    if (W <= 640) return; // sul telefono la scheda sta in fondo, dal CSS
    const w = card.offsetWidth, h = card.offsetHeight;
    let x, y;
    if (H - bottom >= h + 28) [x, y] = [left, bottom + 12];
    else if (top >= h + 28) [x, y] = [left, top - h - 12];
    else if (W - right >= w + 32) [x, y] = [right + 16, top];
    else if (left >= w + 32) [x, y] = [left - w - 16, top];
    else [x, y] = [W - w - 24, H - h - 24];
    card.style.left = Math.min(Math.max(16, x), W - w - 16) + 'px';
    card.style.top = Math.min(Math.max(16, y), H - h - 16) + 'px';
  }
  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(place); };

  async function show(n) {
    if (n < 0) return;
    if (n >= STEPS.length) return close();
    const mine = ++run, s = STEPS[at = n], lastOne = n === STEPS.length - 1, stale = () => mine !== run || !ui;
    ui.card.classList.add('off');
    await s.before();
    if (stale()) return;
    await wait(200);
    if (stale()) return;
    target = s.target ? $(s.target) : null;
    if (target) {
      const r = target.getBoundingClientRect(), small = r.height < innerHeight * .6;
      scrollTo({ top: Math.max(0, scrollY + r.top - (small && innerWidth > 640 ? (innerHeight - r.height) / 3 : 88)), behavior: calm ? 'auto' : 'smooth' });
      await wait(520);
      if (stale()) return;
    }
    ui.card.innerHTML = `<p class="tour-count">${n + 1} di ${STEPS.length}</p><h2 id="tour-title">${s.title}</h2><div class="tour-text">${s.text}</div>
      <div class="tour-bar" aria-hidden="true"><i style="transform:scaleX(${(n + 1) / STEPS.length})"></i></div>
      <div class="tour-foot">${lastOne ? '' : '<button class="btn quiet tour-skip" data-t="close">Esci dal tour</button>'}${n ? '<button class="btn quiet" data-t="prev">Indietro</button>' : ''}<button class="btn pri" data-t="next">${lastOne ? 'Inizia a provare' : n ? 'Avanti' : 'Inizia il tour'}</button></div>`;
    place();
    ui.card.classList.remove('off');
    ui.card.querySelector('[data-t=next]').focus({ preventScroll: true });
  }
  const onKey = e => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' && at < STEPS.length - 1) show(at + 1);
    else if (e.key === 'ArrowLeft') show(at - 1);
  };
  function open() {
    if (ui || !login.hidden) return;
    const spot = document.createElement('div'), card = document.createElement('div');
    spot.className = 'tour-spot none';
    card.className = 'tour-card center off';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'tour-title');
    card.onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t === 'close') close(); else if (t) show(at + (t === 'next' ? 1 : -1)); };
    document.body.append(spot, card);
    ui = { spot, card };
    app.inert = true;
    document.addEventListener('keydown', onKey);
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    watch = new ResizeObserver(schedule);
    watch.observe($('#main'));
    show(0);
  }
  function close() {
    if (!ui) return;
    run++;
    try { localStorage.setItem(SEEN, '1'); } catch (e) { /* si ripresenta al prossimo accesso */ }
    ui.spot.remove();
    ui.card.remove();
    ui = target = null;
    app.inert = false;
    watch.disconnect();
    document.removeEventListener('keydown', onKey);
    removeEventListener('scroll', schedule);
    removeEventListener('resize', schedule);
    $('#tour').focus({ preventScroll: true });
  }

  let due = new URLSearchParams(location.search).get('tour') === '1';
  try { due ||= !localStorage.getItem(SEEN); } catch (e) { due = true; }
  const start = ms => { if (due && login.hidden) { due = false; setTimeout(open, ms); } };
  new MutationObserver(() => start(1500)).observe(login, { attributes: true, attributeFilter: ['hidden'] });
  start(1200);
  $('#tour').onclick = open;
  const shrink = () => $('#tour').classList.toggle('small', scrollY > 40);
  addEventListener('scroll', shrink, { passive: true });
  shrink();
})();
