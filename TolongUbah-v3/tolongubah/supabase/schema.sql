-- Jalankan di Supabase: SQL Editor. Cukup sekali.
create table public.admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create function public.is_admin() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table public.activity (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  action text not null check (action in ('visit','open','run','download','login','feedback')),
  tool text check (length(tool) <= 40),
  status text check (length(status) <= 20)
);
create table public.feedback (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  kind text not null check (kind in ('saran','kritik','kendala')),
  message text not null check (length(message) between 5 and 2000),
  contact text check (length(contact) <= 120)
);
alter table public.activity enable row level security;
alter table public.feedback enable row level security;

revoke all on public.activity, public.feedback from anon, authenticated;
grant insert (action, tool, status) on public.activity to anon, authenticated;
grant insert (kind, message, contact) on public.feedback to anon, authenticated;
grant select on public.activity, public.feedback to authenticated;

create policy activity_insert on public.activity for insert to anon, authenticated with check (true);
create policy feedback_insert on public.feedback for insert to anon, authenticated with check (true);
create policy activity_admin on public.activity for select to authenticated using (public.is_admin());
create policy feedback_admin on public.feedback for select to authenticated using (public.is_admin());

-- Penahan spam sederhana: maksimal 20 saran per 10 menit untuk seluruh situs
create function public.limit_feedback() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  if (select count(*) from public.feedback where at > now() - interval '10 minutes') >= 20 then
    raise exception 'Terlalu banyak kiriman, coba lagi nanti';
  end if;
  return new;
end $$;
create trigger feedback_limit before insert on public.feedback for each row execute function public.limit_feedback();
