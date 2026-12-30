-- Pega esto en Supabase > SQL Editor > New query, y dale Run. Solo se corre una vez.
create table if not exists public.comentarios (
  id bigint generated always as identity primary key,
  pagina text not null check (char_length(pagina) between 1 and 300),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 60),
  mensaje text not null check (char_length(btrim(mensaje)) between 1 and 2000),
  creado timestamptz not null default now(),
  visible boolean not null default true
);

create index if not exists comentarios_pagina_idx on public.comentarios (pagina, creado);

-- Seguridad: cualquiera puede leer los comentarios visibles y dejar uno nuevo,
-- pero nadie de afuera puede editar ni borrar. Tú moderas desde el Table Editor.
alter table public.comentarios enable row level security;

drop policy if exists "leer comentarios visibles" on public.comentarios;
create policy "leer comentarios visibles" on public.comentarios
  for select to anon using (visible = true);

drop policy if exists "dejar comentarios" on public.comentarios;
create policy "dejar comentarios" on public.comentarios
  for insert to anon with check (visible = true);

revoke all on public.comentarios from anon;
grant select (nombre, mensaje, creado, pagina, visible) on public.comentarios to anon;
grant insert (pagina, nombre, mensaje) on public.comentarios to anon;

-- Para esconder un comentario: en Table Editor > comentarios, pon "visible" en false.
-- Para borrarlo: selecciona la fila y Delete.
