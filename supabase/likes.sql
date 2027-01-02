-- Likes en los comentarios.
-- Pega esto en Supabase > SQL Editor > New query, y dale Run. Solo se corre una vez,
-- DESPUÉS de comentarios.sql.

-- 1. Cada comentario guarda cuántos likes tiene.
alter table public.comentarios
  add column if not exists likes integer not null default 0 check (likes >= 0);

-- 2. Cualquiera puede ver el id y los likes (el id hace falta para saber a cuál darle like).
grant select (id, likes) on public.comentarios to anon;

-- 3. Dar like: la única forma de cambiar los likes es sumar 1 con esta función.
--    Nadie de afuera puede editar la tabla ni poner un número inventado.
create or replace function public.dar_like(comentario bigint)
returns integer
language sql
security definer
set search_path = ''
as $$
  update public.comentarios
     set likes = likes + 1
   where id = comentario and visible = true
  returning likes;
$$;

revoke all on function public.dar_like(bigint) from public;
grant execute on function public.dar_like(bigint) to anon;

-- Para poner en cero los likes de un comentario: en Table Editor > comentarios, edita "likes".
