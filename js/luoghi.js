// Suggerisce i ristoranti mentre si scrive il nome, con i dati di OpenStreetMap.
// Usa il servizio gratuito Photon, che chiede solo un uso ragionevole: per questo
// si cerca dopo una pausa nella scrittura e le ricerche già fatte non si ripetono.
import { html } from './ui.js';

const SERVIZIO = 'https://photon.komoot.io/api/';
const TIPI = ['amenity:restaurant', 'amenity:cafe', 'amenity:bar', 'amenity:pub', 'amenity:fast_food', 'amenity:ice_cream', 'shop:pastry', 'shop:bakery'];
const PAUSA = 400;
const giaCercati = new Map();

function indirizzo(p) {
  const via = [p.street, p.housenumber].filter(Boolean).join(' ');
  const citta = [p.postcode, p.city ?? p.district ?? p.county].filter(Boolean).join(' ');
  return [via, citta, p.countrycode === 'IT' ? '' : p.country].filter(Boolean).join(', ');
}

async function cerca(testo, segnale) {
  const chiave = testo.toLowerCase();
  if (giaCercati.has(chiave)) return giaCercati.get(chiave);
  // A parità di nome, vengono prima i risultati in Italia.
  const q = new URLSearchParams({ q: testo, limit: 6, lat: 42.5, lon: 12.5, zoom: 5 });
  TIPI.forEach((t) => q.append('osm_tag', t));
  const risposta = await fetch(`${SERVIZIO}?${q}`, { signal: segnale });
  if (!risposta.ok) throw new Error(`Photon ${risposta.status}`);
  const { features } = await risposta.json();
  const visti = new Set();
  const luoghi = features
    .map(({ properties: p }) => ({ nome: p.name, posizione: indirizzo(p) }))
    .filter((l) => l.nome && l.posizione && !visti.has(l.nome + l.posizione) && visti.add(l.nome + l.posizione));
  giaCercati.set(chiave, luoghi);
  return luoghi;
}

export function suggerisciLuoghi(campo, elenco, quandoScelto) {
  let luoghi = [], attivo = -1, timer, richiesta;

  const chiudi = () => {
    clearTimeout(timer);
    richiesta?.abort();
    elenco.hidden = true;
    attivo = -1;
    campo.setAttribute('aria-expanded', 'false');
    campo.removeAttribute('aria-activedescendant');
  };
  const scegli = (i) => { const l = luoghi[i]; chiudi(); quandoScelto(l); };
  const evidenzia = (i) => {
    attivo = i;
    elenco.querySelectorAll('[role=option]').forEach((o, n) => o.setAttribute('aria-selected', n === i));
    if (i >= 0) campo.setAttribute('aria-activedescendant', `luogo-${i}`);
  };
  const mostra = () => {
    elenco.innerHTML = html`${luoghi.length
      ? html`<div role="listbox" aria-label="Ristoranti trovati">${luoghi.map((l, i) => html`<div role="option" id="luogo-${i}" aria-selected="false"><b>${l.nome}</b><small>${l.posizione}</small></div>`)}</div>`
      : html`<p>Non lo trovo sulla mappa. Scrivi tu nome e posizione.</p>`}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>`;
    elenco.hidden = false;
    attivo = -1;
    campo.setAttribute('aria-expanded', String(luoghi.length > 0));
  };

  campo.addEventListener('input', () => {
    chiudi();
    const testo = campo.value.trim();
    if (testo.length < 3) return;
    timer = setTimeout(async () => {
      const questa = richiesta = new AbortController();
      try {
        const trovati = await cerca(testo, questa.signal);
        if (questa.signal.aborted) return;
        luoghi = trovati;
        mostra();
      } catch (e) {
        // I suggerimenti sono un aiuto in più: se il servizio non risponde, si scrive a mano.
        if (e.name !== 'AbortError') console.warn(e);
      }
    }, PAUSA);
  });
  campo.addEventListener('keydown', (e) => {
    if (elenco.hidden || !luoghi.length) return;
    if (e.key === 'ArrowDown') evidenzia((attivo + 1) % luoghi.length);
    else if (e.key === 'ArrowUp') evidenzia(attivo > 0 ? attivo - 1 : luoghi.length - 1);
    else if (e.key === 'Enter' && attivo >= 0) scegli(attivo);
    else if (e.key === 'Escape') chiudi();
    else return;
    e.preventDefault();
  });
  // Toccare un suggerimento non deve prima far perdere il cursore al campo.
  elenco.addEventListener('pointerdown', (e) => e.preventDefault());
  elenco.addEventListener('click', (e) => {
    const o = e.target.closest('[role=option]');
    if (o) scegli(Number(o.id.slice(6)));
  });
  campo.addEventListener('blur', chiudi);
}
