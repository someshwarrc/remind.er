create table lists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  title_label text not null default 'Title',
  hidden_at timestamptz,
  created_at timestamptz not null default now()
);

create table list_columns (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references lists(id),
  name text not null,
  type text not null check (type in ('text','number','date','yesno','choice')),
  required boolean not null default false,
  options text[],
  position int not null,
  created_at timestamptz not null default now()
);

create table items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references lists(id),
  title text not null,
  cells jsonb not null default '{}',
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, list_id)
);

create unique index items_visible_title on items (list_id, lower(title)) where hidden_at is null;

create table entries (
  id uuid primary key default gen_random_uuid(),
  on_date date not null,
  note text,
  next_due_on date,
  remind_count int not null default 0,
  created_at timestamptz not null default now()
);

create table entry_items (
  entry_id uuid not null references entries(id) on delete cascade,
  list_id uuid not null,
  item_id uuid not null,
  primary key (entry_id, list_id),
  foreign key (item_id, list_id) references items (id, list_id)
);

create index entries_due on entries (next_due_on) where next_due_on is not null;
create index entries_on_date on entries (on_date);
