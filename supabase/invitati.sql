-- Note di sapore: solo gli invitati possono creare un account.
-- Da incollare una volta sola nell'SQL Editor di Supabase, dopo schema.sql.

begin;

-- L'elenco si compila a mano dal Table Editor: una riga per ogni email.
create table public.invitati (
  email text primary key check (char_length(btrim(email)) between 3 and 200),
  nota text, -- per ricordarsi chi è, facoltativa
  aggiunto_il timestamptz not null default now()
);

-- Chi usa l'app non può leggere né cambiare l'elenco. Lo legge solo il servizio che crea gli account.
alter table public.invitati enable row level security;
revoke all on public.invitati from anon, authenticated;
grant select on public.invitati to supabase_auth_admin;
create policy "Lo legge chi crea gli account" on public.invitati
for select to supabase_auth_admin using (true);

-- Controllo prima di ogni nuovo account.
-- Si attiva in Authentication > Hooks > Before User Created.
create function public.solo_invitati(event jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  if exists (
    select 1 from public.invitati i
    where lower(btrim(i.email)) = lower(btrim(event -> 'user' ->> 'email'))
  ) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'email_non_invitata'));
end $$;
revoke execute on function public.solo_invitati(jsonb) from public, anon, authenticated;
grant execute on function public.solo_invitati(jsonb) to supabase_auth_admin;

-- Password dimenticata, senza email. Dall'SQL Editor:
--   select password_provvisoria('amico@esempio.it');
-- Restituisce una password nuova da mandare all'amico, che poi la cambia dal profilo.
create function public.password_provvisoria(indirizzo text) returns text
language plpgsql set search_path = '' as $$
declare
  nuova text := encode(extensions.gen_random_bytes(6), 'hex');
  persona uuid;
begin
  update auth.users
  set encrypted_password = extensions.crypt(nuova, extensions.gen_salt('bf', 10)), updated_at = now()
  where email = lower(btrim(indirizzo))
  returning id into persona;
  if persona is null then
    raise exception 'Nessun account con questa email.';
  end if;
  -- Esce da tutti i dispositivi collegati con la password vecchia.
  delete from auth.sessions where user_id = persona;
  return nuova;
end $$;
revoke execute on function public.password_provvisoria(text) from public, anon, authenticated;

commit;
