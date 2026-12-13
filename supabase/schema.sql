-- FoodSaver database schema. Run this entire file in Supabase SQL Editor.
-- Roles are assigned by the trigger from signup metadata, but admin is never accepted from public signup.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'receiver' check (role in ('donor','receiver','admin')),
  phone text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'role' = 'donor' then 'donor' else 'receiver' end
  ) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid())
$$;

create table if not exists public.food_listings (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  description text,
  quantity integer not null check (quantity > 0),
  unit text not null default 'portions',
  pickup_address text not null,
  pickup_before timestamptz not null,
  image_url text,
  status text not null default 'available' check (status in ('available','reserved','picked_up','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.food_listings(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  donor_id uuid not null references public.profiles(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status text not null default 'requested' check (status in ('requested','confirmed','ready_for_pickup','completed','cancelled')),
  pickup_code text not null default upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 8)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint different_donor_receiver check (receiver_id <> donor_id)
);

create index if not exists food_listings_status_pickup_idx on public.food_listings(status, pickup_before);
create index if not exists food_listings_donor_idx on public.food_listings(donor_id);
create index if not exists bookings_receiver_idx on public.bookings(receiver_id, created_at desc);
create index if not exists bookings_donor_idx on public.bookings(donor_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.food_listings enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "Profiles visible to signed in users" on public.profiles;
create policy "Users view own profile and admins view all" on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.current_user_role() = 'admin');
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated
using (id = (select auth.uid()) or public.current_user_role() = 'admin')
with check ((id = (select auth.uid()) and role <> 'admin') or public.current_user_role() = 'admin');

-- Available food is public to signed-in users; donors manage only their own listings.
drop policy if exists "Signed in users view available food" on public.food_listings;
create policy "Signed in users view available food" on public.food_listings for select to authenticated
using (status = 'available' or donor_id = (select auth.uid()) or public.current_user_role() = 'admin' or exists (
  select 1 from public.bookings b where b.listing_id = food_listings.id and b.receiver_id = (select auth.uid())
));
drop policy if exists "Donors create listings" on public.food_listings;
create policy "Donors create listings" on public.food_listings for insert to authenticated
with check (donor_id = (select auth.uid()) and public.current_user_role() = 'donor');
drop policy if exists "Donors update own listings" on public.food_listings;
create policy "Donors update own listings" on public.food_listings for update to authenticated
using (donor_id = (select auth.uid()) or public.current_user_role() = 'admin')
with check (donor_id = (select auth.uid()) or public.current_user_role() = 'admin');

-- Atomic booking creation prevents two receivers from taking the same remaining quantity.
-- The function locks the listing row, checks remaining stock, reduces quantity and creates the booking in one transaction.
create or replace function public.create_food_booking(p_listing_id uuid, p_quantity integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_listing public.food_listings%rowtype;
  v_booking_id uuid;
  v_receiver_id uuid := (select auth.uid());
begin
  if v_receiver_id is null or public.current_user_role() <> 'receiver' then
    raise exception 'Only signed-in receiver accounts can request food.';
  end if;
  if p_quantity is null or p_quantity < 1 then
    raise exception 'Requested quantity must be at least one.';
  end if;
  select * into v_listing from public.food_listings where id = p_listing_id for update;
  if not found or v_listing.status <> 'available' then
    raise exception 'This food listing is no longer available.';
  end if;
  if v_listing.donor_id = v_receiver_id then
    raise exception 'You cannot book your own donation.';
  end if;
  if v_listing.pickup_before <= now() then
    raise exception 'The pickup deadline has passed.';
  end if;
  if v_listing.quantity < p_quantity then
    raise exception 'Not enough quantity remains. Please refresh the listing.';
  end if;
  update public.food_listings
    set quantity = quantity - p_quantity,
        status = case when quantity - p_quantity = 0 then 'reserved' else 'available' end
    where id = p_listing_id;
  insert into public.bookings (listing_id, receiver_id, donor_id, quantity, status)
    values (p_listing_id, v_receiver_id, v_listing.donor_id, p_quantity, 'requested')
    returning id into v_booking_id;
  return v_booking_id;
end;
$$;
revoke all on function public.create_food_booking(uuid, integer) from public;
grant execute on function public.create_food_booking(uuid, integer) to authenticated;

-- Only donors for that listing (or admins) can advance/cancel a booking. Protect immutable booking fields
-- and enforce the intended pickup state machine in the database, not just in the UI.
create or replace function public.guard_booking_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.id <> old.id or new.listing_id <> old.listing_id or new.receiver_id <> old.receiver_id
     or new.donor_id <> old.donor_id or new.quantity <> old.quantity
     or new.pickup_code <> old.pickup_code or new.created_at <> old.created_at then
    raise exception 'Booking details cannot be changed.';
  end if;
  if public.current_user_role() <> 'admin' and old.donor_id <> (select auth.uid()) then
    raise exception 'Only the donor or an administrator can update this booking.';
  end if;
  if new.status = old.status then return new; end if;
  if not (
    (old.status = 'requested' and new.status in ('confirmed','cancelled')) or
    (old.status = 'confirmed' and new.status in ('ready_for_pickup','cancelled')) or
    (old.status = 'ready_for_pickup' and new.status in ('completed','cancelled')) or
    (public.current_user_role() = 'admin' and old.status <> 'completed' and new.status = 'cancelled')
  ) then raise exception 'Invalid booking status transition.'; end if;
  if new.status = 'cancelled' then
    update public.food_listings
      set quantity = quantity + old.quantity, status = 'available'
      where id = old.listing_id;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_booking_update on public.bookings;
create trigger guard_booking_update before update on public.bookings
for each row execute procedure public.guard_booking_update();

-- A receiver may create requests only for another donor's currently available listing.
drop policy if exists "Receivers create bookings" on public.bookings;
drop policy if exists "Booking parties and admins view bookings" on public.bookings;
create policy "Booking parties and admins view bookings" on public.bookings for select to authenticated
using (receiver_id = (select auth.uid()) or donor_id = (select auth.uid()) or public.current_user_role() = 'admin');
drop policy if exists "Donors and admins update bookings" on public.bookings;
create policy "Donors and admins update bookings" on public.bookings for update to authenticated
using (donor_id = (select auth.uid()) or public.current_user_role() = 'admin')
with check (donor_id = (select auth.uid()) or public.current_user_role() = 'admin');

-- Keep updated_at fresh on modifications.
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists food_listings_updated_at on public.food_listings;
create trigger food_listings_updated_at before update on public.food_listings for each row execute procedure public.set_updated_at();
drop trigger if exists bookings_updated_at on public.bookings;
create trigger bookings_updated_at before update on public.bookings for each row execute procedure public.set_updated_at();

-- IMPORTANT: after creating your own account, promote the intended administrator manually:
-- update public.profiles set role = 'admin' where id = 'YOUR_AUTH_USER_UUID';
