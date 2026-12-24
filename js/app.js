import * as dati from './dati.js';
import { archivio, VOTI, media, piccola } from './dati.js';
import { html, icona, logo, stella, stelle, numero, creaVoto, avvisa, chiedi } from './ui.js';
import { preparaFoto } from './foto.js';
import { creaImmagine } from './condividi.js';
import { suggerisci } from './suggerimenti.js';
import { inquadra, scegliRitaglio } from './ritaglio.js';

const app = document.getElementById('app');
const MAX_FOTO = 5;
const MAX_PREFERITI = 5;
let caricato = false;
let recupero = dati.linkRecupero;
let ordine = 'recenti';

const vai = (percorso) => { if (location.hash === percorso) mostra(); else location.hash = percorso; };
const sostituisci = (percorso) => { history.replaceState(null, '', percorso); mostra(); };
const $ = (selettore) => app.querySelector(selettore);
const alClic = (selettore, azione) => $(selettore)?.addEventListener('click', azione);

// Blocca il pulsante mentre si lavora e mostra l'eventuale errore.
async function lavora(pulsante, azione, dove) {
  pulsante.disabled = true;
  if (dove) dove.textContent = '';
  try { return await azione(); }
  catch (e) { if (dove) { dove.textContent = e.message; dove.scrollIntoView({ block: 'nearest' }); } else avvisa(e.message); }
  finally { pulsante.disabled = false; }
}

// Dopo il disegno della pagina mette le foto al loro posto.
async function riempiFoto(radice = app) {
  radice.querySelectorAll('img[data-ritaglio]').forEach((i) => inquadra(i, JSON.parse(i.dataset.ritaglio)));
  const immagini = [...radice.querySelectorAll('img[data-foto]')];
  if (!immagini.length) return;
  try {
    const indirizzo = await dati.indirizziFoto(immagini.map((i) => i.dataset.foto));
    for (const i of immagini) { const u = indirizzo(i.dataset.foto); if (u) { i.src = u; i.hidden = false; } }
  } catch (e) { avvisa(e.message); }
}
const immagine = (percorso, alt = '', ritaglio = null) => html`<img data-foto="${percorso}" alt="${alt}" ${ritaglio && html`data-ritaglio="${JSON.stringify(ritaglio)}"`} hidden>`;

// ---- Accesso

const testaAccesso = html`<header class="accesso-testa">${logo()}<h1>Note di sapore</h1><p>Il tuo diario dei ristoranti</p></header>`;
const campo = (nome, etichetta, tipo, altro = html``) => html`<label class="campo"><span>${etichetta}</span><input name="${nome}" type="${tipo}" required ${altro}></label>`;
const EMAIL = html`autocomplete="username" inputmode="email" autocapitalize="none" maxlength="200"`;
const NUOVA = html`autocomplete="new-password" minlength="8" maxlength="72"`;

function modulo(contenuto, invia) {
  app.innerHTML = contenuto;
  const f = $('form');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    lavora(f.querySelector('[type=submit]'), () => invia(v), f.querySelector('.errore'));
  });
}

async function entra() { caricato = false; sostituisci('#/'); }

function accedi() {
  modulo(html`${testaAccesso}<form class="modulo">
    ${campo('email', 'Email', 'email', EMAIL)}
    ${campo('password', 'Password', 'password', html`autocomplete="current-password"`)}
    <a class="testuale destra" href="#/recupera">Password dimenticata?</a>
    <p class="errore" role="alert"></p>
    <button type="submit" class="primario">Accedi</button>
    <p class="fondo"><span class="tenue">Non hai un account?</span><a class="testuale" href="#/registrati">Creane uno</a></p>
  </form>`, async (v) => { await dati.accedi(v.email.trim(), v.password); await entra(); });
}

function registrati() {
  modulo(html`${testaAccesso}<form class="modulo">
    ${campo('nome', 'Come ti chiami?', 'text', html`autocomplete="given-name" maxlength="40"`)}
    ${campo('email', 'Email', 'email', EMAIL)}
    ${campo('password', 'Password (almeno 8 caratteri)', 'password', NUOVA)}
    <p class="errore" role="alert"></p>
    <button type="submit" class="primario">Crea account</button>
    <p class="fondo"><span class="tenue">Hai già un account?</span><a class="testuale" href="#/accedi">Accedi</a></p>
  </form>`, async (v) => {
    if (await dati.registrati(v.nome.trim(), v.email.trim(), v.password)) return entra();
    messaggio('Controlla la tua email', `Abbiamo mandato un link a ${v.email.trim()}. Aprilo per confermare l’indirizzo. Se hai già un account, accedi con la tua password.`);
  });
}

function recupera() {
  modulo(html`${testaAccesso}<form class="modulo">
    <h2>Password dimenticata</h2>
    <p class="tenue">Scrivi la tua email: ti mandiamo un link per sceglierne una nuova.</p>
    ${campo('email', 'Email', 'email', EMAIL)}
    <p class="errore" role="alert"></p>
    <button type="submit" class="primario">Manda il link</button>
    <a class="testuale" href="#/accedi">Torna all’accesso</a>
  </form>`, async (v) => {
    await dati.mandaRecupero(v.email.trim());
    messaggio('Controlla la tua email', 'Se l’account esiste, riceverai un link per scegliere una nuova password.');
  });
}

function messaggio(titolo, testo) {
  app.innerHTML = html`${testaAccesso}<div class="modulo"><h2>${titolo}</h2><p>${testo}</p><a class="primario" href="#/accedi">Torna all’accesso</a></div>`;
  alClic('a', () => { if (location.hash === '#/accedi') mostra(); });
}

function nuovaPassword() {
  modulo(html`${testaAccesso}<form class="modulo">
    <h2>Scegli una nuova password</h2>
    ${campo('password', 'Nuova password (almeno 8 caratteri)', 'password', NUOVA)}
    <p class="errore" role="alert"></p>
    <button type="submit" class="primario">Salva la password</button>
  </form>`, async (v) => { await dati.nuovaPassword(v.password); recupero = false; avvisa('Password cambiata.'); await entra(); });
}

// ---- Pezzi in comune

function menu(attuale) {
  const voce = (nome, percorso, disegno) => html`<a href="${percorso}" ${nome === attuale ? html`aria-current="page"` : ''}>${icona(disegno, 26)}${nome}</a>`;
  return html`<nav class="menu" aria-label="Menu principale">
    ${voce('Home', '#/', 'home')}${voce('Raccolte', '#/raccolte', 'cartella')}
    <a class="aggiungi" href="${attuale === 'Da provare' ? '#/nuovo/da-provare' : '#/nuovo'}" aria-label="Aggiungi un ristorante">${icona('piu', 26)}</a>
    ${voce('Da provare', '#/da-provare', 'segnalibro')}${voce('Profilo', '#/profilo', 'persona')}
  </nav>`;
}
const testata = (titolo, sotto) => html`<header class="testata"><h1>${titolo}</h1><p class="tenue">${sotto}</p></header>`;
const conta = (n) => n === 0 ? 'Ancora vuota' : n === 1 ? '1 ristorante' : `${n} ristoranti`;
const contaRaccolta = (r, n) => r.preferiti ? `${n} di ${MAX_PREFERITI} ristoranti` : conta(n);
// L'immagine scelta per la raccolta, altrimenti la copertina del primo ristorante che ne ha una.
const immagineRaccolta = (r, dentro) => r.foto ? { copertina: r.foto, ritaglio: r.ritaglio } : dentro.find((x) => x.copertina) ?? {};
const disegnoRaccolta = (r) => r.preferiti ? 'cuore' : 'cartella';
const PREFERITI_PIENI = `Nei Preferiti ci stanno al massimo ${MAX_PREFERITI} ristoranti. Per aggiungerne uno, prima togline un altro.`;
// Si contano i ristoranti, non le visite. suo(l) riconosce quello che si sta modificando: se c'è già, non occupa un posto nuovo.
function postoNeiPreferiti(suo = () => false) {
  const id = archivio.raccolte.find((x) => x.preferiti)?.id;
  const dentro = luoghi().filter((l) => l.raccolte.includes(id));
  return dentro.some(suo) || dentro.length < MAX_PREFERITI;
}
const nomiRaccolte = (r) => archivio.raccolte.filter((x) => r.raccolte.includes(x.id)).map((x) => x.nome);
const haIndirizzo = (r) => r.posizione && !/https?:\/\//i.test(r.posizione);
const normale = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

// Nel database ogni visita è una riga a sé. Le visite con lo stesso nome e la stessa posizione
// sono lo stesso ristorante, e negli elenchi compaiono in una sola scheda.
const chiave = (r) => r.stato === 'provato' ? `${normale(r.nome)}\n${normale(r.posizione)}` : r.id;
const giorno = (v) => v.data_visita ?? v.aggiunto_il.slice(0, 10);
function luoghi() {
  const gruppi = new Map();
  for (const r of archivio.ristoranti) gruppi.set(chiave(r), [...(gruppi.get(chiave(r)) ?? []), r]);
  return [...gruppi.values()].map((visite) => {
    visite.sort((a, b) => giorno(b).localeCompare(giorno(a)) || b.aggiunto_il.localeCompare(a.aggiunto_il));
    const voti = visite.map(media).filter((v) => v !== null);
    const { id, nome, posizione, stato } = visite[0], conFoto = visite.find((v) => v.foto[0]);
    return {
      id, nome, posizione, stato, visite,
      note: visite.map((v) => v.note).join('\n'),
      raccolte: [...new Set(visite.flatMap((v) => v.raccolte))],
      copertina: conFoto?.foto[0],
      ritaglio: conFoto?.ritaglio,
      voto: voti.length ? voti.reduce((a, b) => a + b, 0) / voti.length : null,
    };
  });
}
const luogoDi = (r) => luoghi().find((l) => l.visite.includes(r));
const contaVisite = (l) => l.visite.length === 1 ? '1 visita' : `${l.visite.length} visite`;
const provati = () => luoghi().filter((l) => l.stato === 'provato');
const daProvareTutti = () => luoghi().filter((l) => l.stato === 'da_provare');

function scheda(r) {
  const sotto = [r.visite.length > 1 && contaVisite(r), nomiRaccolte(r).join(', ') || (haIndirizzo(r) ? r.posizione : '')].filter(Boolean).join(' · ');
  return html`<a class="scheda" href="#/ristorante/${r.id}">
    <span class="miniatura">${r.copertina ? immagine(piccola(r.copertina), '', r.ritaglio) : icona('piatto', 28)}</span>
    <span class="scheda-testo"><b>${r.nome}</b>${sotto && html`<small>${sotto}</small>`}</span>
    ${r.stato === 'provato'
      ? html`<span class="voto" aria-label="Voto complessivo ${numero(r.voto)} su 5">${stella()}${numero(r.voto)}</span>`
      : html`<span class="segno" role="img" aria-label="Da provare">${icona('segnalibro', 22)}</span>`}
  </a>`;
}

function filtra(elenco, testo) {
  const parole = normale(testo).split(/\s+/).filter(Boolean);
  return elenco.filter((r) => {
    const dove = normale([r.nome, r.posizione, r.note, ...nomiRaccolte(r)].join(' '));
    return parole.every((p) => dove.includes(p));
  });
}
const casella = (etichetta) => html`<label class="ricerca">${icona('cerca', 20)}<input type="search" aria-label="${etichetta}" placeholder="${etichetta}" autocomplete="off"></label>`;

// Mentre si scrive nella ricerca, i risultati prendono il posto del contenuto.
function attivaRicerca(elenco, disegna = scheda) {
  const contenuto = $('#contenuto'), risultati = $('#risultati');
  $('.ricerca input').addEventListener('input', (e) => {
    const testo = e.target.value.trim();
    contenuto.hidden = Boolean(testo);
    risultati.hidden = !testo;
    if (!testo) return;
    const trovati = filtra(elenco, testo);
    risultati.innerHTML = trovati.length
      ? html`<div class="elenco staccato">${trovati.map(disegna)}</div>`
      : html`<p class="attesa">Nessun ristorante trovato.</p>`;
    riempiFoto(risultati);
  });
}

// "Più recente" guarda la data dell'ultima visita; se manca, quella in cui è stata salvata.
function ordinati(elenco) {
  const recenti = (a, b) => giorno(b.visite[0]).localeCompare(giorno(a.visite[0])) || b.visite[0].aggiunto_il.localeCompare(a.visite[0].aggiunto_il);
  return [...elenco].sort((a, b) => (ordine === 'voto' && (b.voto ?? -1) - (a.voto ?? -1)) || recenti(a, b));
}
const ORDINI = { recenti: 'Più recente', voto: 'Voto più alto' };
const sceltaOrdine = () => html`<div class="ordina"><select aria-label="Ordina i ristoranti">
  ${Object.entries(ORDINI).map(([v, n]) => html`<option value="${v}" ${v === ordine && html`selected`}>${n}</option>`)}</select>
  <span aria-hidden="true"><b>${ORDINI[ordine]}</b>${icona('giu', 14)}</span></div>`;
// Cambia solo l'elenco. La tendina non va ricreata né rimessa a fuoco: su iPhone si riaprirebbe da sola.
function attivaOrdine(elenco) {
  $('.ordina select')?.addEventListener('change', (e) => {
    ordine = e.target.value;
    $('.ordina b').textContent = ORDINI[ordine];
    $('#elenco').innerHTML = html`${ordinati(elenco).map(scheda)}`;
    riempiFoto($('#elenco'));
  });
}

function tessera(r) {
  const dentro = luoghi().filter((x) => x.raccolte.includes(r.id));
  const { copertina: foto, ritaglio } = immagineRaccolta(r, dentro);
  return html`<a class="tessera" href="#/raccolta/${r.id}">
    <span class="miniatura ${foto ? '' : 'piena'}">${foto ? immagine(piccola(foto), '', ritaglio) : icona(disegnoRaccolta(r), 40)}</span>
    <span><b>${r.nome}</b><small>${contaRaccolta(r, dentro.length)}</small></span></a>`;
}

async function chiediRaccolta() {
  const nome = await chiedi({ titolo: 'Nuova raccolta', conferma: 'Crea', campo: { etichetta: 'Nome, per esempio "Milano" o "Sushi"' } });
  if (!nome) return null;
  try { return await dati.creaRaccolta(nome); } catch (e) { avvisa(e.message); return null; }
}

// ---- Pagine

function home() {
  const nome = archivio.utente.user_metadata?.nome;
  const tutti = ordinati(provati());
  const attesa = daProvareTutti().length;
  app.innerHTML = html`<main class="pagina">
    ${testata(nome ? `Ciao, ${nome}` : 'Ciao', 'Dove hai mangiato di buono?')}
    ${casella('Cerca un ristorante')}<div id="risultati" hidden></div><div id="contenuto">
    ${tutti.length ? html`<div class="titolo-sezione"><h2>I tuoi ristoranti</h2>${sceltaOrdine()}</div><div class="elenco" id="elenco">${tutti.map(scheda)}</div>`
      : html`<div class="vuoto"><p>${attesa ? 'Non hai ancora dato voti.' : 'Il tuo diario è ancora vuoto.'} Aggiungi il primo ristorante che hai provato.</p><a class="primario" href="#/nuovo">${icona('piu', 20)}Aggiungi ristorante</a></div>`}
    ${archivio.raccolte.length > 0 && html`<div class="titolo-sezione"><h2>Le tue raccolte</h2><a href="#/raccolte">Vedi tutte${icona('avanti', 16)}</a></div><div class="striscia">${archivio.raccolte.map(tessera)}</div>`}
    </div></main>${menu('Home')}`;
  attivaRicerca(luoghi());
  attivaOrdine(tutti);
}

function raccolte() {
  app.innerHTML = html`<main class="pagina">${testata('Raccolte', 'Le tue liste, come vuoi tu')}
    ${casella('Cerca un ristorante')}<div id="risultati" hidden></div>
    <div id="contenuto" class="tessere">${archivio.raccolte.map(tessera)}<button class="larga">${icona('piu', 20)}Nuova raccolta</button></div></main>${menu('Raccolte')}`;
  attivaRicerca(luoghi());
  alClic('.larga', async () => { const r = await chiediRaccolta(); if (r) vai(`#/raccolta/${r.id}`); });
}

function raccolta(id) {
  const r = archivio.raccolte.find((x) => x.id === id);
  if (!r) return sostituisci('#/raccolte');
  const dentro = luoghi().filter((x) => x.raccolte.includes(id));
  const { copertina: foto, ritaglio } = immagineRaccolta(r, dentro);
  app.innerHTML = html`<main class="pagina">
    <div class="copertina bassa ${foto ? '' : 'piena'}">${foto ? immagine(foto, '', ritaglio) : icona(disegnoRaccolta(r), 64)}
      <a class="tondo sinistra" href="#/raccolte" aria-label="Torna alle raccolte">${icona('indietro', 22)}</a>
      <button class="tondo destra ${r.preferiti ? '' : 'seconda'}" id="immagine" aria-label="Cambia immagine">${icona('foto', 20)}</button>
      ${!r.preferiti && html`<button class="tondo destra" id="rinomina" aria-label="Cambia nome">${icona('modifica', 20)}</button>`}</div>
    <header class="testata compatta"><h1>${r.nome}</h1><p class="tenue">${contaRaccolta(r, dentro.length)}</p></header>
    ${dentro.length ? html`<div class="titolo-sezione"><h2>Ristoranti</h2>${sceltaOrdine()}</div><div class="elenco" id="elenco">${ordinati(dentro).map(scheda)}</div>
      <div class="elenco staccato"><a class="secondario" href="#/scegli/${id}">${icona('piu', 20)}Aggiungi ristoranti</a></div>`
      : html`<div class="vuoto"><p>Qui non c’è ancora nessun ristorante.</p><a class="primario" href="#/scegli/${id}">${icona('piu', 20)}Aggiungi ristoranti</a></div>`}
    ${!r.preferiti && html`<div class="elenco staccato"><button class="testuale rosso" id="elimina">${icona('cestino', 20)}Elimina raccolta</button></div>`}
    </main>${menu('Raccolte')}`;
  attivaOrdine(dentro);
  alClic('#immagine', () => scegliImmagine(r));
  alClic('#rinomina', async (e) => {
    const nome = await chiedi({ titolo: 'Cambia nome', conferma: 'Salva', campo: { etichetta: 'Nome della raccolta', valore: r.nome } });
    if (nome) await lavora(e.target.closest('button'), async () => { await dati.rinominaRaccolta(id, nome); mostra(true); });
  });
  alClic('#elimina', async (e) => {
    const pulsante = e.currentTarget;
    if (await chiedi({ titolo: `Eliminare "${r.nome}"?`, testo: 'I ristoranti che contiene restano salvati.', conferma: 'Elimina', pericolo: true }))
      await lavora(pulsante, async () => { await dati.eliminaRaccolta(id); sostituisci('#/raccolte'); });
  });
}

function scegliImmagine(r) {
  const d = document.createElement('dialog');
  d.className = 'scelte';
  d.innerHTML = html`<h2>Immagine della raccolta</h2>
    <p>${r.foto ? 'Stai usando una foto scelta da te.' : 'Ora si vede la copertina di un ristorante della raccolta, se c’è.'}</p>
    <p class="errore" role="alert"></p>
    <label class="primario">${icona('foto', 20)}<span>${r.foto ? 'Scegli un’altra foto' : 'Scegli dalla galleria'}</span><input type="file" accept="image/*"></label>
    ${r.foto && html`<button type="button" class="secondario" id="ritaglia">Ritaglia</button><button type="button" class="secondario" id="automatica">Torna a quella automatica</button>`}
    <button type="button" class="testuale">Chiudi</button>`;
  document.body.append(d);
  const errore = d.querySelector('.errore'), campoFoto = d.querySelector('input'), testo = d.querySelector('label span');
  const salva = async (azione) => {
    const comandi = [...d.querySelectorAll('button, input')], prima = testo.textContent;
    comandi.forEach((x) => { x.disabled = true; });
    errore.textContent = '';
    testo.textContent = 'Salvo…';
    try { await azione(); avvisa('Immagine aggiornata.'); d.close(); if (location.hash === `#/raccolta/${r.id}`) mostra(true); }
    catch (e) { errore.textContent = e.message; testo.textContent = prima; campoFoto.value = ''; comandi.forEach((x) => { x.disabled = false; }); }
  };
  campoFoto.addEventListener('change', () => { if (campoFoto.files[0]) salva(async () => dati.cambiaImmagine(r, await preparaFoto(campoFoto.files[0]))); });
  d.querySelector('#automatica')?.addEventListener('click', () => salva(() => dati.cambiaImmagine(r, null)));
  d.querySelector('#ritaglia')?.addEventListener('click', async () => {
    try {
      const scelto = await scegliRitaglio((await dati.indirizziFoto([r.foto]))(r.foto), r.ritaglio);
      if (scelto !== undefined) await salva(() => dati.cambiaImmagine(r, r.foto, scelto));
    } catch (e) { errore.textContent = e.message; }
  });
  d.querySelector('.testuale').addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  d.showModal();
}

// L'elenco dei ristoranti già salvati, da cui scegliere quelli da tenere nella raccolta.
function scegli(id) {
  const r = archivio.raccolte.find((x) => x.id === id);
  if (!r) return sostituisci('#/raccolte');
  const tutti = luoghi().sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  const dentro = new Set(tutti.filter((l) => l.raccolte.includes(id)).map((l) => l.id));
  const scelti = new Set(dentro);
  const cambiati = () => tutti.filter((l) => dentro.has(l.id) !== scelti.has(l.id));
  const riga = (l) => html`<label class="scheda scelta"><input type="checkbox" value="${l.id}" ${scelti.has(l.id) && html`checked`}>
    <span class="miniatura">${l.copertina ? immagine(piccola(l.copertina), '', l.ritaglio) : icona('piatto', 28)}</span>
    <span class="scheda-testo"><b>${l.nome}</b><small>${[l.stato === 'da_provare' && 'Da provare', haIndirizzo(l) && l.posizione].filter(Boolean).join(' · ')}</small></span>
    <span class="spunta">${icona('fatto', 18)}</span></label>`;
  const nuovo = html`<a class="testuale" href="#/nuovo/raccolta/${id}">${icona('piu', 20)}Crea un ristorante nuovo</a>`;
  app.innerHTML = html`<header class="barra"><button type="button" id="indietro" aria-label="Indietro">${icona('indietro')}</button><h1>${r.nome}</h1></header>
    ${tutti.length ? html`<p class="tenue guida" role="status"></p>${casella('Cerca un ristorante')}
      <div class="elenco staccato" id="elenco">${tutti.map(riga)}</div><div class="elenco staccato">${nuovo}</div>
      <div class="fondo"><p class="errore" role="alert"></p><button class="primario" id="salva">Salva</button></div>`
      : html`<div class="vuoto"><p>Non hai ancora salvato nessun ristorante.</p>${nuovo}</div>`}`;
  const guida = () => {
    if (tutti.length) $('.guida').textContent = r.preferiti ? `Scegli i tuoi preferiti: ${scelti.size} di ${MAX_PREFERITI}.` : 'Tocca i ristoranti da tenere in questa raccolta.';
  };
  guida();
  const torna = () => { if (passi > 0) indietro(); else sostituisci(`#/raccolta/${id}`); };
  alClic('#indietro', async () => {
    if (!cambiati().length || await chiedi({ titolo: 'Uscire senza salvare?', testo: 'Le modifiche andranno perse.', conferma: 'Esci', pericolo: true })) torna();
  });
  if (!tutti.length) return;
  $('#elenco').addEventListener('change', (e) => {
    if (e.target.checked && r.preferiti && scelti.size >= MAX_PREFERITI) {
      e.target.checked = false;
      avvisa(PREFERITI_PIENI);
    } else if (e.target.checked) scelti.add(e.target.value);
    else scelti.delete(e.target.value);
    guida();
  });
  $('.ricerca input').addEventListener('input', (e) => {
    const trovati = filtra(tutti, e.target.value);
    $('#elenco').innerHTML = trovati.length ? html`${trovati.map(riga)}` : html`<p class="attesa">Nessun ristorante trovato.</p>`;
    riempiFoto($('#elenco'));
  });
  alClic('#salva', (e) => lavora(e.currentTarget, async () => {
    for (const l of cambiati()) {
      await dati.allineaVisite(l.visite, { raccolte: scelti.has(l.id) ? [...l.raccolte, id] : l.raccolte.filter((x) => x !== id) });
      if (scelti.has(l.id)) dentro.add(l.id); else dentro.delete(l.id);
    }
    avvisa('Raccolta aggiornata.');
    torna();
  }, $('.fondo .errore')));
}

function schedaDaProvare(r) {
  const sotto = r.note.split('\n')[0] || nomiRaccolte(r).join(', ') || (haIndirizzo(r) ? r.posizione : '');
  return html`<article class="da-provare">
    <a class="riga" href="#/ristorante/${r.id}"><span class="segno">${icona('segnalibro', 22)}</span><span class="scheda-testo"><b>${r.nome}</b>${sotto && html`<small>${sotto}</small>`}</span></a>
    <a class="secondario" href="#/modifica/${r.id}/voti">${icona('fatto', 18)}L’ho provato, do i voti</a></article>`;
}

function daProvare() {
  const elenco = daProvareTutti();
  app.innerHTML = html`<main class="pagina">${testata('Da provare', 'I posti in cui vuoi andare')}
    ${elenco.length ? html`${casella('Cerca tra quelli da provare')}<div id="risultati" hidden></div><div id="contenuto" class="elenco staccato">${elenco.map(schedaDaProvare)}</div>`
      : html`<div class="vuoto"><p>Hai sentito parlare di un posto interessante? Salvalo qui per non dimenticarlo.</p><a class="primario" href="#/nuovo/da-provare">${icona('piu', 20)}Aggiungi un posto</a></div>`}
    </main>${menu('Da provare')}`;
  if (elenco.length) attivaRicerca(elenco, schedaDaProvare);
}

const dataLunga = (d) => new Date(`${d}T12:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
function mappa(r) {
  const link = r.posizione.match(/https?:\/\/\S+/i)?.[0];
  return link ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.nome} ${r.posizione}`)}`;
}

const etichette = (l) => {
  const sue = archivio.raccolte.filter((x) => l.raccolte.includes(x.id));
  return sue.length > 0 && html`<div class="etichette">${sue.map((x) => html`<a href="#/raccolta/${x.id}">${x.nome}</a>`)}</div>`;
};
const sezionePosizione = (r) => r.posizione && html`<section><h2>Posizione</h2><a class="luogo" href="${mappa(r)}" target="_blank" rel="noopener noreferrer">${icona('luogo', 22)}<span>${haIndirizzo(r) ? r.posizione : r.nome}<small>Apri nella mappa</small></span>${icona('avanti', 18)}</a></section>`;

// La scheda di un ristorante. Con una visita sola si vede subito quella, altrimenti l'elenco di tutte.
function ristorante(id) {
  const l = luoghi().find((x) => x.visite.some((v) => v.id === id));
  if (!l) return sostituisci('#/');
  if (l.visite.length === 1) return dettaglio(id);
  const visita = (v) => {
    const riga = v.note.split('\n').find((x) => x.trim());
    return html`<a class="scheda" href="#/visita/${v.id}">
      <span class="miniatura">${v.foto[0] ? immagine(piccola(v.foto[0]), '', v.ritaglio) : icona('piatto', 28)}</span>
      <span class="scheda-testo"><b>${v.data_visita ? dataLunga(v.data_visita) : 'Senza data'}</b>${riga && html`<small>${riga}</small>`}</span>
      <span class="voto" aria-label="Voto ${numero(media(v))} su 5">${stella()}${numero(media(v))}</span></a>`;
  };
  app.innerHTML = html`<main>
    <div class="copertina">${l.copertina ? immagine(l.copertina, `Foto di ${l.nome}`, l.ritaglio) : icona('piatto', 72)}
      <button class="tondo sinistra" id="indietro" aria-label="Indietro">${icona('indietro', 22)}</button></div>
    <div class="dettaglio">
      <div class="intestazione"><div><h1>${l.nome}</h1><p class="tenue">${contaVisite(l)}</p>${etichette(l)}</div>
        <div class="voto-grande" aria-label="Media delle visite ${numero(l.voto)} su 5"><b>${numero(l.voto)}</b><span>media</span></div></div>
      <a class="primario" href="#/nuovo/visita/${id}">${icona('piu', 20)}Aggiungi una visita</a>
      <section><h2>Le tue visite</h2>${l.visite.map(visita)}</section>
      ${sezionePosizione(l)}
    </div></main>`;
  alClic('#indietro', indietro);
}

function dettaglio(id) {
  const r = archivio.ristoranti.find((x) => x.id === id);
  if (!r) return sostituisci('#/');
  const luogo = luogoDi(r), altre = luogo.visite.filter((v) => v !== r);
  const provato = r.stato === 'provato';
  app.innerHTML = html`<main>
    <div class="copertina">${r.foto[0] ? immagine(r.foto[0], `Foto di ${r.nome}`, r.ritaglio) : icona('piatto', 72)}
      <button class="tondo sinistra" id="indietro" aria-label="Indietro">${icona('indietro', 22)}</button>
      <a class="tondo destra" href="#/modifica/${id}" aria-label="Modifica">${icona('modifica', 20)}</a></div>
    <div class="dettaglio">
      <div class="intestazione"><div><h1>${r.nome}</h1>
        <p class="tenue">${!provato ? 'Da provare' : r.data_visita ? `Visita del ${dataLunga(r.data_visita)}` : 'Provato'}</p>
        ${etichette(luogo)}</div>
        ${provato && html`<div class="voto-grande" aria-label="Voto complessivo ${numero(media(r))} su 5"><b>${numero(media(r))}</b><span>su 5</span></div>`}</div>
      ${provato ? html`<section class="voti" aria-label="Voti">${VOTI.map(([c, n]) => html`<div><span>${n}</span>${stelle(r[c])}<b aria-hidden="true">${numero(r[c])}</b></div>`)}</section>
        <button class="secondario" id="condividi">${icona('condividi', 20)}Condividi</button>
        ${!altre.length && html`<a class="secondario" href="#/nuovo/visita/${id}">${icona('piu', 20)}Aggiungi un’altra visita</a>`}`
        : html`<a class="primario" href="#/modifica/${id}/voti">${icona('fatto', 20)}L’ho provato, do i voti</a>`}
      ${r.note && html`<section><h2>Note</h2><p class="note">${r.note}</p></section>`}
      ${r.foto.length > 1 && html`<section><h2>Foto</h2><div class="galleria">${r.foto.map((f, i) => html`<button data-apri="${f}" aria-label="Apri la foto ${i + 1}">${immagine(piccola(f))}</button>`)}</div></section>`}
      ${sezionePosizione(r)}
      <button class="testuale rosso" id="elimina">${icona('cestino', 20)}${altre.length ? 'Elimina questa visita' : 'Elimina ristorante'}</button>
    </div></main>`;
  alClic('#indietro', indietro);
  alClic('#condividi', () => condividi(r));
  app.querySelectorAll('[data-apri]').forEach((b) => b.addEventListener('click', () => apriFoto(b.dataset.apri)));
  alClic('#elimina', async (e) => {
    const pulsante = e.currentTarget;
    if (await chiedi({ titolo: altre.length ? 'Eliminare questa visita?' : `Eliminare "${r.nome}"?`, testo: altre.length ? 'Si cancellano i suoi voti, le note e le foto. Le altre visite restano. Non si può annullare.' : 'Si cancellano anche voti, note e foto. Non si può annullare.', conferma: 'Elimina', pericolo: true }))
      await lavora(pulsante, async () => { await dati.eliminaRistorante(r); avvisa(altre.length ? 'Visita eliminata.' : 'Ristorante eliminato.'); if (altre.length) sostituisci(`#/ristorante/${altre[0].id}`); else indietro(); });
  });
}

// Prima si vede l'immagine, poi si sceglie dove mandarla: il telefono apre la condivisione solo subito dopo un tocco.
async function condividi(r) {
  const d = document.createElement('dialog');
  d.className = 'condivisione';
  d.innerHTML = html`<h2>Condividi</h2><div class="anteprima"><p role="status">Preparo l’immagine…</p></div>
    <p class="tenue">Le tue note e le raccolte non compaiono.</p><p class="errore" role="alert"></p>
    <div class="azioni"><button type="button" class="secondario">Chiudi</button><button type="button" class="primario" disabled>Condividi</button></div>`;
  document.body.append(d);
  const invia = d.querySelector('.primario'), zona = d.querySelector('.anteprima'), errore = d.querySelector('.errore');
  let indirizzo;
  d.querySelector('.secondario').addEventListener('click', () => d.close());
  d.addEventListener('close', () => { d.remove(); if (indirizzo) setTimeout(() => URL.revokeObjectURL(indirizzo), 60000); });
  d.showModal();
  try {
    const foto = r.foto[0] && (await dati.indirizziFoto([r.foto[0]]))(r.foto[0]);
    const file = await creaImmagine(r, { foto, posizione: haIndirizzo(r) ? r.posizione : '', visita: r.data_visita ? `Visita del ${dataLunga(r.data_visita)}` : '' });
    if (!d.isConnected) return;
    indirizzo = URL.createObjectURL(file);
    zona.innerHTML = html`<img src="${indirizzo}" alt="Immagine con nome, foto e voti di ${r.nome}">`;
    const condivisibile = navigator.canShare?.({ files: [file] });
    if (!condivisibile) invia.textContent = 'Scarica';
    invia.disabled = false;
    invia.addEventListener('click', async () => {
      errore.textContent = '';
      if (!condivisibile) {
        const a = document.createElement('a');
        a.href = indirizzo;
        a.download = file.name;
        a.click();
        return;
      }
      try { await navigator.share({ files: [file] }); d.close(); }
      // Chiudere il pannello del telefono senza scegliere nulla non è un errore.
      catch (e) { if (e.name !== 'AbortError') errore.textContent = 'Non riesco ad aprire la condivisione. Tieni premuta l’immagine per salvarla.'; }
    });
  } catch (e) { zona.remove(); errore.textContent = e.message; }
}

function apriFoto(percorso) {
  const d = document.createElement('dialog');
  d.className = 'visore';
  d.innerHTML = html`${immagine(percorso, 'Foto')}<button class="tondo destra" aria-label="Chiudi">${icona('chiudi', 22)}</button>`;
  document.body.append(d);
  d.addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  d.showModal();
  riempiFoto(d);
}

// ---- Nuovo ristorante e modifica

// Un posto da provare ha una pagina più breve: nome, note e posizione.
// Le foto e le raccolte che avesse già restano salvate anche se qui non si vedono.
// luogo: il ristorante a cui appartiene la visita, quando è già nel diario.
function modificaRistorante(r, { stato, raccolta: idRaccolta, luogo } = {}) {
  luogo ??= r && luogoDi(r);
  const nuovaVisita = !r && luogo;
  const preferiti = archivio.raccolte.find((x) => x.preferiti)?.id;
  if (idRaccolta && idRaccolta === preferiti && !postoNeiPreferiti()) { idRaccolta = null; avvisa(PREFERITI_PIENI); }
  const b = {
    stato: stato ?? r?.stato ?? 'provato',
    foto: [...(r?.foto ?? [])],
    raccolte: new Set([...(luogo?.raccolte ?? []), ...(idRaccolta ? [idRaccolta] : [])]),
    ...Object.fromEntries(VOTI.map(([c]) => [c, r?.[c] ?? null])),
  };
  const provato = b.stato === 'provato';
  // L'inquadratura di ogni foto provata come copertina: si salva solo quella della copertina scelta.
  const ritagli = new Map(b.foto[0] && r.ritaglio ? [[b.foto[0], r.ritaglio]] : []);
  let toccato = false;
  app.innerHTML = html`<header class="barra"><button type="button" id="indietro" aria-label="Indietro">${icona('indietro')}</button><h1>${r && r.stato === b.stato ? 'Modifica' : r ? 'Dai i voti' : nuovaVisita ? 'Nuova visita' : provato ? 'Nuovo ristorante' : 'Da provare'}</h1></header>
  <form class="ristorante">
    <div class="nome-proposte">
      <label class="campo"><span>Nome del ristorante</span><input name="nome" required maxlength="120" autocomplete="off" ${!r && html`role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="proposte"`} value="${luogo?.nome ?? ''}"></label>
      <div class="proposte" id="proposte" role="listbox" aria-label="Ristoranti già salvati" hidden></div>
    </div>
    <label class="campo"><span>Posizione</span><input name="posizione" maxlength="500" autocomplete="off" placeholder="Indirizzo o link di Google Maps" value="${luogo?.posizione ?? ''}"></label>
    ${r && luogo.visite.length > 1 && html`<p class="tenue">Nome, posizione e raccolte valgono per tutte le visite di questo ristorante.</p>`}
    ${provato && html`<div class="riquadro-voti"><div class="voti">${VOTI.map(([c, n]) => html`<div><span>${n}</span><div data-voto="${c}"></div><output>${numero(b[c])}</output></div>`)}</div>
      <div class="complessivo"><span>Voto complessivo</span><output id="media"></output></div></div>
    <label class="campo"><span>Data della visita</span><input name="data_visita" type="date" value="${r?.data_visita ?? ''}"></label>
    <div class="campo"><span>Foto (massimo ${MAX_FOTO})</span><div class="foto-modulo"></div></div>`}
    <label class="campo"><span>Note</span><textarea name="note" maxlength="5000" placeholder="${provato ? 'Cosa ti è piaciuto e cosa no' : 'Chi te l’ha consigliato, cosa vuoi assaggiare'}">${r?.note ?? ''}</textarea></label>
    ${provato && html`<div class="campo"><span>Raccolte</span><div class="etichette" id="raccolte"></div></div>`}
    <p class="errore" role="alert"></p>
    <button type="submit" class="primario">Salva</button>
  </form>`;
  const f = $('form'), errore = $('.errore'), salva = $('[type=submit]');

  const aggiornaMedia = () => { $('#media').textContent = numero(media(b)); };
  const disegnaRaccolte = () => {
    $('#raccolte').innerHTML = html`${archivio.raccolte.map((x) => html`<button type="button" class="pillola" data-id="${x.id}" aria-pressed="${b.raccolte.has(x.id) ? 'true' : 'false'}">${x.nome}</button>`)}<button type="button" class="pillola nuova">+ Nuova</button>`;
  };
  // La prima foto è la copertina: sceglierne un'altra la porta in cima.
  const disegnaFoto = () => {
    const zona = $('.foto-modulo');
    zona.querySelectorAll('img[src^=blob]').forEach((i) => URL.revokeObjectURL(i.src));
    zona.innerHTML = html`${b.foto.map((x, i) => html`<div>${typeof x === 'string' ? immagine(i ? piccola(x) : x) : html`<img src="${URL.createObjectURL(x.piccola)}" alt="">`}<button type="button" data-togli="${i}" aria-label="Togli la foto ${i + 1}">${icona('chiudi', 28)}</button><button type="button" data-copertina="${i}" aria-pressed="${i ? 'false' : 'true'}">${i ? 'Usa come copertina' : 'Copertina'}</button>${!i && html`<button type="button" data-ritaglia>Ritaglia</button>`}</div>`)}
      ${b.foto.length < MAX_FOTO && html`<label>${icona('foto', 28)}${b.foto.length ? 'Altra foto' : 'Aggiungi una foto'}<input type="file" accept="image/*" multiple></label>`}`;
    riempiFoto(zona);
    if (b.foto.length) inquadra(zona.querySelector('img'), ritagli.get(b.foto[0]));
  };

  if (provato) {
    VOTI.forEach(([c, n]) => {
      const el = $(`[data-voto=${c}]`);
      creaVoto(el, n, b[c], (v) => { b[c] = v; toccato = true; el.nextElementSibling.textContent = numero(v); aggiornaMedia(); });
    });
    $('#raccolte').addEventListener('click', async (e) => {
      const p = e.target.closest('button');
      if (!p) return;
      if (p.dataset.id) {
        if (p.dataset.id === preferiti && !b.raccolte.has(preferiti) && !postoNeiPreferiti((l) => luogo && l.visite.some((v) => luogo.visite.some((w) => w.id === v.id)))) return avvisa(PREFERITI_PIENI);
        if (!b.raccolte.delete(p.dataset.id)) b.raccolte.add(p.dataset.id);
        p.setAttribute('aria-pressed', b.raccolte.has(p.dataset.id));
      } else {
        const nuova = await chiediRaccolta();
        if (!nuova) return;
        b.raccolte.add(nuova.id);
        disegnaRaccolte();
      }
      toccato = true;
    });
    $('.foto-modulo').addEventListener('click', async (e) => {
      const p = e.target.closest('button');
      if (!p || p.dataset.copertina === '0') return;
      if ('ritaglia' in p.dataset) {
        const foto = b.foto[0], locale = typeof foto !== 'string' && URL.createObjectURL(foto.grande);
        await lavora(p, async () => {
          const indirizzo = locale || (await dati.indirizziFoto([foto]))(foto);
          if (!indirizzo) throw new Error('Non riesco ad aprire la foto. Riprova.');
          const scelto = await scegliRitaglio(indirizzo, ritagli.get(foto));
          if (scelto === undefined) return;
          ritagli.set(foto, scelto);
          toccato = true;
          if (p.isConnected) inquadra(p.parentElement.querySelector('img'), scelto);
        });
        if (locale) URL.revokeObjectURL(locale);
        return;
      }
      const [scelta] = b.foto.splice(Number(p.dataset.togli ?? p.dataset.copertina), 1);
      if (p.dataset.copertina) b.foto.unshift(scelta);
      toccato = true;
      disegnaFoto();
      if (p.dataset.copertina) $('[data-copertina="0"]').focus();
    });
    $('.foto-modulo').addEventListener('change', async (e) => {
      const file = [...e.target.files];
      if (file.length > MAX_FOTO - b.foto.length) avvisa(`Puoi salvare al massimo ${MAX_FOTO} foto per ristorante.`);
      toccato = true;
      await lavora(salva, async () => {
        try { for (const x of file.slice(0, MAX_FOTO - b.foto.length)) b.foto.push(await preparaFoto(x)); }
        finally { if (f.isConnected) disegnaFoto(); }
      }, errore);
    });
    aggiornaMedia(); disegnaRaccolte(); disegnaFoto();
  }
  if (!r) suggerisci(f.nome, $('#proposte'), (testo) => {
    const parole = normale(testo).split(' ');
    // Scegliere un posto da provare apre la sua pagina: si propone solo se qui non c'è ancora altro da perdere.
    const vuoto = !f.posizione.value && !f.note.value && !f.data_visita?.value && !b.foto.length && VOTI.every(([c]) => b[c] === null);
    return luoghi().filter((l) => (l.stato === 'provato' || vuoto) && parole.every((p) => normale(l.nome).includes(p)))
      .map((l) => ({ nome: l.nome, sotto: [l.stato === 'provato' ? contaVisite(l) : 'Da provare', haIndirizzo(l) && l.posizione].filter(Boolean).join(' · '), luogo: l }));
  }, ({ luogo: scelto }) => {
    if (scelto.stato === 'da_provare') return sostituisci(`#/modifica/${scelto.id}${provato ? `/voti/${idRaccolta ?? ''}` : ''}`);
    luogo = scelto;
    f.nome.value = scelto.nome;
    f.posizione.value = scelto.posizione;
    toccato = true;
    if (provato) { scelto.raccolte.forEach((x) => b.raccolte.add(x)); disegnaRaccolte(); }
  });
  f.addEventListener('input', () => { toccato = true; });
  alClic('#indietro', async () => {
    if (!toccato || await chiedi({ titolo: 'Uscire senza salvare?', testo: 'Le modifiche andranno perse.', conferma: 'Esci', pericolo: true })) indietro();
  });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    lavora(salva, async () => {
      salva.textContent = 'Salvo…';
      try {
        const esistenti = new Set(archivio.raccolte.map((x) => x.id));
        const riga = {
          nome: f.nome.value.trim(), stato: b.stato, note: f.note.value.trim(), posizione: f.posizione.value.trim(),
          raccolte: [...b.raccolte].filter((x) => esistenti.has(x)),
          data_visita: provato && f.data_visita.value ? f.data_visita.value : null,
          ...Object.fromEntries(VOTI.map(([c]) => [c, provato ? b[c] : null])),
        };
        if (provato) riga.ritaglio = ritagli.get(b.foto[0]) ?? null;
        if (!riga.nome) throw new Error('Scrivi il nome del ristorante.');
        // Quando un posto da provare diventa provato, torna in cima ai recenti.
        if (r?.stato === 'da_provare' && provato) riga.aggiunto_il = new Date().toISOString();
        if (riga.raccolte.includes(preferiti) && !postoNeiPreferiti((l) => chiave(l) === chiave(riga) || l.visite.some((v) => v.id === r?.id))) throw new Error(PREFERITI_PIENI);
        const comuni = { nome: riga.nome, posizione: riga.posizione, raccolte: riga.raccolte };
        // Una visita nuova tocca le altre solo se il ristorante è rimasto quello scelto.
        if (provato && luogo && (r || chiave(riga) === chiave(luogo))) {
          const uguale = (v) => v.nome === comuni.nome && v.posizione === comuni.posizione && String([...v.raccolte].sort()) === String([...comuni.raccolte].sort());
          await dati.allineaVisite(luogo.visite.filter((v) => v.id !== r?.id && !uguale(v)), comuni);
        }
        const salvato = await dati.salvaRistorante(riga, b.foto, r);
        avvisa('Salvato.');
        if (nuovaVisita || (r && r.stato === b.stato)) indietro(); else sostituisci(`#/ristorante/${salvato.id}`);
      } finally { salva.textContent = 'Salva'; }
    }, errore);
  });
}

// ---- Profilo

function profilo() {
  const u = archivio.utente;
  const voce = (id, disegno, titolo, sotto, classe = '') => html`<button id="${id}" class="${classe}">${icona(disegno, 22)}<span><b>${titolo}</b><small>${sotto}</small></span></button>`;
  app.innerHTML = html`<main class="pagina">${testata('Profilo', [u.user_metadata?.nome, u.email].filter(Boolean).join(', '))}
    <div class="numeri"><div><b>${provati().length}</b>provati</div><div><b>${daProvareTutti().length}</b>da provare</div><div><b>${archivio.raccolte.length}</b>raccolte</div></div>
    <p class="privato">${icona('lucchetto', 22)}Gli altri utenti non vedono quello che salvi.</p>
    <div class="voci"><a href="#/cambia-password">${icona('lucchetto', 22)}<span><b>Cambia password</b><small>Ti serve quella attuale</small></span></a>
      ${voce('esporta', 'scarica', 'Esporta i miei dati', 'Scarica voti e note, senza le foto')}
      ${voce('esci', 'esci', 'Esci', 'Su questo dispositivo')}
      ${voce('elimina', 'cestino', 'Elimina account', 'Cancella anche tutti i tuoi dati', 'rosso')}</div></main>${menu('Profilo')}`;
  alClic('#esporta', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([dati.esportaCsv()], { type: 'text/csv;charset=utf-8' }));
    a.download = `note-di-sapore-${new Date().toLocaleDateString('sv-SE')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  });
  alClic('#esci', (e) => lavora(e.currentTarget, async () => { await dati.esci(); caricato = false; sostituisci('#/accedi'); }));
  alClic('#elimina', async (e) => {
    const pulsante = e.currentTarget;
    if (await chiedi({ titolo: 'Eliminare l’account?', testo: 'Si cancellano per sempre ristoranti, voti, note, raccolte e foto.', conferma: 'Elimina tutto', pericolo: true }))
      await lavora(pulsante, async () => { await dati.eliminaAccount(); caricato = false; sostituisci('#/accedi'); avvisa('Account eliminato.'); });
  });
}

function cambiaPassword() {
  modulo(html`<header class="barra"><a href="#/profilo" aria-label="Torna al profilo">${icona('indietro')}</a><h1>Cambia password</h1></header><form class="modulo">
    ${campo('attuale', 'Password attuale', 'password', html`autocomplete="current-password"`)}
    ${campo('nuova', 'Nuova password (almeno 8 caratteri)', 'password', NUOVA)}
    <p class="errore" role="alert"></p><button type="submit" class="primario">Salva</button></form>`,
  async (v) => { await dati.cambiaPassword(v.attuale, v.nuova); avvisa('Password cambiata.'); sostituisci('#/profilo'); });
}

// ---- Navigazione

let passi = 0;
const indietro = () => { if (passi > 0) { passi -= 2; history.back(); } else sostituisci('#/'); };

const PAGINE = {
  '': home, raccolte, raccolta, scegli, 'da-provare': daProvare, profilo, 'cambia-password': cambiaPassword, ristorante, visita: dettaglio,
  nuovo: (tipo, id) => {
    const luogo = tipo === 'visita' && luoghi().find((l) => l.stato === 'provato' && l.visite.some((v) => v.id === id));
    if (tipo === 'visita' && !luogo) return sostituisci('#/');
    modificaRistorante(null, { stato: tipo === 'da-provare' ? 'da_provare' : 'provato', raccolta: tipo === 'raccolta' ? id : null, luogo: luogo || null });
  },
  modifica: (id, voti, idRaccolta) => {
    const r = archivio.ristoranti.find((x) => x.id === id);
    if (r) modificaRistorante(r, voti === 'voti' ? { stato: 'provato', raccolta: idRaccolta } : {}); else sostituisci('#/');
  },
};
const ACCESSO = { accedi, registrati, recupera };

async function mostra(resta = false) {
  document.querySelectorAll('dialog').forEach((d) => d.close());
  const [pagina, ...resto] = location.hash.replace(/^#\/?/, '').split('/');
  if (recupero && archivio.utente) return nuovaPassword();
  if (!archivio.utente) return (ACCESSO[pagina] ?? accedi)();
  if (pagina in ACCESSO) return sostituisci('#/');
  if (!caricato) {
    app.innerHTML = html`<p class="attesa">Apro il tuo diario…</p>`;
    try { await dati.carica(); caricato = true; }
    catch (e) {
      app.innerHTML = html`<div class="vuoto"><p>${e.message}</p><button class="primario">Riprova</button></div>`;
      alClic('button', () => mostra());
      return;
    }
    return mostra();
  }
  (PAGINE[pagina] ?? home)(...resto);
  if (resta !== true) window.scrollTo(0, 0);
  riempiFoto();
}

window.addEventListener('hashchange', () => { passi += 1; mostra(); });

if (!dati.configurata) {
  app.innerHTML = html`${testaAccesso}<div class="modulo"><h2>Manca poco</h2><p>L’app non è ancora collegata al database. I passaggi sono nel file README.</p></div>`;
} else {
  try {
    await dati.avvia(() => { caricato = false; mostra(); });
    if (dati.erroreLink) avvisa('Il link non è più valido. Chiedine uno nuovo.');
    if (!location.hash.startsWith('#/')) history.replaceState(null, '', '#/');
    mostra();
  } catch (e) {
    app.innerHTML = html`<p class="attesa">${e.message}</p>`;
  }
}
