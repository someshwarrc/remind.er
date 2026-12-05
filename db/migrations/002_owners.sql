-- Each person's lists and entries are private to them. owner_id is their Neon Auth user (neon_auth."user".id).
-- Columns and items belong to a list, entry_items to an entry, so they inherit the owner.
-- Deleting a user (neon neon-auth user delete <id>) deletes all of their data.
alter table lists add column owner_id uuid references neon_auth."user"(id) on delete cascade;
alter table entries add column owner_id uuid references neon_auth."user"(id) on delete cascade;

-- Rows from the single-user version belong to the first account, the original owner. With rows but no account,
-- the not-null step below fails and the whole migration rolls back.
update lists set owner_id = (select id from neon_auth."user" order by "createdAt" limit 1);
update entries set owner_id = (select id from neon_auth."user" order by "createdAt" limit 1);
alter table lists alter column owner_id set not null;
alter table entries alter column owner_id set not null;

-- A list's removal (only ever through its owner's removal) takes its columns and items with it.
alter table list_columns drop constraint list_columns_list_id_fkey,
  add foreign key (list_id) references lists(id) on delete cascade;
alter table items drop constraint items_list_id_fkey,
  add foreign key (list_id) references lists(id) on delete cascade;

create index lists_owner on lists (owner_id);
drop index entries_due;
drop index entries_on_date;
create index entries_due on entries (owner_id, next_due_on) where next_due_on is not null;
create index entries_on_date on entries (owner_id, on_date);
