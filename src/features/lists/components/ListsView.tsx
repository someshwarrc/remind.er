'use client';

import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import SearchIcon from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import {
  createListAction,
  deleteColumnAction,
  hideListAction,
  renameColumnAction,
  renameListAction,
  setColumnRequiredAction,
  setTitleLabelAction,
} from '../actions';
import type { ListSummary } from '../repo';
import type { ColumnDef, Item, ListDef } from '../types';
import { ChoicesDialog, ColumnDialog } from './ColumnDialog';
import { ConfirmDialog, FormDialog } from './Dialogs';
import { ItemDialog } from './ItemDialog';
import { ItemsTable } from './ItemsTable';
import { UploadDialog } from './UploadDialog';

export const listsHref = (p: { list?: string; q?: string; page?: number }) => {
  const sp = new URLSearchParams();
  if (p.list) sp.set('list', p.list);
  if (p.q) sp.set('q', p.q);
  if (p.page && p.page > 1) sp.set('page', String(p.page));
  const s = sp.toString();
  return s ? `/lists?${s}` : '/lists';
};

type Open =
  | { kind: 'newList' }
  | { kind: 'renameList' }
  | { kind: 'hideList' }
  | { kind: 'addColumn' }
  | { kind: 'item'; item: Item | null }
  | { kind: 'upload' }
  | { kind: 'renameColumn'; column: ColumnDef | null }
  | { kind: 'choices'; column: ColumnDef }
  | { kind: 'deleteColumn'; column: ColumnDef }
  | null;

type Props = { lists: ListSummary[]; list: ListDef | null; items: Item[]; total: number; page: number; q: string };

export default function ListsView({ lists, list, items, total, page, q }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  const [search, setSearch] = useState(q);
  const [listMenu, setListMenu] = useState<HTMLElement | null>(null);
  const listMenuButton = useRef<HTMLButtonElement>(null);
  const [columnMenu, setColumnMenu] = useState<{ anchor: HTMLElement; column: ColumnDef | null } | null>(null);
  const close = () => setOpen(null);
  const summary = lists.find((l) => l.id === list?.id);

  const sidebar = (
    <Box sx={{ display: { xs: 'none', md: 'block' }, width: 200, flexShrink: 0 }}>
      <List dense disablePadding>
        {lists.map((l) => (
          <ListItemButton key={l.id} component={Link} href={listsHref({ list: l.id })} selected={l.id === list?.id}>
            <ListItemText primary={l.name} secondary={`${l.itemCount} items`} />
          </ListItemButton>
        ))}
      </List>
      <Button startIcon={<AddIcon />} onClick={() => setOpen({ kind: 'newList' })} sx={{ mt: 1 }}>
        New list
      </Button>
    </Box>
  );

  const picker = (
    <Box sx={{ display: { xs: 'flex', md: 'none' }, gap: 1, mb: 2 }}>
      <TextField
        select
        size="small"
        label="List"
        value={list?.id ?? ''}
        onChange={(e) => router.push(listsHref({ list: e.target.value }))}
        sx={{ flex: 1 }}
      >
        {lists.map((l) => (
          <MenuItem key={l.id} value={l.id}>
            {l.name}
          </MenuItem>
        ))}
      </TextField>
      <Button onClick={() => setOpen({ kind: 'newList' })}>New list</Button>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', gap: 3 }}>
      {sidebar}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {lists.length > 0 && picker}
        {!list ? (
          <Box sx={{ py: 4 }}>
            <Typography gutterBottom>No lists yet. A list holds the things you log entries about, like contacts or products.</Typography>
            <Button variant="contained" onClick={() => setOpen({ kind: 'newList' })}>
              Create your first list
            </Button>
          </Box>
        ) : (
          <>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1 }}>
              <Typography variant="h6" component="h1" sx={{ mr: 'auto' }}>
                {list.name}{' '}
                <Typography component="span" variant="body2" color="text.secondary">
                  {summary?.itemCount ?? total} items
                </Typography>
              </Typography>
              <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setOpen({ kind: 'item', item: null })}>
                Item
              </Button>
              <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 1 }}>
                <Button size="small" startIcon={<AddIcon />} onClick={() => setOpen({ kind: 'addColumn' })}>
                  Column
                </Button>
                <Button size="small" component="a" href={`/api/lists/${list.id}/template`}>
                  Template
                </Button>
                <Button size="small" onClick={() => setOpen({ kind: 'upload' })}>
                  Upload CSV
                </Button>
              </Box>
              <IconButton ref={listMenuButton} aria-label="List options" onClick={(e) => setListMenu(e.currentTarget)}>
                <MoreVertIcon />
              </IconButton>
            </Box>

            <Box
              component="form"
              onSubmit={(e) => {
                e.preventDefault();
                router.push(listsHref({ list: list.id, q: search.trim() }));
              }}
              sx={{ mb: 1 }}
            >
              <TextField
                size="small"
                placeholder={`Search ${list.titleLabel}`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" />
                      </InputAdornment>
                    ),
                  },
                  htmlInput: { 'aria-label': `Search ${list.titleLabel}`, maxLength: 200 },
                }}
                sx={{ width: { xs: '100%', sm: 280 } }}
              />
            </Box>

            <ItemsTable
              list={list}
              items={items}
              total={total}
              page={page}
              onRowClick={(item) => setOpen({ kind: 'item', item })}
              onHeaderClick={(column, anchor) => setColumnMenu({ column, anchor })}
              onPageChange={(p) => router.push(listsHref({ list: list.id, q, page: p }))}
            />

            <Menu anchorEl={listMenu} open={!!listMenu} onClose={() => setListMenu(null)} onClick={() => setListMenu(null)}>
              <MenuItem sx={{ display: { md: 'none' } }} onClick={() => setOpen({ kind: 'addColumn' })}>
                Add column
              </MenuItem>
              <MenuItem sx={{ display: { md: 'none' } }} component="a" href={`/api/lists/${list.id}/template`}>
                Download template
              </MenuItem>
              <MenuItem sx={{ display: { md: 'none' } }} onClick={() => setOpen({ kind: 'upload' })}>
                Upload CSV
              </MenuItem>
              {/* Phones show cards, not column headers, so each column's menu is reachable from here. */}
              {[null, ...list.columns].map((c) => (
                <MenuItem
                  key={c?.id ?? 'title'}
                  sx={{ display: { md: 'none' } }}
                  onClick={() => listMenuButton.current && setColumnMenu({ anchor: listMenuButton.current, column: c })}
                >
                  {c?.name ?? list.titleLabel} column…
                </MenuItem>
              ))}
              <MenuItem onClick={() => setOpen({ kind: 'renameList' })}>Rename list</MenuItem>
              <MenuItem onClick={() => setOpen({ kind: 'hideList' })}>Hide list</MenuItem>
            </Menu>

            <Menu anchorEl={columnMenu?.anchor} open={!!columnMenu} onClose={() => setColumnMenu(null)} onClick={() => setColumnMenu(null)}>
              <MenuItem onClick={() => setOpen({ kind: 'renameColumn', column: columnMenu?.column ?? null })}>Rename</MenuItem>
              {columnMenu?.column && [
                <MenuItem
                  key="required"
                  onClick={() => setColumnRequiredAction(columnMenu.column!.id, !columnMenu.column!.required)}
                >
                  {columnMenu.column.required ? 'Make optional' : 'Make required'}
                </MenuItem>,
                columnMenu.column.type === 'choice' && (
                  <MenuItem key="choices" onClick={() => setOpen({ kind: 'choices', column: columnMenu.column! })}>
                    Edit choices
                  </MenuItem>
                ),
                <MenuItem key="delete" onClick={() => setOpen({ kind: 'deleteColumn', column: columnMenu.column! })}>
                  Delete
                </MenuItem>,
              ]}
            </Menu>
          </>
        )}
      </Box>

      {open?.kind === 'newList' && (
        <FormDialog
          title="New list"
          submitLabel="Create"
          fields={[
            { key: 'name', label: 'List name' },
            { key: 'titleLabel', label: 'Title column label', initial: 'Title' },
          ]}
          onSubmit={async (v) => {
            const r = await createListAction({ name: v.name, titleLabel: v.titleLabel });
            if (r.ok) router.push(listsHref({ list: r.value.id }));
            return r;
          }}
          onClose={close}
        />
      )}
      {list && open?.kind === 'renameList' && (
        <FormDialog
          title="Rename list"
          fields={[{ key: 'name', label: 'List name', initial: list.name }]}
          onSubmit={(v) => renameListAction(list.id, v.name)}
          onClose={close}
        />
      )}
      {list && open?.kind === 'hideList' && (
        <ConfirmDialog
          title={`Hide the ${list.name} list?`}
          text="It disappears from this page and from the entry form. Past entries keep showing its items."
          confirmLabel="Hide"
          onConfirm={async () => {
            await hideListAction(list.id);
            router.push('/lists');
          }}
          onClose={close}
        />
      )}
      {list && open?.kind === 'renameColumn' && (
        <FormDialog
          title={open.column ? `Rename ${open.column.name}` : `Rename the ${list.titleLabel} column`}
          fields={[{ key: 'name', label: 'Column name', initial: open.column?.name ?? list.titleLabel }]}
          onSubmit={(v) => (open.column ? renameColumnAction(open.column.id, v.name) : setTitleLabelAction(list.id, v.name))}
          onClose={close}
        />
      )}
      {list && open?.kind === 'deleteColumn' && (
        <ConfirmDialog
          title={`Delete column ${open.column.name}?`}
          text="Its data in every item is erased."
          confirmLabel="Delete"
          onConfirm={() => deleteColumnAction(open.column.id)}
          onClose={close}
        />
      )}
      {list && open?.kind === 'choices' && (
        <ChoicesDialog
          columnId={open.column.id}
          columnName={open.column.name}
          initial={open.column.options ?? []}
          onClose={close}
        />
      )}
      {list && open?.kind === 'addColumn' && <ColumnDialog listId={list.id} onClose={close} />}
      {list && open?.kind === 'item' && <ItemDialog list={list} item={open.item} onClose={close} />}
      {list && open?.kind === 'upload' && <UploadDialog listId={list.id} listName={list.name} onClose={close} />}
    </Box>
  );
}
