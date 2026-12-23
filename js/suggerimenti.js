// Mentre si scrive il nome, propone i ristoranti già salvati nel diario. Non usa servizi esterni.
import { html } from './ui.js';

// cerca(testo) restituisce un elenco di { nome, sotto, ... }; quandoScelto riceve la voce toccata.
export function suggerisci(campo, elenco, cerca, quandoScelto) {
  let voci = [], attiva = -1;

  const chiudi = () => {
    elenco.hidden = true;
    attiva = -1;
    campo.setAttribute('aria-expanded', 'false');
    campo.removeAttribute('aria-activedescendant');
  };
  const scegli = (i) => { const v = voci[i]; chiudi(); quandoScelto(v); };
  const evidenzia = (i) => {
    attiva = i;
    elenco.querySelectorAll('[role=option]').forEach((o, n) => o.setAttribute('aria-selected', n === i));
    campo.setAttribute('aria-activedescendant', `proposta-${i}`);
  };

  campo.addEventListener('input', () => {
    chiudi();
    const testo = campo.value.trim();
    voci = testo.length < 2 ? [] : cerca(testo).slice(0, 5);
    if (!voci.length) return;
    elenco.innerHTML = html`${voci.map((v, i) => html`<div role="option" id="proposta-${i}" aria-selected="false"><b>${v.nome}</b><small>${v.sotto}</small></div>`)}`;
    elenco.hidden = false;
    campo.setAttribute('aria-expanded', 'true');
  });
  campo.addEventListener('keydown', (e) => {
    if (elenco.hidden) return;
    if (e.key === 'ArrowDown') evidenzia((attiva + 1) % voci.length);
    else if (e.key === 'ArrowUp') evidenzia(attiva > 0 ? attiva - 1 : voci.length - 1);
    else if (e.key === 'Enter' && attiva >= 0) scegli(attiva);
    else if (e.key === 'Escape') chiudi();
    else return;
    e.preventDefault();
  });
  // Toccare una proposta non deve prima far perdere il cursore al campo.
  elenco.addEventListener('pointerdown', (e) => e.preventDefault());
  elenco.addEventListener('click', (e) => {
    const o = e.target.closest('[role=option]');
    if (o) scegli([...elenco.children].indexOf(o));
  });
  campo.addEventListener('blur', chiudi);
}
