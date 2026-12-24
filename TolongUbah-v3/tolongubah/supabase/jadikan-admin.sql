-- Jalankan SETELAH akun admin mendaftar dan emailnya terverifikasi
insert into public.admins (user_id)
select id from auth.users
where email = 'nyongkihary2003@gmail.com' and email_confirmed_at is not null
on conflict do nothing;
