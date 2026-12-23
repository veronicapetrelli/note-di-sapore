// L'inquadratura della copertina. La foto resta intera: si salva solo quale parte mostrare.
// x e y (da 0 a 1) dicono quale punto della foto sta fermo nel riquadro, zoom quanto è ingrandita.
// Così la stessa inquadratura funziona in riquadri di forma diversa. null vuol dire centrata.
import { html } from './ui.js';

const CENTRATA = { x: 0.5, y: 0.5, zoom: 1 };
const ZOOM_MASSIMO = 4;
const limita = (v, minimo, massimo) => Math.min(massimo, Math.max(minimo, v));

export function inquadra(img, ritaglio) {
  const { x, y, zoom } = ritaglio ?? CENTRATA;
  const punto = `${x * 100}% ${y * 100}%`;
  img.style.objectPosition = punto;
  img.style.transformOrigin = punto;
  img.style.transform = zoom > 1 ? `scale(${zoom})` : '';
}

// Dove disegnare la foto in un riquadro, con le stesse regole di inquadra().
export function misure(immagine, larghezza, altezza, ritaglio) {
  const { x, y, zoom } = ritaglio ?? CENTRATA;
  const scala = Math.max(larghezza / immagine.width, altezza / immagine.height) * zoom;
  const w = immagine.width * scala, h = immagine.height * scala;
  return [(larghezza - w) * x, (altezza - h) * y, w, h];
}

// Finestra per spostare e ingrandire. Restituisce l'inquadratura scelta (null se centrata), o undefined se si annulla.
export function scegliRitaglio(indirizzo, iniziale) {
  const d = document.createElement('dialog');
  d.className = 'ritaglio';
  d.innerHTML = html`<h2>Ritaglia la copertina</h2>
    <div class="riquadro" tabindex="0" role="group" aria-label="Foto da inquadrare. Usa le frecce per spostarla."><img src="${indirizzo}" alt="" draggable="false"></div>
    <p class="tenue">Trascina la foto per spostarla. Allarga due dita o usa la barra per ingrandirla.</p>
    <label class="campo"><span>Ingrandimento</span><input type="range" min="1" max="${ZOOM_MASSIMO}" step="0.01"></label>
    <button type="button" class="testuale">Torna a quella iniziale</button>
    <div class="azioni"><button type="button" class="secondario">Annulla</button><button type="button" class="primario">Usa questa</button></div>`;
  document.body.append(d);
  const riquadro = d.querySelector('.riquadro'), img = d.querySelector('img'), barra = d.querySelector('input');
  let r = { ...(iniziale ?? CENTRATA) };

  const mostra = () => { inquadra(img, r); barra.value = r.zoom; };
  // Quanto la foto sporge dal riquadro, con un certo ingrandimento.
  const sporge = (zoom) => {
    const L = riquadro.clientWidth, A = riquadro.clientHeight;
    const [, , w, h] = misure({ width: img.naturalWidth || L, height: img.naturalHeight || A }, L, A, { ...r, zoom });
    return { w, h, x: w - L, y: h - A };
  };
  const sposta = (dx, dy) => {
    const s = sporge(r.zoom);
    if (s.x > 0.5) r.x = limita(r.x - dx / s.x, 0, 1);
    if (s.y > 0.5) r.y = limita(r.y - dy / s.y, 0, 1);
    mostra();
  };
  // Ingrandisce tenendo fermo il punto della foto che sta sotto (px, py).
  const ingrandisci = (zoom, px = riquadro.clientWidth / 2, py = riquadro.clientHeight / 2) => {
    const nuovo = limita(zoom, 1, ZOOM_MASSIMO), prima = sporge(r.zoom), dopo = sporge(nuovo);
    const asse = (p, fermo, a, b, lato) => b[lato] > 0.5 ? limita((((p + fermo * a[lato]) / a[lato === 'x' ? 'w' : 'h']) * b[lato === 'x' ? 'w' : 'h'] - p) / b[lato], 0, 1) : 0.5;
    r = { x: asse(px, r.x, prima, dopo, 'x'), y: asse(py, r.y, prima, dopo, 'y'), zoom: nuovo };
    mostra();
  };

  const dita = new Map();
  riquadro.addEventListener('pointerdown', (e) => { riquadro.setPointerCapture(e.pointerId); dita.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  riquadro.addEventListener('pointermove', (e) => {
    const prima = dita.get(e.pointerId);
    if (!prima) return;
    const adesso = { x: e.clientX, y: e.clientY };
    dita.set(e.pointerId, adesso);
    if (dita.size === 1) return sposta(adesso.x - prima.x, adesso.y - prima.y);
    if (dita.size > 2) return;
    const altro = [...dita].find(([id]) => id !== e.pointerId)[1], bordo = riquadro.getBoundingClientRect();
    const distanza = (a) => Math.max(1, Math.hypot(a.x - altro.x, a.y - altro.y));
    sposta((adesso.x - prima.x) / 2, (adesso.y - prima.y) / 2);
    ingrandisci(r.zoom * distanza(adesso) / distanza(prima), (adesso.x + altro.x) / 2 - bordo.left, (adesso.y + altro.y) / 2 - bordo.top);
  });
  for (const fine of ['pointerup', 'pointercancel']) riquadro.addEventListener(fine, (e) => dita.delete(e.pointerId));
  riquadro.addEventListener('keydown', (e) => {
    const passo = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (passo) { sposta(...passo); e.preventDefault(); }
  });
  barra.addEventListener('input', () => ingrandisci(Number(barra.value)));
  d.querySelector('.testuale').addEventListener('click', () => { r = { ...CENTRATA }; mostra(); });
  mostra();

  return new Promise((risolvi) => {
    d.querySelector('.secondario').addEventListener('click', () => d.close());
    d.querySelector('.primario').addEventListener('click', () => d.close('ok'));
    d.addEventListener('close', () => {
      d.remove();
      if (d.returnValue !== 'ok') return risolvi(undefined);
      const [x, y, zoom] = [r.x, r.y, r.zoom].map((v) => Math.round(v * 10000) / 10000);
      risolvi(x === 0.5 && y === 0.5 && zoom === 1 ? null : { x, y, zoom });
    });
    d.showModal();
  });
}
