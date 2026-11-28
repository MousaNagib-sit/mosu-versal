create table if not exists site_publish (
  id         integer primary key,
  payload    jsonb not null,
  updated_by text not null,
  updated_at timestamptz not null default now(),
  constraint site_publish_singleton check (id = 1)
);
