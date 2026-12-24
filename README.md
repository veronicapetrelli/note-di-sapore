# Note di sapore

Il tuo diario dei ristoranti: voti a stelle, note, foto, raccolte e una lista di posti da provare. Ogni persona ha il proprio account e vede soltanto quello che ha salvato.

È una web app pensata per il telefono. Non richiede installazioni o compilazioni: GitHub Pages pubblica i file così come sono, mentre account, dati e foto stanno su Supabase.

## Metterla in funzione

1. Crea un progetto su [Supabase](https://supabase.com/dashboard), con il piano gratuito e una regione europea.
2. Apri **SQL Editor**, incolla tutto il contenuto di [`supabase/schema.sql`](supabase/schema.sql) e premi **Run**, una volta sola.
3. In **Authentication > URL Configuration** scrivi `https://veronicapetrelli.github.io/note-di-sapore/` sia in **Site URL** sia tra i **Redirect URLs**.
4. Copia l'indirizzo del progetto e la chiave che inizia con `sb_publishable_` in [`js/config.js`](js/config.js). Le trovi premendo **Connect** nel progetto.
5. Su GitHub apri **Settings > Pages** e scegli **Deploy from a branch**, `main`, `/ (root)`.
6. Sempre nell'SQL Editor, esegui [`supabase/invitati.sql`](supabase/invitati.sql). Poi, in quest'ordine:
   1. in **Authentication > Hooks** aggiungi **Before User Created**, di tipo Postgres, con la funzione `public.solo_invitati`;
   2. in **Authentication > Sign In / Providers > Email** spegni **Confirm email**. Prima dell'hook no: chiunque potrebbe registrarsi.

La chiave `sb_publishable_` è fatta per stare nel codice pubblico. La chiave `sb_secret_` e la password del database, invece, non vanno mai messe qui.

## Da sapere

- **Pausa:** con il piano gratuito il progetto Supabase va in pausa dopo circa una settimana senza utilizzo. I dati restano e si riattiva dal pannello di Supabase.
- **Copia dei dati:** il piano gratuito non fa backup. Dal profilo si scaricano voti e note in un file CSV, senza le foto.
- **Inviti:** possono creare un account solo le email scritte nella tabella `invitati`, da **Table Editor**. Togliere una riga non elimina un account già creato.
- **Password dimenticata:** l'app non manda email. Dall'SQL Editor, `select password_provvisoria('amico@esempio.it');` restituisce una password nuova da dare alla persona, che poi la cambia dal profilo.
- **Visite:** nel database ogni visita è una riga. L'app riunisce in una sola scheda quelle con lo stesso nome e la stessa posizione.
- **Preferiti:** ogni account ha una raccolta Preferiti già pronta, che contiene al massimo 5 ristoranti.
- **Condivisione:** l'immagine di un ristorante si crea sul dispositivo e contiene foto di copertina, nome, posizione, data e voti. Note e raccolte restano fuori.
- **Privacy:** gli utenti non vedono i dati degli altri. Chi gestisce il progetto Supabase può invece accedere al database.

## File

- `index.html`, `css/`, `js/`: l'app
- `supabase/schema.sql`: tabelle, regole di privacy e spazio per le foto
- `supabase/invitati.sql`: elenco degli invitati e password provvisorie
- `vendor/supabase.js`: libreria [supabase-js](https://github.com/supabase/supabase-js) 2.121.0, licenza MIT
- `fonts/`: [Inter](https://github.com/rsms/inter) e [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), licenza SIL OFL 1.1
