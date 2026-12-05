'use client';

import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useState, useTransition } from 'react';
import { addColumnAction, setColumnOptionsAction } from '../actions';
import type { ColumnType, FieldError, Result } from '../types';
import { errorText } from './Dialogs';

export const TYPE_LABELS: Record<ColumnType, string> = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  yesno: 'Yes/No',
  choice: 'Choice',
};

/** Type a choice and press Enter to add it; click ✕ to remove. */
function ChoicesInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Autocomplete
      multiple
      freeSolo
      options={[]}
      value={value}
      onChange={(_, v) => onChange(v.map(String))}
      renderValue={(tags, getItemProps) =>
        tags.map((tag, index) => {
          const { key, ...props } = getItemProps({ index });
          return <Chip key={key} label={tag} size="small" {...props} />;
        })
      }
      renderInput={(params) => (
        <TextField {...params} margin="dense" label="Choices" helperText="Type a choice and press Enter" />
      )}
    />
  );
}

function useSubmit(onClose: () => void) {
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<Result<unknown>>) =>
    startTransition(async () => {
      try {
        const r = await action();
        if (r.ok) onClose();
        else setErrors(r.errors);
      } catch {
        setErrors([{ column: 'Save', message: 'did not work. Please try again.' }]);
      }
    });
  return { errors, pending, run };
}

export function ColumnDialog({ listId, onClose }: { listId: string; onClose: () => void }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<ColumnType>('text');
  const [options, setOptions] = useState<string[]>([]);
  const [required, setRequired] = useState(false);
  const { errors, pending, run } = useSubmit(onClose);

  const submit = () =>
    run(() => addColumnAction(listId, { name, type, required, options: type === 'choice' ? options : null }));

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={(e) => (e.preventDefault(), submit())}>
        <DialogTitle>New column</DialogTitle>
        <DialogContent>
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus fullWidth margin="dense" />
          <TextField
            select
            label="Type"
            value={type}
            onChange={(e) => setType(e.target.value as ColumnType)}
            fullWidth
            margin="dense"
          >
            {Object.entries(TYPE_LABELS).map(([v, label]) => (
              <MenuItem key={v} value={v}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          {type === 'choice' && <ChoicesInput value={options} onChange={setOptions} />}
          <FormControlLabel
            control={<Checkbox checked={required} onChange={(e) => setRequired(e.target.checked)} />}
            label="Required"
          />
          {errors.length > 0 && <Alert severity="error">{errorText(errors)}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={pending}>
            Add
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function ChoicesDialog({
  columnId,
  columnName,
  initial,
  onClose,
}: {
  columnId: string;
  columnName: string;
  initial: string[];
  onClose: () => void;
}) {
  const [options, setOptions] = useState(initial);
  const { errors, pending, run } = useSubmit(onClose);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Choices for {columnName}</DialogTitle>
      <DialogContent>
        <ChoicesInput value={options} onChange={setOptions} />
        {errors.length > 0 && <Alert severity="error">{errorText(errors)}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={pending} onClick={() => run(() => setColumnOptionsAction(columnId, options))}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
