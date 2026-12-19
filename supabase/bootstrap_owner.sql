-- Run ONCE, after you have created your own user in Supabase (Authentication > Users > Add user).
-- Change the two values below, then run the whole script.
do $$
declare
  owner_email text := 'you@example.com';   -- <<< your email, exactly as you created the user
  owner_name  text := 'Your Full Name';    -- <<< your name
  uid uuid;
begin
  select id into uid from auth.users where email = owner_email;
  if uid is null then raise exception 'No user with email %. Create the user first.', owner_email; end if;
  insert into profiles (id, full_name, email, status) values (uid, owner_name, owner_email, 'active')
    on conflict (id) do update set status = 'active';
  insert into user_roles (user_id, role_id) select uid, id from roles where name = 'Owner' on conflict do nothing;
end $$;
