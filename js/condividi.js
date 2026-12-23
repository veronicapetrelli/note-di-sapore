// Disegna sul telefono l'immagine verticale (9:16) da condividere. Niente viene pubblicato online.
import { VOTI, media } from './dati.js';
import { FORMA_STELLA, numero } from './ui.js';

const LARGHEZZA = 1080, ALTEZZA = 1920, MARGINE = 80;
const PETROLIO = '#0E4459', GIALLO = '#F2C14E', CHIARO = '#C9DCE4';
const TITOLI = 'Bricolage, sans-serif', TESTI = 'Inter, sans-serif';
const stella = new Path2D(FORMA_STELLA);

// Divide il testo in righe. Se non ci sta, chiude l'ultima con i puntini.
function dividi(c, testo, larghezza, massimo) {
  const righe = [];
  let riga = '';
  for (let parola of testo.trim().split(/\s+/)) {
    const prova = riga ? `${riga} ${parola}` : parola;
    if (c.measureText(prova).width <= larghezza) { riga = prova; continue; }
    if (riga) righe.push(riga);
    while (c.measureText(parola).width > larghezza) {
      const lettere = [...parola];
      let n = lettere.length;
      while (n > 1 && c.measureText(lettere.slice(0, n).join('')).width > larghezza) n--;
      righe.push(lettere.slice(0, n).join(''));
      parola = lettere.slice(n).join('');
    }
    riga = parola;
  }
  if (riga) righe.push(riga);
  if (righe.length <= massimo) return { righe, intero: true };
  const ultima = [...righe[massimo - 1]];
  while (ultima.length && c.measureText(`${ultima.join('')}…`).width > larghezza) ultima.pop();
  return { righe: [...righe.slice(0, massimo - 1), `${ultima.join('').trimEnd()}…`], intero: false };
}

function disegnaStelle(c, x, y, lato, voto) {
  const cinque = (colore) => {
    c.fillStyle = colore;
    for (let i = 0; i < 5; i++) { c.save(); c.translate(x + i * lato, y); c.scale(lato / 24, lato / 24); c.fill(stella); c.restore(); }
  };
  cinque('rgb(255 255 255 / .2)');
  c.save();
  c.beginPath();
  c.rect(x, y, lato * voto, lato);
  c.clip();
  cinque(GIALLO);
  c.restore();
}

function riempi(c, immagine, larghezza, altezza) {
  const scala = Math.max(larghezza / immagine.width, altezza / immagine.height);
  const w = immagine.width * scala, h = immagine.height * scala;
  c.save();
  c.beginPath();
  c.rect(0, 0, larghezza, altezza);
  c.clip();
  c.drawImage(immagine, (larghezza - w) / 2, (altezza - h) / 2, w, h);
  c.restore();
}

async function scarica(indirizzo) {
  let risposta;
  // Senza copia locale: quella salvata dalla pagina potrebbe non essere leggibile da qui.
  try { risposta = await fetch(indirizzo, { cache: 'no-store' }); } catch { /* rete assente */ }
  if (!risposta?.ok) throw new Error('Non riesco a preparare l’immagine. Controlla la connessione e riprova.');
  return createImageBitmap(await risposta.blob());
}

// foto: indirizzo della copertina, se c'è. posizione e visita: testi già pronti, anche vuoti.
export async function creaImmagine(r, { foto, posizione, visita }) {
  const [copertina, logo] = await Promise.all([
    foto ? scarica(foto) : null,
    scarica('icone/logo-chiaro.png'),
    document.fonts.load(`700 90px ${TITOLI}`), document.fonts.load(`600 40px ${TESTI}`), document.fonts.load(`400 36px ${TESTI}`),
  ]);
  const tela = document.createElement('canvas');
  tela.width = LARGHEZZA;
  tela.height = ALTEZZA;
  const c = tela.getContext('2d');
  const utile = LARGHEZZA - MARGINE * 2;
  const voti = VOTI.filter(([campo]) => r[campo] !== null);
  const totale = media(r);

  // Il nome rimpicciolisce finché sta in due righe; solo se è lunghissimo ne usa tre.
  let corpo = 104, nome;
  do { corpo -= 8; c.font = `700 ${corpo}px ${TITOLI}`; nome = dividi(c, r.nome, utile, 2); } while (!nome.intero && corpo > 64);
  if (!nome.intero) nome = dividi(c, r.nome, utile, 3);
  c.font = `400 36px ${TESTI}`;
  const sotto = [...(posizione ? dividi(c, posizione, utile, 2).righe : []), ...(visita ? [visita] : [])];

  // Il riquadro blu è alto quanto serve, la foto prende tutto il resto.
  const altoNome = nome.righe.length * corpo * 1.08, altoSotto = sotto.length ? 20 + sotto.length * 52 : 0;
  const altoVoti = voti.length ? 44 + voti.length * 84 : 0;
  const cima = ALTEZZA - (100 + altoNome + altoSotto + altoVoti + 50 + 96 + 90);

  c.fillStyle = PETROLIO;
  c.fillRect(0, 0, LARGHEZZA, ALTEZZA);
  if (copertina) riempi(c, copertina, LARGHEZZA, cima + 70);
  else {
    c.fillStyle = '#1B5B74';
    c.fillRect(0, 0, LARGHEZZA, cima + 70);
    const w = 520, h = w * logo.height / logo.width;
    c.drawImage(logo, (LARGHEZZA - w) / 2, (cima - h) / 2, w, h);
  }
  c.fillStyle = PETROLIO;
  c.beginPath();
  c.roundRect(0, cima, LARGHEZZA, ALTEZZA - cima + 70, 70);
  c.fill();

  c.textBaseline = 'middle';
  if (totale !== null) {
    const lato = 200, x = LARGHEZZA - MARGINE - lato, y = cima - 140;
    c.fillStyle = GIALLO;
    c.beginPath();
    c.roundRect(x, y, lato, lato, 56);
    c.fill();
    c.fillStyle = PETROLIO;
    c.textAlign = 'center';
    c.font = `700 100px ${TITOLI}`;
    c.fillText(numero(totale), x + lato / 2, y + 86);
    c.font = `600 34px ${TESTI}`;
    c.fillText('su 5', x + lato / 2, y + 156);
  }

  let y = cima + 100;
  c.textAlign = 'left';
  c.fillStyle = '#fff';
  c.font = `700 ${corpo}px ${TITOLI}`;
  for (const riga of nome.righe) { c.fillText(riga, MARGINE, y + corpo * 0.54); y += corpo * 1.08; }
  y += sotto.length ? 20 : 0;
  c.fillStyle = CHIARO;
  c.font = `400 36px ${TESTI}`;
  for (const riga of sotto) { c.fillText(riga, MARGINE, y + 26); y += 52; }
  y += voti.length ? 44 : 0;
  for (const [campo, etichetta] of voti) {
    c.fillStyle = 'rgb(255 255 255 / .16)';
    c.fillRect(MARGINE, y, utile, 2);
    c.fillStyle = '#fff';
    c.textAlign = 'left';
    c.font = `600 40px ${TESTI}`;
    c.fillText(etichetta, MARGINE, y + 43);
    disegnaStelle(c, LARGHEZZA - MARGINE - 100 - 5 * 60, y + 12, 60, r[campo]);
    c.textAlign = 'right';
    c.fillStyle = '#fff';
    c.font = `700 46px ${TITOLI}`;
    c.fillText(numero(r[campo]), LARGHEZZA - MARGINE, y + 43);
    y += 84;
  }

  const altoLogo = 96, largoLogo = altoLogo * logo.width / logo.height;
  c.textAlign = 'left';
  c.font = `700 44px ${TITOLI}`;
  const inizio = (LARGHEZZA - largoLogo - 24 - c.measureText('Note di sapore').width) / 2;
  c.drawImage(logo, inizio, y + 50, largoLogo, altoLogo);
  c.fillStyle = '#fff';
  c.fillText('Note di sapore', inizio + largoLogo + 24, y + 50 + altoLogo / 2);

  copertina?.close();
  logo.close();
  const blob = await new Promise((fatto) => tela.toBlob(fatto, 'image/jpeg', 0.92));
  if (!blob) throw new Error('Non riesco a preparare l’immagine. Riprova.');
  const titolo = r.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
  return new File([blob], `${titolo || 'ristorante'}-note-di-sapore.jpg`, { type: 'image/jpeg' });
}
