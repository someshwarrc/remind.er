'use client';

import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { ConfirmDialog, FormDialog } from '@/features/lists/components/Dialogs';
import { addPersonAction, removePersonAction } from '../actions';
import type { Person } from '../people';

export default function PeopleView({ selfId, people }: { selfId: string; people: Person[] }) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Person | null>(null);
  const [notice, setNotice] = useState('');

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="h5" component="h1" sx={{ mr: 'auto' }}>
          People
        </Typography>
        <Button variant="contained" onClick={() => setAdding(true)}>
          Add person
        </Button>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        Only people listed here can sign in, with a code emailed to their address. Each person sees only their own lists
        and entries.
      </Typography>

      <Paper variant="outlined">
        <List disablePadding aria-label="People who can sign in">
          {people.map((p, i) => (
            <ListItem
              key={p.id}
              divider={i < people.length - 1}
              secondaryAction={
                p.id !== selfId && (
                  <Button color="error" size="small" onClick={() => setRemoving(p)} aria-label={`Remove ${p.email}`}>
                    Remove
                  </Button>
                )
              }
            >
              <ListItemText
                primary={
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap', pr: 9 }}>
                    <span style={{ overflowWrap: 'anywhere' }}>{p.email}</span>
                    {p.id === selfId && <Chip label="You" size="small" />}
                    {p.isAdmin && <Chip label="Admin" size="small" color="primary" variant="outlined" />}
                  </Stack>
                }
                secondary={`Added ${p.addedOn}`}
              />
            </ListItem>
          ))}
        </List>
      </Paper>

      {adding && (
        <FormDialog
          title="Add person"
          fields={[{ key: 'email', label: 'Email address' }]}
          submitLabel="Add"
          onSubmit={async ({ email }) => {
            const r = await addPersonAction(email);
            if (r.ok) setNotice(`Added ${email.trim().toLowerCase()}. They can sign in now.`);
            return r;
          }}
          onClose={() => setAdding(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.email}?`}
          text="This deletes their account and all of their lists and entries. It cannot be undone."
          confirmLabel="Remove"
          onConfirm={async () => {
            const r = await removePersonAction(removing.id);
            if (!r.ok) throw new Error('remove failed');
            setNotice(`Removed ${removing.email}.`);
          }}
          onClose={() => setRemoving(null)}
        />
      )}
      <Snackbar open={notice !== ''} autoHideDuration={5000} onClose={() => setNotice('')} message={notice} />
    </Stack>
  );
}
