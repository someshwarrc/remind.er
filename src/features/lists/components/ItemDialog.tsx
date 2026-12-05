'use client';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import dayjs, { type Dayjs } from 'dayjs';
import { useState, useTransition } from 'react';
import { addItemAction, hideItemAction, updateItemAction } from '../actions';
import type { ColumnDef, FieldError, Item, ListDef } from '../types';
import { ConfirmDialog, errorText } from './Dialogs';

const toRaw = (item: Item | null): Record<string, string> =>
  Object.fromEntries(Object.entries(item?.values ?? {}).map(([k, v]) => [k, String(v)]));

/** Add or edit an item with one field per column. All checks run on the server. */
export function ItemDialog({ list, item, onClose }: { list: ListDef; item: Item | null; onClose: () => void }) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [raw, setRaw] = useState(() => toRaw(item));
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [confirmHide, setConfirmHide] = useState(false);
  const [pending, startTransition] = useTransition();

  const errorFor = (column: string) => errors.find((e) => e.column === column)?.message;
  const others = errors.filter((e) => e.column !== list.titleLabel && !list.columns.some((c) => c.name === e.column));
  const set = (id: string, value: string) => setRaw((r) => ({ ...r, [id]: value }));

  const save = () =>
    startTransition(async () => {
      try {
        const input = { title, raw };
        const r = item ? await updateItemAction(item.id, input) : await addItemAction(list.id, input);
        if (r.ok) onClose();
        else setErrors(r.errors);
      } catch {
        setErrors([{ column: 'Save', message: 'did not work. Please try again.' }]);
      }
    });

  const field = (col: ColumnDef) => {
    const value = raw[col.id] ?? '';
    const error = errorFor(col.name);
    const label = col.required ? `${col.name} *` : col.name;
    switch (col.type) {
      case 'yesno':
        return (
          <Box key={col.id}>
            <FormControlLabel
              label={col.name}
              control={<Checkbox checked={value === 'true'} onChange={(e) => set(col.id, String(e.target.checked))} />}
            />
            {error && <FormHelperText error>{error}</FormHelperText>}
          </Box>
        );
      case 'date':
        return (
          <DatePicker
            key={col.id}
            label={label}
            value={value ? dayjs(value) : null}
            onChange={(v: Dayjs | null) => set(col.id, v && v.isValid() ? v.format('YYYY-MM-DD') : '')}
            format="YYYY-MM-DD"
            slotProps={{ textField: { fullWidth: true, margin: 'dense', error: !!error, helperText: error } }}
          />
        );
      case 'choice': {
        const options = col.options ?? [];
        const stale = value && !options.includes(value);
        return (
          <TextField
            key={col.id}
            select
            label={label}
            value={value}
            onChange={(e) => set(col.id, e.target.value)}
            fullWidth
            margin="dense"
            error={!!error}
            helperText={error ?? (stale ? `"${value}" is no longer a choice` : undefined)}
          >
            <MenuItem value="">
              <em>None</em>
            </MenuItem>
            {stale && (
              <MenuItem value={value} disabled>
                {value} (removed)
              </MenuItem>
            )}
            {options.map((o) => (
              <MenuItem key={o} value={o}>
                {o}
              </MenuItem>
            ))}
          </TextField>
        );
      }
      default:
        return (
          <TextField
            key={col.id}
            label={label}
            type={col.type === 'number' ? 'number' : 'text'}
            value={value}
            onChange={(e) => set(col.id, e.target.value)}
            fullWidth
            margin="dense"
            error={!!error}
            helperText={error}
          />
        );
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <form onSubmit={(e) => (e.preventDefault(), save())}>
        <DialogTitle>{item ? 'Edit item' : `New item in ${list.name}`}</DialogTitle>
        <DialogContent>
          <TextField
            label={`${list.titleLabel} *`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            fullWidth
            margin="dense"
            error={!!errorFor(list.titleLabel)}
            helperText={errorFor(list.titleLabel)}
          />
          {list.columns.map(field)}
          {others.length > 0 && <Alert severity="error">{errorText(others)}</Alert>}
        </DialogContent>
        <DialogActions>
          {item && (
            <Button color="error" onClick={() => setConfirmHide(true)} sx={{ mr: 'auto' }}>
              Hide item
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={pending}>
            Save
          </Button>
        </DialogActions>
      </form>
      {confirmHide && item && (
        <ConfirmDialog
          title={`Hide "${item.title}"?`}
          text="It disappears from this list and the entry dropdowns. Past entries keep showing it."
          confirmLabel="Hide"
          onConfirm={() => hideItemAction(item.id)}
          onClose={() => {
            setConfirmHide(false);
            onClose();
          }}
        />
      )}
    </Dialog>
  );
}
