-- VoicePoint Media | Migration 0007 | role manager, user lifecycle, article tag policies, audit triggers

-- True when the caller already holds EVERY permission the role contains.
create or replace function can_assign_role(p_role uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from role_permissions rp where rp.role_id = p_role and not has_permission(rp.permission_key));
$$;

-- Replaces the 0001 version: the old "roles.manage bypass" let an Administrator grant Owner.
create or replace function block_escalation() returns trigger language plpgsql security definer
set search_path = public as $$
begin
  if not can_assign_role(new.role_id) then
    raise exception 'You cannot assign a role containing permissions you do not hold';
  end if;
  if new.user_id = auth.uid() then raise exception 'You cannot change your own roles'; end if;
  new.assigned_by := auth.uid();
  return new;
end $$;

drop policy "remove roles" on user_roles;
create policy "remove roles" on user_roles for delete
  using (has_permission('users.assign_roles') and can_assign_role(role_id));

create or replace function create_role(p_name text, p_desc text, p_keys text[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid; k text;
begin
  if not has_permission('roles.manage') then raise exception 'Permission denied'; end if;
  if length(trim(p_name)) < 2 then raise exception 'Role name is too short'; end if;
  foreach k in array coalesce(p_keys, '{}') loop
    if not has_permission(k) then raise exception 'You cannot grant a permission you do not hold: %', k; end if;
  end loop;
  insert into roles (name, description) values (trim(p_name), nullif(trim(p_desc), '')) returning id into rid;
  insert into role_permissions select rid, key from permissions where key = any(coalesce(p_keys, '{}'));
  perform write_audit('role.create', 'role', rid::text, null, jsonb_build_object('name', p_name, 'permissions', p_keys));
  return rid;
end $$;

create or replace function set_role_permissions(p_role uuid, p_keys text[]) returns void
language plpgsql security definer set search_path = public as $$
declare old_keys text[]; k text;
begin
  if not has_permission('roles.manage') then raise exception 'Permission denied'; end if;
  if (select is_protected from roles where id = p_role) then raise exception 'The Owner role is protected'; end if;
  select coalesce(array_agg(permission_key), '{}') into old_keys from role_permissions where role_id = p_role;
  -- every permission being added OR removed must be one the caller holds
  foreach k in array (select coalesce(array_agg(x), '{}') from (
      (select unnest(old_keys) as x except select unnest(coalesce(p_keys, '{}')))
      union
      (select unnest(coalesce(p_keys, '{}')) as x except select unnest(old_keys))) d) loop
    if not has_permission(k) then raise exception 'You cannot change a permission you do not hold: %', k; end if;
  end loop;
  delete from role_permissions where role_id = p_role;
  insert into role_permissions select p_role, key from permissions where key = any(coalesce(p_keys, '{}'));
  perform write_audit('role.permissions', 'role', p_role::text, to_jsonb(old_keys), to_jsonb(p_keys));
end $$;

create or replace function duplicate_role(p_role uuid, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare keys text[];
begin
  select coalesce(array_agg(permission_key), '{}') into keys from role_permissions where role_id = p_role;
  return create_role(p_name, 'Copy of ' || (select name from roles where id = p_role), keys);
end $$;

create or replace function set_role_active(p_role uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not has_permission('roles.manage') or not can_assign_role(p_role) then raise exception 'Permission denied'; end if;
  update roles set is_active = p_active where id = p_role;  -- Owner protected by trigger
end $$;

create or replace function set_user_status(p_id uuid, p_status account_status) returns void
language plpgsql security definer set search_path = public as $$
declare owner_role uuid; others int;
begin
  if p_id = auth.uid() then raise exception 'You cannot change your own account status'; end if;
  if exists (select 1 from user_roles ur where ur.user_id = p_id and not can_assign_role(ur.role_id)) then
    raise exception 'You cannot change a user who has higher privileges than you'; end if;
  if p_status in ('suspended', 'deactivated') then
    if not has_permission('users.suspend') then raise exception 'Permission denied'; end if;
    select id into owner_role from roles where is_protected limit 1;
    if exists (select 1 from user_roles where user_id = p_id and role_id = owner_role) then
      select count(*) into others from user_roles ur join profiles p on p.id = ur.user_id
        where ur.role_id = owner_role and p.status = 'active' and p.id <> p_id;
      if others = 0 then raise exception 'Cannot suspend the last active Owner'; end if;
    end if;
  elsif p_status = 'active' then
    if not has_permission('users.restore') then raise exception 'Permission denied'; end if;
  else raise exception 'Invalid status'; end if;
  update profiles set status = p_status, updated_at = now() where id = p_id;
  perform write_audit('user.' || p_status, 'user', p_id::text, null, jsonb_build_object('status', p_status));
end $$;

-- Called by an invited person after they set their password.
create or replace function activate_my_profile() returns void
language sql security definer set search_path = public as $$
  update profiles set status = 'active', updated_at = now() where id = auth.uid() and status = 'invited';
$$;

create or replace function audit_row() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform write_audit(tg_table_name || '.' || lower(tg_op), tg_table_name,
    (case when tg_op = 'DELETE' then old.id else new.id end)::text,
    case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
create trigger trg_audit_roles after insert or update or delete on roles for each row execute function audit_row();
create trigger trg_audit_user_roles after insert or update or delete on user_roles for each row execute function audit_row();

-- article_tags had RLS enabled in 0001 but no policies (so nothing could read or write it)
create policy "public reads tags of published" on article_tags for select
  using (exists (select 1 from articles a where a.id = article_id and a.status = 'published' and a.published_at <= now()));
create policy "staff read article tags" on article_tags for select using (exists (select 1 from articles a where a.id = article_id and has_permission('articles.view', a.primary_category_id)));
create policy "staff write article tags" on article_tags for all
  using (exists (select 1 from articles a where a.id = article_id and (
    (a.created_by = auth.uid() and a.status in ('draft','revision_requested')) or has_permission('articles.edit_all', a.primary_category_id))))
  with check (exists (select 1 from articles a where a.id = article_id and (
    (a.created_by = auth.uid() and a.status in ('draft','revision_requested')) or has_permission('articles.edit_all', a.primary_category_id))));
