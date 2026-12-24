-- Note di sapore: tabelle, regole di privacy e spazio per le foto.
-- Da incollare una volta sola nell'SQL Editor di Supabase.

begin;

create table public.raccolte (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 60),
  creata_il timestamptz not null default now(),
  preferiti boolean not null default false,
  foto text, -- immagine scelta, vuota se si usa quella di un ristorante
  ritaglio jsonb check (jsonb_typeof(ritaglio) = 'object')
);

create table public.ristoranti (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  stato text not null default 'provato' check (stato in ('provato', 'da_provare')),
  voto_location numeric(2,1) check (voto_location between 0 and 5 and voto_location * 2 = trunc(voto_location * 2)),
  voto_servizio numeric(2,1) check (voto_servizio between 0 and 5 and voto_servizio * 2 = trunc(voto_servizio * 2)),
  voto_menu numeric(2,1) check (voto_menu between 0 and 5 and voto_menu * 2 = trunc(voto_menu * 2)),
  voto_conto numeric(2,1) check (voto_conto between 0 and 5 and voto_conto * 2 = trunc(voto_conto * 2)),
  data_visita date,
  note text not null default '' check (char_length(note) <= 5000),
  posizione text not null default '' check (char_length(posizione) <= 500),
  raccolte uuid[] not null default '{}',
  foto text[] not null default '{}' check (cardinality(foto) <= 10),
  ritaglio jsonb check (jsonb_typeof(ritaglio) = 'object'), -- inquadratura della copertina, vuota se centrata
  aggiunto_il timestamptz not null default now()
);

create index on public.raccolte (user_id);
-- Ogni persona ha una sola raccolta Preferiti: la crea l'app al primo accesso.
create unique index raccolte_preferiti on public.raccolte (user_id) where preferiti;
create index on public.ristoranti (user_id);

-- Quando si elimina una raccolta, i ristoranti restano: si toglie solo il collegamento.
create function public.scollega_raccolta() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.ristoranti
  set raccolte = array_remove(raccolte, old.id)
  where user_id = old.user_id and old.id = any (raccolte);
  return old;
end $$;

create trigger scollega_raccolta after delete on public.raccolte
for each row execute function public.scollega_raccolta();

-- Privacy: ogni persona legge e modifica soltanto le proprie righe.
alter table public.raccolte enable row level security;
alter table public.ristoranti enable row level security;

create policy "Solo le proprie raccolte" on public.raccolte
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Solo i propri ristoranti" on public.ristoranti
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

revoke all on public.raccolte, public.ristoranti from anon, authenticated;
grant select, insert, update, delete on public.raccolte, public.ristoranti to authenticated;

-- Permette a chi ha fatto l'accesso di eliminare il proprio account, e solo quello.
create function public.elimina_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke execute on function public.elimina_account() from public, anon;
grant execute on function public.elimina_account() to authenticated;

-- Foto: spazio privato, una cartella per persona.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', false, 5242880, array['image/jpeg']);

create policy "Vede solo le proprie foto" on storage.objects
for select to authenticated
using (bucket_id = 'foto' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Carica solo nella propria cartella" on storage.objects
for insert to authenticated
with check (bucket_id = 'foto' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Elimina solo le proprie foto" on storage.objects
for delete to authenticated
using (bucket_id = 'foto' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
