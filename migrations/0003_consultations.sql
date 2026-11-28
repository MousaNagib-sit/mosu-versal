create table if not exists consultations (
  id text primary key,
  name text not null,
  email text not null,
  phone text not null,
  whatsapp text not null,
  preferred_app text not null,
  service_slug text not null,
  service_title text not null,
  first_fee integer,
  currency text,
  preferred_date text not null,
  preferred_time text not null,
  notes text not null default '',
  recipient_email text not null default '',
  status text not null default 'new',
  created_at timestamptz not null default now()
);
