-- Run this once in your Supabase Project -> SQL Editor

create table if not exists public.telemetry_daily (
  date text primary key,
  day_type text not null,
  temp_min double precision,
  temp_max double precision,
  rain_mm double precision default 0,
  humidity_pct double precision,
  pressure_hpa double precision,
  wind_max_kmh double precision,
  aqi integer,
  updated_at timestamptz default now()
);

create table if not exists public.reports (
  id text primary key,
  title text not null,
  description text not null,
  location text not null,
  citizen_name text,
  citizen_contact text,
  photo_data_url text,
  submitted_at timestamptz default now(),
  targets jsonb not null default '[]'::jsonb
);

create table if not exists public.chat_messages (
  id text primary key,
  sender_name text not null,
  sender_email text,
  text text not null,
  sent_at timestamptz default now()
);

create table if not exists public.app_users (
  id text primary key,
  name text not null,
  email text unique not null,
  password_hash text not null,
  role text not null default 'citizen',
  unit text,
  created_at timestamptz default now()
);
