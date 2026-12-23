// Piccoli strumenti per costruire le schermate.

class Html { constructor(testo) { this.testo = testo; } toString() { return this.testo; } }

const CARATTERI = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const proteggi = (v) => String(v).replace(/[&<>"']/g, (c) => CARATTERI[c]);

function inserisci(v) {
  if (v === null || v === undefined || v === false || v === true) return '';
  if (v instanceof Html) return v.testo;
  if (Array.isArray(v)) return v.map(inserisci).join('');
  return proteggi(v);
}

// Ogni valore inserito nel testo viene reso innocuo, a meno che non sia già html``.
export function html(parti, ...valori) {
  return new Html(parti.reduce((testo, parte, i) => testo + inserisci(valori[i - 1]) + parte));
}

const DISEGNI = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  cartella: '<path d="M3 6h6l2 3h10v10H3z"/>',
  segnalibro: '<path d="M6 4h12v17l-6-5-6 5z"/>',
  persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  piu: '<path d="M12 5v14M5 12h14"/>',
  cerca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  indietro: '<path d="M15 5l-7 7 7 7"/>',
  avanti: '<path d="M9 5l7 7-7 7"/>',
  giu: '<path d="M5 9l7 7 7-7"/>',
  luogo: '<path d="M12 21c5-6 7-9 7-12a7 7 0 0 0-14 0c0 3 2 6 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  foto: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>',
  modifica: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
  scarica: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
  condividi: '<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>',
  esci: '<path d="M10 4H4v16h6M9 12h11M16 8l4 4-4 4"/>',
  cestino: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  lucchetto: '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/>',
  fatto: '<path d="M5 12l5 5 9-10"/>',
  chiudi: '<path d="M6 6l12 12M18 6L6 18"/>',
  piatto: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>',
};

export const icona = (nome, misura = 24) => new Html(
  `<svg class="icona" aria-hidden="true" width="${misura}" height="${misura}" viewBox="0 0 24 24">${DISEGNI[nome]}</svg>`);

// Icone del menu: una sagoma piena dietro e una lastra di vetro davanti, con il bordo illuminato.
const VETRI = {
  home: ['<path d="M9.9 2.9a3.2 3.2 0 0 1 4.2 0l7.7 6.7c1.3 1.1.5 3.3-1.2 3.3H3.4c-1.7 0-2.5-2.2-1.2-3.3z"/>', '<path d="M4.6 12a2 2 0 0 1 2-2h10.8a2 2 0 0 1 2 2v5.6a3.6 3.6 0 0 1-3.6 3.6H8.2a3.6 3.6 0 0 1-3.6-3.6z"/>', '<path d="M9.9 20.7v-3.4a2.1 2.1 0 0 1 4.2 0v3.4z"/>'],
  cartella: ['<path d="M3.5 7A3.2 3.2 0 0 1 6.7 3.8h2.7c.8 0 1.5.3 2.1.9l1.3 1.3h4.5A3.2 3.2 0 0 1 20.5 9.2V14h-17z"/>', '<rect x="2" y="9.4" width="20" height="11.6" rx="3.6"/>'],
  segnalibro: ['<path d="M5 6.2A3.6 3.6 0 0 1 8.6 2.6h6.8A3.6 3.6 0 0 1 19 6.2v13.5c0 1.3-1.4 2-2.5 1.3L12 18l-4.5 3c-1.1.7-2.5 0-2.5-1.3z"/>', '<path d="M12 5.7l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z"/>'],
  persona: ['<circle cx="12" cy="7.3" r="4.7"/>', '<path d="M3.2 18.6c.7-4 4.3-6.2 8.8-6.2s8.1 2.2 8.8 6.2c.2 1.4-.8 2.6-2.2 2.6H5.4c-1.4 0-2.4-1.2-2.2-2.6z"/>'],
};
export function iconaVetro(nome, scelta) {
  const [dietro, davanti, porta = ''] = VETRI[nome], tipo = scelta ? '-scelto' : '';
  return new Html(`<svg class="vetro" aria-hidden="true" width="28" height="28" viewBox="0 0 24 24"><g fill="url(#vetro-dietro${tipo})">${dietro}</g><g fill="url(#vetro-davanti${tipo})" stroke="#fff" stroke-width=".9" stroke-linejoin="round">${davanti}</g><g fill="url(#vetro-dietro${tipo})">${porta}</g></svg>`);
}
// Le sfumature usate dalle icone del menu, da mettere una volta nella pagina.
const sfumatura = (id, sopra, sotto) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sopra}"/><stop offset="1" stop-color="${sotto}"/></linearGradient>`;
export const sfumature = new Html(`<svg class="sfumature" aria-hidden="true" width="0" height="0"><defs>${
  sfumatura('vetro-dietro', '#7FA3B3', '#3F6C80')}${sfumatura('vetro-davanti', 'rgb(236 246 250 / .96)', 'rgb(176 207 220 / .82)')}${
  sfumatura('vetro-dietro-scelto', '#2A7391', '#0E4459')}${sfumatura('vetro-davanti-scelto', 'rgb(255 229 160 / .97)', 'rgb(240 184 62 / .92)')}</defs></svg>`);

export const logo = () => new Html('<img class="logo" src="icone/logo-chiaro.png" alt="" width="480" height="450">');

export const FORMA_STELLA = 'M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z';
const STELLA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${FORMA_STELLA}"/></svg>`;
export const stella = () => new Html(`<span class="stella">${STELLA}</span>`);

const disegnoStelle = (voto) =>
  `<span class="stelle-vuote">${STELLA.repeat(5)}</span><span class="stelle-piene mezze-${Math.round((voto ?? 0) * 2)}">${STELLA.repeat(5)}</span>`;

export const numero = (v) => v === null || v === undefined ? '–' : v.toLocaleString('it-IT', { maximumFractionDigits: 1 });

export const stelle = (voto) => html`<span class="stelle" role="img" aria-label="${voto === null ? 'Nessun voto' : `${numero(voto)} stelle su 5`}">${new Html(disegnoStelle(voto))}</span>`;

// Stelle da toccare o trascinare. La metà sinistra di una stella vale mezzo voto.
export function creaVoto(contenitore, etichetta, valoreIniziale, quandoCambia) {
  let valore = valoreIniziale;
  contenitore.className = 'stelle stelle-voto';
  contenitore.tabIndex = 0;
  contenitore.setAttribute('role', 'slider');
  contenitore.setAttribute('aria-label', etichetta);
  contenitore.setAttribute('aria-valuemin', '0');
  contenitore.setAttribute('aria-valuemax', '5');
  contenitore.innerHTML = disegnoStelle(valore);
  const piene = contenitore.querySelector('.stelle-piene');

  const aggiorna = () => {
    piene.className = `stelle-piene mezze-${Math.round((valore ?? 0) * 2)}`;
    contenitore.setAttribute('aria-valuenow', valore ?? 0);
    contenitore.setAttribute('aria-valuetext', valore === null ? 'Nessun voto' : `${numero(valore)} stelle su 5`);
  };
  const imposta = (nuovo) => {
    const limitato = Math.max(0, Math.min(5, nuovo));
    if (limitato === valore) return;
    valore = limitato;
    aggiorna();
    quandoCambia(valore);
  };
  const daPosizione = (x) => {
    const r = contenitore.getBoundingClientRect();
    return Math.ceil(((x - r.left) / r.width) * 10) / 2;
  };

  let inizio = null;
  contenitore.addEventListener('pointerdown', (e) => { inizio = { x: e.clientX, valore }; });
  contenitore.addEventListener('pointermove', (e) => {
    if (!inizio || Math.abs(e.clientX - inizio.x) < 4) return;
    contenitore.setPointerCapture(e.pointerId);
    inizio.mosso = true;
    imposta(daPosizione(e.clientX));
  });
  contenitore.addEventListener('pointerup', (e) => {
    if (inizio && !inizio.mosso) {
      const v = daPosizione(e.clientX);
      // Toccare di nuovo la prima mezza stella porta il voto a zero.
      imposta(v === 0.5 && inizio.valore === 0.5 ? 0 : v);
    }
    inizio = null;
  });
  contenitore.addEventListener('pointercancel', () => { inizio = null; });
  contenitore.addEventListener('keydown', (e) => {
    const passi = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 };
    if (e.key in passi) imposta((valore ?? 0) + passi[e.key]);
    else if (e.key === 'Home') imposta(0);
    else if (e.key === 'End') imposta(5);
    else return;
    e.preventDefault();
  });
  aggiorna();
}

let timerAvviso;
export function avvisa(testo) {
  const el = document.getElementById('avviso');
  el.textContent = testo;
  el.classList.add('visibile');
  clearTimeout(timerAvviso);
  timerAvviso = setTimeout(() => el.classList.remove('visibile'), 5000);
}

// Finestra di conferma o con un campo di testo. Restituisce null se si annulla.
export function chiedi({ titolo, testo, conferma, pericolo = false, campo = null }) {
  const d = document.createElement('dialog');
  d.innerHTML = html`<form method="dialog">
    <h2>${titolo}</h2>
    ${testo && html`<p>${testo}</p>`}
    ${campo && html`<label class="campo"><span>${campo.etichetta}</span><input name="valore" required maxlength="60" autocomplete="off" value="${campo.valore ?? ''}"></label>`}
    <div class="azioni"><button type="button" class="secondario">Annulla</button><button value="ok" class="${pericolo ? 'pericolo' : 'primario'}">${conferma}</button></div>
  </form>`;
  document.body.append(d);
  return new Promise((risolvi) => {
    d.querySelector('.secondario').addEventListener('click', () => d.close());
    d.addEventListener('close', () => {
      const valore = campo ? d.querySelector('input').value.trim() : true;
      const ok = d.returnValue === 'ok' && valore;
      d.remove();
      risolvi(ok ? valore : null);
    });
    d.showModal();
  });
}
