'use client';

import CloseIcon from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Collapse from '@mui/material/Collapse';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { PickerList } from '@/features/lists/repo';
import type { CellValue } from '@/features/lists/types';
import { removeEntryAction } from '../actions';
import { dayHeading, titleLine } from '../format';
import type { Entry } from '../repo';
import EntryForm from './EntryForm';

const show = (v: CellValue) => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v));

export default function DayPanel({ date, entries, picker }: { date: string; entries: Entry[]; picker: PickerList[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const remove = () => {
    const id = confirm;
    setConfirm(null);
    if (!id) return;
    startTransition(async () => {
      try {
        await removeEntryAction(id);
      } catch {
        setError('That did not save. Please try again.');
      }
    });
  };

  return (
    <Paper id="day" variant="outlined" sx={{ p: 2, mt: 1, scrollMarginTop: 16 }}>
      <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
        {dayHeading(date)}
      </Typography>
      {error && (
        <Alert severity="error" sx={{ my: 1 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {entries.map((e) => (
        <Box key={e.id} sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1, my: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
            <ButtonBase
              onClick={() => setOpen(open === e.id ? null : e.id)}
              aria-expanded={open === e.id}
              sx={{ flex: 1, justifyContent: 'flex-start', textAlign: 'left', py: 0.5 }}
            >
              <Box>
                <Typography>{titleLine(e)}</Typography>
                {e.note && (
                  <Typography variant="body2" color="text.secondary">
                    {e.note}
                  </Typography>
                )}
              </Box>
            </ButtonBase>
            <IconButton size="small" aria-label="Remove entry" disabled={pending} onClick={() => setConfirm(e.id)}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
          <Collapse in={open === e.id}>
            {e.items.map((item) => (
              <Box key={item.itemId} sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  {item.listName}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {item.title}
                </Typography>
                {item.details.map((d) => (
                  <Typography key={d.column} variant="body2">
                    {d.column}: {show(d.value)}
                  </Typography>
                ))}
              </Box>
            ))}
          </Collapse>
        </Box>
      ))}
      {picker.length === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 2 }}>
          Create a list on the <Link href="/lists">Lists page</Link> to start adding entries.
        </Typography>
      ) : (
        <EntryForm key={date} date={date} picker={picker} />
      )}
      <Dialog open={confirm !== null} onClose={() => setConfirm(null)}>
        <DialogTitle>Remove this entry? This can&apos;t be undone.</DialogTitle>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>Cancel</Button>
          <Button color="error" onClick={remove}>
            Remove
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
