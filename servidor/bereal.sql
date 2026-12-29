-- Aviso diario del BeReal. Se puede correr más de una vez.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- claves internas: ni la página ni nadie con la contraseña las puede leer
create table if not exists public.privado (clave text primary key, valor text not null);
alter table public.privado enable row level security;
revoke all on public.privado from anon, authenticated;
grant select, insert, update on public.privado to service_role;
grant select, delete on public.items to service_role;
grant select on public.miembros to service_role;
insert into public.privado values ('cron', gen_random_uuid()::text || gen_random_uuid()::text)
  on conflict (clave) do nothing;

-- cada día elige un minuto distinto dentro de la hora configurada (hora de Argentina)
create or replace function public.bereal_del_dia() returns void
language plpgsql security definer set search_path = '' as $$
declare
  ahora timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
  dia text := to_char(ahora, 'YYYY-MM-DD');
  secreto text := (select valor from public.privado where clave = 'cron');
  hora int := coalesce((select (data->>'hora')::int from public.items where id = 'bereal-hora'), 15);
  momento timestamp;
begin
  momento := ahora::date + make_interval(hours => hora, mins => ('x' || substr(md5(dia || secreto), 1, 6))::bit(24)::int % 60);
  if ahora < momento or ahora > momento + interval '90 minutes' then return; end if;
  insert into public.items (id, kind, data, author) values ('aviso-' || dia, 'aviso', '{}', 'Álbum') on conflict (id) do nothing;
  if not found then return; end if;
  perform net.http_post(
    url := 'https://gulaagxuttempjupbfli.supabase.co/functions/v1/smart-processor',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave', secreto),
    body := '{"accion":"momento"}'::jsonb,
    timeout_milliseconds := 20000);
end $$;
revoke execute on function public.bereal_del_dia() from public, anon, authenticated;

select cron.schedule('bereal-del-dia', '*/2 * * * *', 'select public.bereal_del_dia()');
select 'Listo: el aviso diario quedó programado' as resultado;
