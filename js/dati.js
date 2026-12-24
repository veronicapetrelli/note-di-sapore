// Tutto ciò che parla con Supabase: account, ristoranti, raccolte e foto.
import { SUPABASE_URL, SUPABASE_CHIAVE } from './config.js';

export const configurata = Boolean(SUPABASE_URL && SUPABASE_CHIAVE);

// Gli errori di un link scaduto arrivano nell'indirizzo: si leggono prima che Supabase lo ripulisca.
const parametri = new URLSearchParams(location.hash.slice(1));
export const erroreLink = parametri.get('error_code') || parametri.get('error');
export const linkRecupero = parametri.get('type') === 'recovery' && parametri.has('access_token');

const sb = configurata ? window.supabase.createClient(SUPABASE_URL, SUPABASE_CHIAVE) : null;
const paginaApp = location.origin + location.pathname;

export const archivio = { utente: null, ristoranti: [], raccolte: [] };

const MESSAGGI = {
  invalid_credentials: 'Email o password non corretti.',
  email_not_confirmed: 'Devi prima confermare l’email: apri il link che ti abbiamo mandato.',
  user_already_exists: 'Esiste già un account con questa email.',
  email_exists: 'Esiste già un account con questa email.',
  weak_password: 'Scegli una password più sicura, di almeno 8 caratteri.',
  same_password: 'La nuova password deve essere diversa da quella attuale.',
  over_email_send_rate_limit: 'Sono state mandate troppe email. Riprova tra un’ora.',
  over_request_rate_limit: 'Troppi tentativi. Riprova tra qualche minuto.',
  email_address_not_authorized: 'Per ora le email arrivano solo a chi gestisce l’app.',
  email_address_invalid: 'Questo indirizzo email non sembra valido.',
  validation_failed: 'Controlla l’indirizzo email.',
  signup_disabled: 'La creazione di nuovi account è disattivata.',
};
// Risposta di solo_invitati, in supabase/invitati.sql.
const NON_INVITATA = 'Questa email non è tra gli invitati. Controlla di averla scritta bene o chiedi a chi ti ha invitato.';

function traduci(errore) {
  if (errore.message?.includes('email_non_invitata')) return new Error(NON_INVITATA);
  if (MESSAGGI[errore.code]) return new Error(MESSAGGI[errore.code]);
  const rete = errore.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(errore.message ?? '');
  if (rete) return new Error('Non riesco a collegarmi. Controlla la connessione. Se non usi l’app da più di una settimana, il database potrebbe essere in pausa: si riattiva da Supabase.');
  console.error(errore);
  return new Error('Qualcosa non ha funzionato. Riprova tra poco.');
}

async function esegui(richiesta) {
  const { data, error } = await richiesta;
  if (error) throw traduci(error);
  return data;
}

// ---- Account

export async function avvia(quandoCambia) {
  sb.auth.onAuthStateChange((evento, sessione) => {
    const prima = archivio.utente?.id;
    archivio.utente = sessione?.user ?? null;
    if (prima && !archivio.utente) { svuota(); quandoCambia(); }
  });
  const { session } = await esegui(sb.auth.getSession());
  archivio.utente = session?.user ?? null;
}

export async function accedi(email, password) {
  const { user } = await esegui(sb.auth.signInWithPassword({ email, password }));
  archivio.utente = user;
}

// Restituisce true se si può entrare subito, false se serve prima confermare l'email.
export async function registrati(nome, email, password) {
  const { session, user } = await esegui(sb.auth.signUp({ email, password, options: { data: { nome }, emailRedirectTo: paginaApp } }));
  if (session) archivio.utente = user;
  return Boolean(session);
}

export const nuovaPassword = (password) => esegui(sb.auth.updateUser({ password }));

export async function cambiaPassword(attuale, nuova) {
  const { error } = await sb.auth.signInWithPassword({ email: archivio.utente.email, password: attuale });
  if (error?.code === 'invalid_credentials') throw new Error('La password attuale non è corretta.');
  if (error) throw traduci(error);
  await nuovaPassword(nuova);
}

function svuota() {
  archivio.ristoranti = [];
  archivio.raccolte = [];
  indirizzi.clear();
  localStorage.removeItem(CHIAVE_INDIRIZZI);
}

export async function esci() {
  await sb.auth.signOut({ scope: 'local' });
  archivio.utente = null;
  svuota();
}

export async function eliminaAccount() {
  const cartella = archivio.utente.id;
  for (;;) {
    const file = await esegui(sb.storage.from('foto').list(cartella, { limit: 100 }));
    if (!file.length) break;
    const tolti = await esegui(sb.storage.from('foto').remove(file.map((f) => `${cartella}/${f.name}`)));
    if (!tolti.length) throw new Error('Non riesco a eliminare le foto. Riprova tra poco.');
  }
  await esegui(sb.rpc('elimina_account'));
  await esci();
}

// ---- Lettura

async function leggiTutto(tabella, ordine) {
  const righe = [];
  for (;;) {
    const pagina = await esegui(sb.from(tabella).select('*').order(ordine, { ascending: false }).order('id').range(righe.length, righe.length + 999));
    righe.push(...pagina);
    if (pagina.length < 1000) return righe;
  }
}

// Preferiti è sempre la prima, le altre sono in ordine alfabetico.
const inOrdine = (raccolte) => raccolte.sort((a, b) => b.preferiti - a.preferiti || a.nome.localeCompare(b.nome, 'it'));

// Ogni account trova già pronta la raccolta Preferiti.
async function conPreferiti(raccolte) {
  if (raccolte.some((r) => r.preferiti)) return raccolte;
  const { data } = await sb.from('raccolte').insert({ nome: 'Preferiti', preferiti: true }).select().single();
  // Se nel frattempo l'ha creata un altro dispositivo, basta rileggere.
  return data ? [...raccolte, data] : leggiTutto('raccolte', 'creata_il');
}

export async function carica() {
  const [ristoranti, raccolte] = await Promise.all([leggiTutto('ristoranti', 'aggiunto_il'), leggiTutto('raccolte', 'creata_il')]);
  archivio.ristoranti = ristoranti;
  archivio.raccolte = inOrdine(await conPreferiti(raccolte));
}

export const VOTI = [['voto_location', 'Location'], ['voto_servizio', 'Servizio'], ['voto_menu', 'Menu'], ['voto_conto', 'Conto']];

// Media dei voti dati. Resta null finché non c'è nessun voto.
export function media(r) {
  const voti = VOTI.map(([c]) => r[c]).filter((v) => v !== null && v !== undefined);
  return voti.length ? voti.reduce((a, b) => a + b, 0) / voti.length : null;
}

// ---- Raccolte

export async function creaRaccolta(nome) {
  const nuova = await esegui(sb.from('raccolte').insert({ nome }).select().single());
  archivio.raccolte = inOrdine([...archivio.raccolte, nuova]);
  return nuova;
}

export async function rinominaRaccolta(id, nome) {
  await esegui(sb.from('raccolte').update({ nome }).eq('id', id).select().single());
  await carica();
}

// foto: una nuova ({ grande, piccola }), quella attuale (testo) o null per tornare all'immagine automatica.
export async function cambiaImmagine(raccolta, foto, ritaglio = null) {
  const caricate = [];
  try {
    const percorso = foto && typeof foto !== 'string' ? await caricaFoto(foto, caricate) : foto;
    const nuova = await esegui(sb.from('raccolte').update({ foto: percorso, ritaglio }).eq('id', raccolta.id).select().single());
    archivio.raccolte = archivio.raccolte.map((r) => r.id === nuova.id ? nuova : r);
    if (raccolta.foto && raccolta.foto !== percorso) await togliFoto([raccolta.foto]);
  } catch (errore) {
    await togliFoto(caricate);
    throw errore;
  }
}

export async function eliminaRaccolta(id) {
  const foto = archivio.raccolte.find((r) => r.id === id)?.foto;
  await esegui(sb.from('raccolte').delete().eq('id', id));
  if (foto) await togliFoto([foto]);
  await carica();
}

// ---- Ristoranti

const piccola = (percorso) => percorso.replace(/\.jpg$/, '_p.jpg');

async function togliFoto(percorsi) {
  if (!percorsi.length) return;
  // Se non riesce, resta solo un file inutilizzato: non deve bloccare chi usa l'app.
  const { error } = await sb.storage.from('foto').remove(percorsi.flatMap((p) => [p, piccola(p)]));
  if (error) console.error(error);
}

// Il percorso si segna in caricate prima di iniziare, così un caricamento a metà si può ripulire.
async function caricaFoto(f, caricate) {
  const percorso = `${archivio.utente.id}/${crypto.randomUUID()}.jpg`;
  caricate.push(percorso);
  const opzioni = { contentType: 'image/jpeg', cacheControl: '31536000' };
  await esegui(sb.storage.from('foto').upload(percorso, f.grande, opzioni));
  await esegui(sb.storage.from('foto').upload(piccola(percorso), f.piccola, opzioni));
  return percorso;
}

// foto: elenco di percorsi già caricati (testo) e foto nuove ({ grande, piccola }).
export async function salvaRistorante(dati, foto, precedente) {
  const caricate = [];
  try {
    const percorsi = [];
    for (const f of foto) {
      if (typeof f === 'string') { percorsi.push(f); continue; }
      percorsi.push(await caricaFoto(f, caricate));
    }
    const riga = { ...dati, foto: percorsi };
    const richiesta = precedente ? sb.from('ristoranti').update(riga).eq('id', precedente.id) : sb.from('ristoranti').insert(riga);
    const salvato = await esegui(richiesta.select().single());
    archivio.ristoranti = [salvato, ...archivio.ristoranti.filter((r) => r.id !== salvato.id)]
      .sort((a, b) => b.aggiunto_il.localeCompare(a.aggiunto_il));
    await togliFoto((precedente?.foto ?? []).filter((p) => !percorsi.includes(p)));
    return salvato;
  } catch (errore) {
    await togliFoto(caricate);
    throw errore;
  }
}

// Nome, posizione e raccolte sono del ristorante: quando cambiano, valgono per tutte le sue visite.
export async function allineaVisite(visite, comuni) {
  if (!visite.length) return;
  const aggiornate = await esegui(sb.from('ristoranti').update(comuni).in('id', visite.map((v) => v.id)).select());
  const nuove = new Map(aggiornate.map((r) => [r.id, r]));
  archivio.ristoranti = archivio.ristoranti.map((r) => nuove.get(r.id) ?? r);
}

export async function eliminaRistorante(r) {
  await esegui(sb.from('ristoranti').delete().eq('id', r.id));
  archivio.ristoranti = archivio.ristoranti.filter((x) => x.id !== r.id);
  await togliFoto(r.foto);
}

// ---- Indirizzi temporanei delle foto private, tenuti da parte per non riscaricarle ogni volta

const CHIAVE_INDIRIZZI = 'note-di-sapore-foto';
const GIORNO = 86400;
const indirizzi = new Map();
try {
  for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(CHIAVE_INDIRIZZI)) ?? {})) indirizzi.set(k, v);
} catch { localStorage.removeItem(CHIAVE_INDIRIZZI); }

export async function indirizziFoto(percorsi) {
  const adesso = Date.now() / 1000;
  const mancanti = [...new Set(percorsi)].filter((p) => !(indirizzi.get(p)?.scade > adesso + GIORNO));
  for (let i = 0; i < mancanti.length; i += 100) {
    const firmati = await esegui(sb.storage.from('foto').createSignedUrls(mancanti.slice(i, i + 100), 7 * GIORNO));
    for (const f of firmati) if (f.signedUrl) indirizzi.set(f.path, { url: f.signedUrl, scade: adesso + 7 * GIORNO });
  }
  if (mancanti.length) {
    for (const [k, v] of indirizzi) if (v.scade < adesso) indirizzi.delete(k);
    localStorage.setItem(CHIAVE_INDIRIZZI, JSON.stringify(Object.fromEntries(indirizzi)));
  }
  return (p) => indirizzi.get(p)?.url;
}

export { piccola };

// ---- Esportazione

export function esportaCsv() {
  const nomi = new Map(archivio.raccolte.map((r) => [r.id, r.nome]));
  const cella = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const voto = (v) => v === null ? '' : String(v).replace('.', ',');
  const righe = archivio.ristoranti.map((r) => [
    r.nome, r.stato === 'provato' ? 'Provato' : 'Da provare', ...VOTI.map(([c]) => voto(r[c])),
    voto(media(r) === null ? null : Math.round(media(r) * 100) / 100), r.data_visita, r.raccolte.map((id) => nomi.get(id)).filter(Boolean).join(', '), r.posizione, r.note,
  ]);
  const intestazione = ['Nome', 'Stato', ...VOTI.map(([, n]) => n), 'Voto complessivo', 'Data della visita', 'Raccolte', 'Posizione', 'Note'];
  return '\uFEFF' + [intestazione, ...righe].map((r) => r.map(cella).join(';')).join('\r\n');
}
