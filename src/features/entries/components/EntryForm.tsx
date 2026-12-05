'use client';

import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState, useTransition } from 'react';
import type { PickerList } from '@/features/lists/repo';
import type { FieldError } from '@/features/lists/types';
import { createEntryAction } from '../actions';

type Option = { id: string; title: string };

/** One type-to-filter dropdown per list (Titles only), a note, Save. */
export default function EntryForm({ date, picker }: { date: string; picker: PickerList[] }) {
  const [picked, setPicked] = useState<Record<string, Option | null>>({});
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [pending, startTransition] = useTransition();
  const itemIds = Object.values(picked).flatMap((o) => (o ? [o.id] : []));

  const save = () =>
    startTransition(async () => {
      try {
        const r = await createEntryAction({ onDate: date, note, itemIds });
        if (!r.ok) return setErrors(r.errors);
        setPicked({});
        setNote('');
        setErrors([]);
      } catch {
        setErrors([{ column: 'Entry', message: 'did not save. Please try again.' }]);
      }
    });

  return (
    <Box component="form" onSubmit={(e) => (e.preventDefault(), save())} sx={{ mt: 2 }}>
      <Typography variant="subtitle2" color="text.secondary" gutterBottom>
        New entry
      </Typography>
      <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
        {picker.map((list) => (
          <Autocomplete
            key={list.id}
            size="small"
            options={list.items}
            value={picked[list.id] ?? null}
            onChange={(_, v) => setPicked((p) => ({ ...p, [list.id]: v }))}
            getOptionLabel={(o) => o.title}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderInput={(params) => <TextField {...params} label={list.name} />}
          />
        ))}
      </Box>
      <TextField
        size="small"
        fullWidth
        label="Note (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 1000 } }}
        sx={{ mt: 1 }}
      />
      {errors.length > 0 && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errors.map((e) => `${e.column}: ${e.message}`).join('. ')}
        </Alert>
      )}
      <Button type="submit" variant="contained" disabled={pending || itemIds.length === 0} sx={{ mt: 1 }}>
        Save
      </Button>
    </Box>
  );
}
