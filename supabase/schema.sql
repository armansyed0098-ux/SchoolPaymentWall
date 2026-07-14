-- SchoolPaymentWall database schema
-- Run this entire file once in the Supabase SQL Editor (or via `supabase db push`)
-- on a fresh project. It creates the five core tables, the auto-receipt-number
-- trigger, three read-only reporting views, and Row Level Security policies
-- that enforce the staff/parent access rules at the database level.

-- ============================================================================
-- Extensions
-- ============================================================================
create extension if not exists pgcrypto; -- gen_random_uuid()

-- ============================================================================
-- Tables
-- ============================================================================

-- Anyone whose email appears here is staff. Everyone else who logs in is a parent.
create table if not exists staff (
  email text primary key
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cls text not null,                -- LKG, UKG, 1..10
  section text,
  roll text,
  parent_name text,
  parent_email text not null,
  phone text,
  created_at timestamptz not null default now()
);
create index if not exists students_parent_email_idx on students (lower(parent_email));
create index if not exists students_cls_idx on students (cls);

create table if not exists fee_heads (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table if not exists fee_structure (
  id uuid primary key default gen_random_uuid(),
  cls text not null,
  term text not null check (term in ('Term 1', 'Term 2', 'Term 3')),
  head_id uuid not null references fee_heads (id) on delete cascade,
  amount numeric(10, 2) not null default 0 check (amount >= 0),
  unique (cls, term, head_id)
);
create index if not exists fee_structure_cls_idx on fee_structure (cls);

create sequence if not exists receipt_seq start 1;

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students (id) on delete cascade,
  term text not null check (term in ('Term 1', 'Term 2', 'Term 3')),
  head_id uuid not null references fee_heads (id) on delete restrict,
  amount numeric(10, 2) not null check (amount > 0),
  mode text not null check (mode in ('Counter', 'Online')),
  receipt_no text unique,
  paid_at timestamptz not null default now()
);
create index if not exists payments_student_idx on payments (student_id);

-- Auto-generate a human readable receipt number on insert, e.g. RCPT-20260714-00007
create or replace function set_receipt_no() returns trigger as $$
begin
  if new.receipt_no is null then
    new.receipt_no := 'RCPT-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(nextval('receipt_seq')::text, 5, '0');
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_set_receipt_no on payments;
create trigger trg_set_receipt_no
  before insert on payments
  for each row execute function set_receipt_no();

-- ============================================================================
-- Helper functions used by RLS policies
-- ============================================================================

-- The logged-in user's email, lower-cased. Reads the JWT, no table access.
create or replace function current_email() returns text as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$ language sql stable;

-- SECURITY DEFINER so it can check the `staff` table even for callers whose
-- own RLS policy on `staff` would otherwise only let them see their own row.
create or replace function is_staff() returns boolean as $$
  select exists (
    select 1 from staff where lower(email) = current_email()
  );
$$ language sql stable security definer set search_path = public;

-- ============================================================================
-- Reporting views
-- Created WITH (security_invoker = true) so they run with the *querying*
-- user's permissions and are therefore still subject to the RLS policies
-- below on students/payments/fee_structure -- a parent querying these views
-- only ever gets their own child's rows.
-- ============================================================================

create or replace view student_dues
  with (security_invoker = true) as
select
  s.id as student_id,
  s.name as student_name,
  s.cls,
  s.section,
  s.parent_email,
  fs.term,
  fs.head_id,
  fh.name as head_name,
  fs.amount as due_amount,
  coalesce(p.paid_amount, 0) as paid_amount,
  fs.amount - coalesce(p.paid_amount, 0) as remaining_amount
from students s
join fee_structure fs on fs.cls = s.cls
join fee_heads fh on fh.id = fs.head_id
left join (
  select student_id, term, head_id, sum(amount) as paid_amount
  from payments
  group by student_id, term, head_id
) p on p.student_id = s.id and p.term = fs.term and p.head_id = fs.head_id;

create or replace view payment_ledger
  with (security_invoker = true) as
select
  p.id,
  p.student_id,
  s.name as student_name,
  s.cls,
  s.section,
  p.term,
  p.head_id,
  fh.name as head_name,
  p.amount,
  p.mode,
  p.receipt_no,
  p.paid_at
from payments p
join students s on s.id = p.student_id
join fee_heads fh on fh.id = p.head_id;

create or replace view class_collection_summary
  with (security_invoker = true) as
select
  cls,
  sum(paid_amount) as collected,
  sum(greatest(remaining_amount, 0)) as outstanding
from student_dues
group by cls;

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table staff enable row level security;
alter table students enable row level security;
alter table fee_heads enable row level security;
alter table fee_structure enable row level security;
alter table payments enable row level security;

-- staff: anyone logged in may check whether *their own* email is staff
-- (this is how the app decides which portal to show); staff can manage
-- the staff list itself.
drop policy if exists "read own staff row" on staff;
create policy "read own staff row" on staff
  for select using (lower(email) = current_email());

drop policy if exists "staff manage staff table" on staff;
create policy "staff manage staff table" on staff
  for all using (is_staff()) with check (is_staff());

-- students: staff full access; parents read-only on their own children.
drop policy if exists "staff manage students" on students;
create policy "staff manage students" on students
  for all using (is_staff()) with check (is_staff());

drop policy if exists "parent view own children" on students;
create policy "parent view own children" on students
  for select using (lower(parent_email) = current_email());

-- fee_heads / fee_structure: any logged-in user can read (parents need this
-- to see what's due); only staff can write.
drop policy if exists "authenticated read fee_heads" on fee_heads;
create policy "authenticated read fee_heads" on fee_heads
  for select using (auth.role() = 'authenticated');

drop policy if exists "staff write fee_heads" on fee_heads;
create policy "staff write fee_heads" on fee_heads
  for all using (is_staff()) with check (is_staff());

drop policy if exists "authenticated read fee_structure" on fee_structure;
create policy "authenticated read fee_structure" on fee_structure
  for select using (auth.role() = 'authenticated');

drop policy if exists "staff write fee_structure" on fee_structure;
create policy "staff write fee_structure" on fee_structure
  for all using (is_staff()) with check (is_staff());

-- payments: staff full access; parents read-only, and only for their own
-- children's payments.
drop policy if exists "staff manage payments" on payments;
create policy "staff manage payments" on payments
  for all using (is_staff()) with check (is_staff());

drop policy if exists "parent view own payments" on payments;
create policy "parent view own payments" on payments
  for select using (
    exists (
      select 1 from students s
      where s.id = payments.student_id
        and lower(s.parent_email) = current_email()
    )
  );

-- ============================================================================
-- Grants
-- Supabase's `authenticated` role needs table privileges in addition to the
-- RLS policies above -- RLS narrows rows, grants control which operations
-- are allowed at all. The `anon` role gets nothing: every screen in this app
-- requires a logged-in user.
-- ============================================================================

grant usage on schema public to authenticated;
grant select, insert, update, delete on staff, students, fee_heads, fee_structure, payments to authenticated;
grant select on student_dues, payment_ledger, class_collection_summary to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ============================================================================
-- Seed data (optional, safe to re-run)
-- Standard fee heads to get the school started -- rename/add/remove any time
-- from the Staff Portal's Fee Structure editor.
-- ============================================================================
insert into fee_heads (name)
values ('Tuition Fee'), ('Transport Fee'), ('Exam Fee'), ('Lab Fee'), ('Library Fee')
on conflict (name) do nothing;

-- Add the first staff account so someone can log in and add more staff/students.
-- Replace with the office's real email, then log in with the magic link.
-- insert into staff (email) values ('office@yourschool.example') on conflict do nothing;
