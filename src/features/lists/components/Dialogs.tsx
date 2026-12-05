'use client';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useState, useTransition } from 'react';
import type { FieldError, Result } from '../types';

export const errorText = (errors: FieldError[]) => errors.map((e) => `${e.column}: ${e.message}`).join('. ');

type Field = { key: string; label: string; initial?: string };

/** A small form of text fields. Closes when onSubmit returns ok; shows the errors otherwise. */
export function FormDialog({
  title,
  fields,
  submitLabel = 'Save',
  onSubmit,
  onClose,
}: {
  title: string;
  fields: Field[];
  submitLabel?: string;
  onSubmit: (values: Record<string, string>) => Promise<Result<unknown>>;
  onClose: () => void;
}) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, f.initial ?? ''])));
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [pending, startTransition] = useTransition();

  const submit = () =>
    startTransition(async () => {
      try {
        const r = await onSubmit(values);
        if (r.ok) onClose();
        else setErrors(r.errors);
      } catch {
        setErrors([{ column: 'Save', message: 'did not work. Please try again.' }]);
      }
    });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={(e) => (e.preventDefault(), submit())}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          {fields.map((f, i) => (
            <TextField
              key={f.key}
              label={f.label}
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              autoFocus={i === 0}
              fullWidth
              margin="dense"
            />
          ))}
          {errors.length > 0 && <Alert severity="error" sx={{ mt: 1 }}>{errorText(errors)}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  text?: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const confirm = () =>
    startTransition(async () => {
      try {
        await onConfirm();
        onClose();
      } catch {
        setFailed(true);
      }
    });

  return (
    <Dialog open onClose={onClose}>
      <DialogTitle>{title}</DialogTitle>
      {(text || failed) && (
        <DialogContent>
          {text && <DialogContentText>{text}</DialogContentText>}
          {failed && <Alert severity="error" sx={{ mt: 1 }}>That did not work. Please try again.</Alert>}
        </DialogContent>
      )}
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button color="error" onClick={confirm} disabled={pending}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
