-- Zelare 001: identidade, instituições, pacientes, cuidado, auditoria.
-- A aplicação usa o papel zelare_app, sujeito a RLS. O dono das tabelas só é usado por migração e autenticação.
do $$ begin create role zelare_app nologin; exception when duplicate_object then null; end $$;
do $$ begin execute format('grant zelare_app to %I', current_user); exception when others then null; end $$;
create schema app;

create table users (
  id uuid primary key default gen_random_uuid(), email text not null unique check (email = lower(email)), name text not null check (length(name) between 2 and 120),
  password_hash text not null, totp_secret text, totp_enabled boolean not null default false, totp_last_step bigint,
  platform_admin boolean not null default false, disabled_at timestamptz, created_at timestamptz not null default now());
create table sessions (
  token_hash text primary key, user_id uuid not null references users on delete cascade, created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(), expires_at timestamptz not null, mfa_ok boolean not null default false, label text);
create index on sessions(user_id);
create table login_attempts (key text not null, at timestamptz not null default now());
create index on login_attempts(key, at);

create table orgs (
  id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 2 and 120), kind text not null check (kind in ('domicilio','ilpi','home_care')),
  tz text not null default 'America/Sao_Paulo', created_at timestamptz not null default now());
create table units (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs, name text not null, beds int not null default 0 check (beds >= 0), unique (id, org_id));
create table roles (role text primary key, scope text not null check (scope in ('org','patient')));
create table role_permissions (role text references roles, permission text, primary key (role, permission));
create table memberships (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs, user_id uuid not null references users, unit_id uuid, role text not null references roles,
  council text, active boolean not null default true, created_at timestamptz not null default now(),
  foreign key (unit_id, org_id) references units(id, org_id), unique (org_id, user_id, role));
create index on memberships(user_id);

create table patients (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs, unit_id uuid, name text not null check (length(name) between 2 and 120), birth date, room text,
  status text not null default 'ativo' check (status in ('ativo','desligado')), admitted_on date, created_at timestamptz not null default now(),
  foreign key (unit_id, org_id) references units(id, org_id));
create index on patients(org_id);
-- Conteúdo clínico em tabela separada: papéis administrativos veem patients, não patient_clinical.
create table patient_clinical (
  patient_id uuid primary key references patients, dependence text check (dependence in ('I','II','III')), allergies text, conditions text, mobility text, cognition text, nutrition text,
  preferences text, directives text, emergency_contact text, updated_at timestamptz not null default now(), updated_by uuid references users);
create table patient_access (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references patients, user_id uuid not null references users, role text not null references roles,
  membership_id uuid references memberships, relation text, granted text[] not null default '{}', denied text[] not null default '{}',
  purpose text not null default 'cuidado', valid_until timestamptz, revoked_at timestamptz, revoked_by uuid references users, created_by uuid references users, created_at timestamptz not null default now());
create unique index on patient_access(patient_id, user_id) where revoked_at is null;
create index on patient_access(user_id);
create table invites (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs, patient_id uuid references patients, unit_id uuid, role text not null references roles, relation text,
  email text not null, token_hash text not null unique, created_by uuid not null references users, expires_at timestamptz not null, accepted_at timestamptz, accepted_by uuid references users, created_at timestamptz not null default now());

create table care_tasks (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references patients, title text not null check (length(title) between 2 and 120), kind text, times text[] not null check (cardinality(times) > 0),
  weekdays int[], instructions text, nursing_only boolean not null default false, starts_on date not null default current_date, ends_on date, end_reason text, created_by uuid not null references users, created_at timestamptz not null default now(), unique (id, patient_id));
create table prescriptions (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references patients, name text not null check (length(name) between 2 and 120), dose text not null, route text not null, times text[] not null default '{}',
  instructions text, prescriber text not null, starts_on date not null default current_date, ends_on date, end_reason text, caregiver_ok boolean not null default false, delegated_by uuid references users,
  stock numeric check (stock >= 0), per_dose numeric not null default 1 check (per_dose > 0), created_by uuid not null references users, created_at timestamptz not null default now(), unique (id, patient_id));
create table executions (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references patients, task_id uuid, rx_id uuid, due_date date not null, due_time text,
  status text not null check (status in ('feito','nao_feito')), reason text, done_at timestamptz not null default now(), author_id uuid not null references users, created_at timestamptz not null default now(),
  voided_at timestamptz, voided_by uuid references users, void_reason text, taken numeric not null default 0,
  check ((task_id is null) <> (rx_id is null)), check (status = 'feito' or length(trim(coalesce(reason,''))) > 2),
  foreign key (task_id, patient_id) references care_tasks(id, patient_id), foreign key (rx_id, patient_id) references prescriptions(id, patient_id));
-- Impede o registro duplicado da mesma dose ou tarefa, mesmo com dois aparelhos ao mesmo tempo.
create unique index executions_task_once on executions(task_id, due_date, due_time) where voided_at is null and task_id is not null;
create unique index executions_rx_once on executions(rx_id, due_date, due_time) where voided_at is null and rx_id is not null and due_time is not null;
create index on executions(patient_id, due_date);
create table care_records (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references patients, kind text not null, data jsonb not null default '{}', note text not null default '', occurred_at timestamptz not null,
  shared boolean not null default false, source text not null default 'formulario' check (source in ('formulario','relato')), author_id uuid not null references users, created_at timestamptz not null default now(),
  supersedes uuid unique references care_records, correction_reason text, client_id uuid unique, check (supersedes is null or length(trim(coalesce(correction_reason,''))) > 2), check (occurred_at < created_at + interval '10 minutes'));
create index on care_records(patient_id, occurred_at desc);
create table vital_limits (patient_id uuid references patients, metric text, min numeric, max numeric, set_by uuid not null references users, set_at timestamptz not null default now(), primary key (patient_id, metric), check (min is null or max is null or min < max));
create table notes (id uuid primary key default gen_random_uuid(), patient_id uuid not null references patients, author_id uuid not null references users, author_role text not null, body text not null check (length(body) between 3 and 8000), created_at timestamptz not null default now());
create index on notes(patient_id, created_at desc);
create table handoffs (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references patients, from_user uuid not null references users, period_start timestamptz not null, period_end timestamptz not null, content jsonb not null,
  note text not null default '', created_at timestamptz not null default now(), received_by uuid references users, received_at timestamptz, check (period_start < period_end), check (received_by <> from_user));
create table pendings (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references patients, title text not null, detail text not null default '', record_id uuid references care_records, created_by uuid not null references users, created_at timestamptz not null default now(),
  due_at timestamptz, acked_by uuid references users, acked_at timestamptz, closed_by uuid references users, closed_at timestamptz, resolution text, check (closed_at is null or length(trim(coalesce(resolution,''))) > 2));
create index on pendings(patient_id) where closed_at is null;

create table plans (code text primary key, name text not null, price_cents int not null check (price_cents >= 0), unit text not null, features text[] not null default '{}', trial_days int not null default 14 check (trial_days between 0 and 365), active boolean not null default true, sort int not null default 0);
create table subscriptions (org_id uuid primary key references orgs, plan text not null references plans, status text not null default 'demonstracao' check (status in ('demonstracao','ativa','inadimplente','cancelada')), trial_ends timestamptz, updated_at timestamptz not null default now());
create table feature_flags (key text primary key, description text not null, enabled boolean not null default false, blocked_reason text, check (not (enabled and blocked_reason is not null)));
create table leads (id uuid primary key default gen_random_uuid(), name text not null, email text not null, org text, kind text not null, message text, created_at timestamptz not null default now());
create table audit_log (id bigint generated always as identity primary key, at timestamptz not null default now(), user_id uuid, org_id uuid, patient_id uuid, action text not null, entity text not null, entity_id text);
create index on audit_log(org_id, at desc);
create index on audit_log(patient_id, at desc);

-- ---------- funções de autorização ----------
create function app.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;
create function app.can(p uuid, perm text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from patient_access a left join memberships m on m.id = a.membership_id
    where a.patient_id = p and a.user_id = app.uid() and a.revoked_at is null and (a.valid_until is null or a.valid_until > now()) and (a.membership_id is null or m.active)
      and not perm = any(a.denied) and (perm = any(a.granted) or exists (select 1 from role_permissions rp where rp.role = a.role and rp.permission = perm)))
  or exists (
    select 1 from patients pt join memberships m on m.org_id = pt.org_id and m.user_id = app.uid() and m.active and (m.unit_id is null or m.unit_id = pt.unit_id)
      join roles r on r.role = m.role and r.scope = 'org' join role_permissions rp on rp.role = m.role and rp.permission = perm
    where pt.id = p) $$;
create function app.perms(p uuid) returns setof text language sql stable security definer set search_path = public as $$
  select distinct permission from role_permissions where app.can(p, permission) $$;
create function app.member(o uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where org_id = o and user_id = app.uid() and active) $$;
create function app.org_role(o uuid, variadic rs text[]) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where org_id = o and user_id = app.uid() and active and role = any(rs)) $$;
create function app.is_platform_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select platform_admin from users where id = app.uid() and disabled_at is null), false) $$;
create function app.knows(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select u = app.uid()
    or exists (select 1 from memberships a join memberships b on a.org_id = b.org_id where a.user_id = app.uid() and a.active and b.user_id = u)
    or exists (select 1 from patient_access a where a.user_id = u and app.can(a.patient_id, 'patient.read'))
    or exists (select 1 from patient_access a join patient_access b on a.patient_id = b.patient_id where a.user_id = app.uid() and a.revoked_at is null and b.user_id = u and b.revoked_at is null) $$;
create function app.log(p_action text, p_entity text, p_id text, p_patient uuid default null, p_org uuid default null) returns void language sql security definer set search_path = public as $$
  insert into audit_log(user_id, org_id, patient_id, action, entity, entity_id)
  values (app.uid(), coalesce(p_org, (select org_id from patients where id = p_patient)), p_patient, p_action, p_entity, p_id) $$;

create function app.may_delegate(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select app.can(p, 'med.delegate') or (app.can(p, 'med.write') and (select o.kind from orgs o join patients x on x.org_id = o.id where x.id = p) = 'domicilio') $$;

-- ---------- gatilhos ----------
create function app.audit() returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new); pid uuid; begin
  pid := case when tg_table_name = 'patients' then (j->>'id')::uuid else (j->>'patient_id')::uuid end;
  perform app.log(lower(tg_op), tg_table_name, coalesce(j->>'id', j->>'patient_id', j->>'code', j->>'key'), pid, (j->>'org_id')::uuid);
  return new; end $$;
do $$ declare t text; begin
  foreach t in array array['patients','patient_clinical','patient_access','invites','care_tasks','prescriptions','executions','care_records','vital_limits','notes','handoffs','pendings','memberships','units','plans','feature_flags','subscriptions'] loop
    execute format('create trigger audit after insert or update on %I for each row execute function app.audit()', t); end loop; end $$;

create function app.take_stock() returns trigger language plpgsql security definer set search_path = public as $$ declare r prescriptions; begin
  new.taken := 0;
  if new.rx_id is null then return new; end if;
  select * into r from prescriptions where id = new.rx_id for update;
  if r.end_reason is not null then raise exception 'Esta prescrição foi encerrada. Se a dose foi dada, registre uma intercorrência.' using errcode = '23514'; end if;
  if new.status <> 'feito' then return new; end if;
  new.taken := case when r.stock is null then 0 else least(r.stock, r.per_dose) end;
  if new.taken > 0 then update prescriptions set stock = stock - new.taken where id = r.id; end if;
  return new; end $$;
create trigger take_stock before insert on executions for each row execute function app.take_stock();
create function app.check_supersede() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if new.supersedes is not null and not exists (select 1 from care_records where id = new.supersedes and patient_id = new.patient_id) then raise exception 'registro original de outro paciente'; end if;
  return new; end $$;
create trigger check_supersede before insert on care_records for each row execute function app.check_supersede();
-- Quem recebe a pendência precisa saber que ela veio de uma intercorrência registrada. Não há classificação automática de gravidade.
create function app.incident_pending() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if new.kind = 'intercorrencia' and new.supersedes is null then
    insert into pendings(patient_id, title, detail, record_id, created_by) values (new.patient_id, 'Avaliar intercorrência', new.note, new.id, new.author_id); end if;
  return new; end $$;
create trigger incident_pending after insert on care_records for each row execute function app.incident_pending();

-- ---------- operações com regra própria ----------
create function app.void_execution(x uuid, why text) returns void language plpgsql security definer set search_path = public as $$ declare e executions; begin
  select * into e from executions where id = x and voided_at is null for update;
  if e.id is null or not (app.can(e.patient_id, 'record.write') and (e.author_id = app.uid() or app.can(e.patient_id, 'plan.write'))) then raise exception 'sem permissão' using errcode = '42501'; end if;
  if length(trim(coalesce(why,''))) < 3 then raise exception 'informe o motivo' using errcode = '23514'; end if;
  update executions set voided_at = now(), voided_by = app.uid(), void_reason = trim(why) where id = x;
  if e.taken > 0 then update prescriptions set stock = stock + e.taken where id = e.rx_id; end if; end $$;
create function app.receive_handoff(h uuid) returns void language plpgsql security definer set search_path = public as $$ begin
  update handoffs set received_by = app.uid(), received_at = now() where id = h and received_at is null and from_user <> app.uid() and app.can(patient_id, 'handoff.write');
  if not found then raise exception 'sem permissão' using errcode = '42501'; end if; end $$;
create function app.create_home(p_name text) returns uuid language plpgsql security definer set search_path = public as $$ declare o uuid; begin
  if app.uid() is null then raise exception 'sem permissão' using errcode = '42501'; end if;
  insert into orgs(name, kind) values (p_name, 'domicilio') returning id into o;
  insert into memberships(org_id, user_id, role) values (o, app.uid(), 'responsavel');
  insert into subscriptions(org_id, plan, trial_ends) select o, code, now() + make_interval(days => trial_days) from plans where code = 'home';
  return o; end $$;
create function app.create_institution(p_name text, p_kind text) returns uuid language plpgsql security definer set search_path = public as $$ declare o uuid; begin
  if app.uid() is null or p_kind not in ('ilpi','home_care') then raise exception 'sem permissão' using errcode = '42501'; end if;
  insert into orgs(name, kind) values (p_name, p_kind) returning id into o;
  insert into memberships(org_id, user_id, role) values (o, app.uid(), 'proprietario');
  insert into subscriptions(org_id, plan, trial_ends) select o, code, now() + make_interval(days => trial_days) from plans where code = 'enterprise';
  return o; end $$;
create function app.can_admit(o uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m where m.org_id = o and m.user_id = app.uid() and m.active and m.role in ('proprietario','admin_institucional','responsavel_tecnico','coordenador','enfermeiro','responsavel') and (m.unit_id is null or m.unit_id = u)) $$;
create function app.admit(o uuid, u uuid, p_name text, p_birth date, p_room text) returns uuid language plpgsql security definer set search_path = public as $$ declare p uuid; begin
  if not app.can_admit(o, u) then raise exception 'sem permissão' using errcode = '42501'; end if;
  insert into patients(org_id, unit_id, name, birth, room, admitted_on) values (o, u, p_name, p_birth, p_room, current_date) returning id into p;
  insert into patient_clinical(patient_id) values (p);
  insert into patient_access(patient_id, user_id, role, membership_id, created_by) select p, m.user_id, 'responsavel', m.id, app.uid() from memberships m where m.org_id = o and m.user_id = app.uid() and m.role = 'responsavel' and m.active;
  return p; end $$;
create function app.assign(p uuid, u uuid) returns void language plpgsql security definer set search_path = public as $$ declare m memberships; begin
  if not app.can(p, 'access.manage') then raise exception 'sem permissão' using errcode = '42501'; end if;
  select mm.* into m from memberships mm join patients pt on pt.org_id = mm.org_id join roles r on r.role = mm.role where pt.id = p and mm.user_id = u and mm.active and r.scope = 'patient' and mm.role <> 'responsavel' limit 1;
  if m.id is null then raise exception 'pessoa sem vínculo ativo' using errcode = '23514'; end if;
  insert into patient_access(patient_id, user_id, role, membership_id, created_by) values (p, u, m.role, m.id, app.uid()); end $$;
create function app.revoke(a uuid) returns void language plpgsql security definer set search_path = public as $$ declare x patient_access; begin
  select * into x from patient_access where id = a and revoked_at is null;
  if x.id is null or not (x.user_id = app.uid() or app.can(x.patient_id, 'access.manage')) then raise exception 'sem permissão' using errcode = '42501'; end if;
  if x.role = 'responsavel' and (select kind from orgs o join patients p on p.org_id = o.id where p.id = x.patient_id) = 'domicilio'
     and (select count(*) from patient_access where patient_id = x.patient_id and role = 'responsavel' and revoked_at is null) = 1 then raise exception 'o paciente precisa de um responsável' using errcode = '23514'; end if;
  update patient_access set revoked_at = now(), revoked_by = app.uid() where id = a; end $$;
create function app.set_member_active(m uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$ declare x memberships; begin
  select * into x from memberships where id = m;
  if x.id is null or x.user_id = app.uid() or not app.org_role(x.org_id, 'proprietario', 'admin_institucional') or (x.role = 'proprietario' and not app.org_role(x.org_id, 'proprietario')) then raise exception 'sem permissão' using errcode = '42501'; end if;
  update memberships set active = on_ where id = m; end $$;
create function app.accept_invite(h text) returns uuid language plpgsql security definer set search_path = public as $$ declare i invites; e text; mid uuid; begin
  select email into e from users where id = app.uid();
  select * into i from invites where token_hash = h and accepted_at is null and expires_at > now() for update;
  if i.id is null or e is null or i.email <> e then raise exception 'convite inválido para esta conta' using errcode = '42501'; end if;
  if i.patient_id is null then
    insert into memberships(org_id, user_id, role, unit_id) values (i.org_id, app.uid(), i.role, i.unit_id) on conflict (org_id, user_id, role) do update set active = true, unit_id = excluded.unit_id;
  else
    if exists (select 1 from patient_access where patient_id = i.patient_id and user_id = app.uid() and revoked_at is null) then raise exception 'você já tem acesso a este paciente' using errcode = '23514'; end if;
    insert into patient_access(patient_id, user_id, role, relation, created_by) values (i.patient_id, app.uid(), i.role, i.relation, i.created_by);
  end if;
  update invites set accepted_at = now(), accepted_by = app.uid() where id = i.id;
  return i.patient_id; end $$;
-- Painel global: só números agregados, nunca pacientes.
create function app.platform_stats() returns table(orgs bigint, users bigint, patients bigint, active_subs bigint, mrr_cents bigint, overdue bigint) language plpgsql stable security definer set search_path = public as $$ begin
  if not app.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  return query select (select count(*) from public.orgs), (select count(*) from public.users), (select count(*) from public.patients p where p.status = 'ativo'), (select count(*) from subscriptions where status = 'ativa'),
    (select coalesce(sum(pl.price_cents * (select count(*) from public.patients p where p.org_id = s.org_id and p.status = 'ativo')), 0)::bigint from subscriptions s join plans pl on pl.code = s.plan where s.status = 'ativa'),
    (select count(*) from subscriptions where status = 'inadimplente'); end $$;
create function app.platform_orgs() returns table(id uuid, name text, kind text, plan text, status text, trial_ends timestamptz, active_patients bigint, created_at timestamptz) language plpgsql stable security definer set search_path = public as $$ begin
  if not app.is_platform_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  return query select o.id, case when o.kind = 'domicilio' then 'Domicílio' else o.name end, o.kind, s.plan, s.status, s.trial_ends, (select count(*) from public.patients p where p.org_id = o.id and p.status = 'ativo'), o.created_at from public.orgs o left join subscriptions s on s.org_id = o.id order by o.created_at desc limit 500; end $$;

-- ---------- RLS ----------
do $$ declare t text; begin
  foreach t in array array['users','sessions','login_attempts','orgs','units','roles','role_permissions','memberships','patients','patient_clinical','patient_access','invites','care_tasks','prescriptions','executions','care_records','vital_limits','notes','handoffs','pendings','plans','subscriptions','feature_flags','leads','audit_log'] loop
    execute format('alter table %I enable row level security', t); end loop; end $$;
revoke all on all functions in schema app from public;
grant usage on schema public, app to zelare_app;
grant execute on all functions in schema app to zelare_app;

grant select (id, name) on users to zelare_app;
create policy r on users for select to zelare_app using (app.knows(id));
grant select on orgs, units, roles, role_permissions, memberships, plans, feature_flags, subscriptions, audit_log, leads to zelare_app;
create policy r on roles for select to zelare_app using (true);
create policy r on role_permissions for select to zelare_app using (true);
create policy r on orgs for select to zelare_app using (app.member(id) or exists (select 1 from patients p where p.org_id = orgs.id));
create policy r on units for select to zelare_app using (app.member(org_id));
grant insert (org_id, name, beds), update (name, beds) on units to zelare_app;
create policy w on units for insert to zelare_app with check (app.org_role(org_id, 'proprietario', 'admin_institucional'));
create policy u on units for update to zelare_app using (app.org_role(org_id, 'proprietario', 'admin_institucional'));
create policy r on memberships for select to zelare_app using (user_id = app.uid() or app.org_role(org_id, 'proprietario','admin_institucional','responsavel_tecnico','coordenador','enfermeiro'));
create policy r on plans for select to zelare_app using (true);
grant update (name, price_cents, trial_days, active) on plans to zelare_app;
create policy u on plans for update to zelare_app using (app.is_platform_admin());
create policy r on feature_flags for select to zelare_app using (true);
grant update (enabled) on feature_flags to zelare_app;
create policy u on feature_flags for update to zelare_app using (app.is_platform_admin());
create policy r on subscriptions for select to zelare_app using (app.org_role(org_id, 'proprietario','admin_institucional','responsavel'));
create policy r on leads for select to zelare_app using (app.is_platform_admin());
create policy r on audit_log for select to zelare_app using (app.org_role(org_id, 'proprietario','admin_institucional','responsavel_tecnico') or (patient_id is not null and app.can(patient_id, 'access.manage')));

grant select on patients, patient_clinical, patient_access, care_tasks, prescriptions, executions, care_records, vital_limits, notes, handoffs, pendings to zelare_app;
grant select (id, org_id, patient_id, unit_id, role, relation, email, created_by, expires_at, accepted_at, created_at) on invites to zelare_app;
create policy r on patients for select to zelare_app using (app.can(id, 'patient.identify'));
grant update (name, birth, room, status) on patients to zelare_app;
create policy u on patients for update to zelare_app using (app.can(id, 'patient.write'));
create policy r on patient_clinical for select to zelare_app using (app.can(patient_id, 'patient.read'));
grant update (dependence, allergies, conditions, mobility, cognition, nutrition, preferences, directives, emergency_contact, updated_at, updated_by) on patient_clinical to zelare_app;
create policy u on patient_clinical for update to zelare_app using (app.can(patient_id, 'patient.write')) with check (updated_by = app.uid());
create policy r on patient_access for select to zelare_app using (user_id = app.uid() or app.can(patient_id, 'patient.read'));
create policy r on invites for select to zelare_app using (case when patient_id is null then app.org_role(org_id, 'proprietario','admin_institucional') else app.can(patient_id, 'access.manage') end);
grant insert (org_id, patient_id, unit_id, role, relation, email, token_hash, created_by, expires_at) on invites to zelare_app;
create policy w on invites for insert to zelare_app with check (created_by = app.uid() and expires_at < now() + interval '8 days' and case
  when patient_id is null then app.org_role(org_id, 'proprietario','admin_institucional') and role not in ('proprietario','responsavel','familiar','paciente')
  else app.can(patient_id, 'access.manage') and org_id = (select p.org_id from patients p where p.id = patient_id) and role in ('cuidador','medico','fisioterapeuta','nutricionista','outro_profissional','familiar','responsavel','paciente')
    and (role in ('familiar','paciente') or (select o.kind from orgs o where o.id = org_id) = 'domicilio') end);

create policy r on care_tasks for select to zelare_app using (app.can(patient_id, 'record.read'));
grant insert (patient_id, title, kind, times, weekdays, instructions, nursing_only, starts_on, ends_on, created_by), update (ends_on, end_reason) on care_tasks to zelare_app;
create policy w on care_tasks for insert to zelare_app with check (app.can(patient_id, 'plan.write') and created_by = app.uid());
create policy u on care_tasks for update to zelare_app using (app.can(patient_id, 'plan.write'));
create policy r on prescriptions for select to zelare_app using (app.can(patient_id, 'med.read'));
grant insert (patient_id, name, dose, route, times, instructions, prescriber, starts_on, ends_on, caregiver_ok, delegated_by, stock, per_dose, created_by), update (ends_on, end_reason, stock, caregiver_ok, delegated_by) on prescriptions to zelare_app;
create policy w on prescriptions for insert to zelare_app with check (app.can(patient_id, 'med.write') and created_by = app.uid() and (not caregiver_ok or (app.may_delegate(patient_id) and delegated_by = app.uid())));
create policy u on prescriptions for update to zelare_app using (app.can(patient_id, 'med.write')) with check (app.can(patient_id, 'med.write') and (not caregiver_ok or app.may_delegate(patient_id)));
create policy r on executions for select to zelare_app using (case when rx_id is null then app.can(patient_id, 'record.read') else app.can(patient_id, 'med.read') end);
grant insert (patient_id, task_id, rx_id, due_date, due_time, status, reason, done_at, author_id) on executions to zelare_app;
create policy w on executions for insert to zelare_app with check (author_id = app.uid() and case
  when rx_id is not null then app.can(patient_id, 'med.administer') or app.may_delegate(patient_id) or (app.can(patient_id, 'med.assist') and exists (select 1 from prescriptions r where r.id = rx_id and r.caregiver_ok))
  else app.can(patient_id, 'record.write') and (app.can(patient_id, 'med.administer') or not exists (select 1 from care_tasks t where t.id = task_id and t.nursing_only)) end);
create policy r on care_records for select to zelare_app using (app.can(patient_id, 'record.read') or (shared and app.can(patient_id, 'family.read')));
grant insert (patient_id, kind, data, note, occurred_at, shared, source, author_id, supersedes, correction_reason, client_id) on care_records to zelare_app;
create policy w on care_records for insert to zelare_app with check (app.can(patient_id, 'record.write') and author_id = app.uid());
create policy r on vital_limits for select to zelare_app using (app.can(patient_id, 'record.read'));
grant insert, update on vital_limits to zelare_app;
create policy w on vital_limits for insert to zelare_app with check (app.can(patient_id, 'limits.write') and set_by = app.uid());
create policy u on vital_limits for update to zelare_app using (app.can(patient_id, 'limits.write')) with check (set_by = app.uid());
create policy r on notes for select to zelare_app using (app.can(patient_id, 'note.read') or author_id = app.uid() and app.can(patient_id, 'note.write'));
grant insert (patient_id, author_id, author_role, body) on notes to zelare_app;
create policy w on notes for insert to zelare_app with check (app.can(patient_id, 'note.write') and author_id = app.uid());
create policy r on handoffs for select to zelare_app using (app.can(patient_id, 'handoff.read'));
grant insert (patient_id, from_user, period_start, period_end, content, note) on handoffs to zelare_app;
create policy w on handoffs for insert to zelare_app with check (app.can(patient_id, 'handoff.write') and from_user = app.uid());
create policy r on pendings for select to zelare_app using (app.can(patient_id, 'record.read'));
grant insert (patient_id, title, detail, due_at, created_by), update (acked_by, acked_at, closed_by, closed_at, resolution) on pendings to zelare_app;
create policy w on pendings for insert to zelare_app with check (app.can(patient_id, 'record.write') and created_by = app.uid());
create policy u on pendings for update to zelare_app using (app.can(patient_id, 'pending.manage') and closed_at is null) with check ((acked_by is null or acked_by = app.uid() or closed_by = app.uid()) and (closed_by is null or closed_by = app.uid()));

insert into plans(code, name, price_cents, unit, features, sort) values
 ('home','Zelare Home',4990,'paciente','{"Caderno digital de cuidados","Medicamentos e rotina","Familiares autorizados","Histórico completo"}',1),
 ('home_plus','Zelare Home Plus',8990,'paciente','{"Tudo do Home","Registro por relato","Relatórios para consultas"}',2),
 ('enterprise','Zelare Enterprise',2990,'residente','{"Gestão assistencial da instituição","Equipes e permissões","Portal da família","Indicadores"}',3),
 ('enterprise_pro','Zelare Enterprise Pro',4990,'residente','{"Tudo do Enterprise","Gestão financeira","Várias unidades","Análises avançadas"}',4);
insert into feature_flags(key, description, enabled, blocked_reason) values
 ('relato_estruturado','Relato em texto vira rascunho de registro, com regras fixas e conferência humana',true,null),
 ('transcricao_audio','Transcrição de áudio por serviço externo',false,'Falta contratar o serviço e avaliar privacidade e transferência internacional'),
 ('resumo_ia','Resumos por IA generativa',false,'Falta contratar o serviço e validar com profissionais'),
 ('avaliacao_geriatrica','Escalas geriátricas do Zelare Prevent',false,'Falta validação clínica e verificação de direitos de uso'),
 ('alerta_deterioracao','Identificação precoce de piora clínica',false,'Falta validação clínica e regularização na Anvisa');
