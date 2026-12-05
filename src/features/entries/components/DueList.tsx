'use client';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { remindedAction, stopRemindersAction, undoReminderAction } from '../actions';
import { dueLine, homeHref, titleLine } from '../format';
import type { Entry, ReminderSnapshot } from '../repo';

type Undo = { entryId: string; snap: ReminderSnapshot; message: string };

export default function DueList({ due, today, hasLists }: { due: Entry[]; today: string; hasLists: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [undo, setUndo] = useState<Undo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = (entryId: string, action: (id: string) => Promise<ReminderSnapshot>, message: string) =>
    startTransition(async () => {
      try {
        setError(null);
        const snap = await action(entryId);
        setUndo({ entryId, snap, message });
      } catch {
        setError('That did not save. Please try again.');
      }
    });

  const runUndo = () => {
    if (!undo) return;
    const { entryId, snap } = undo;
    setUndo(null);
    startTransition(async () => {
      try {
        await undoReminderAction(entryId, snap);
      } catch {
        setError('Undo did not save. Please try again.');
      }
    });
  };

  return (
    <section aria-labelledby="due-heading">
      <Typography id="due-heading" variant="h6" component="h2" gutterBottom>
        Due for follow-up ({due.length})
      </Typography>
      {error && (
        <Alert severity="error" sx={{ mb: 1 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {due.length === 0 && !hasLists ? (
        <Typography color="text.secondary">
          Start by creating a list on the <Link href="/lists">Lists page</Link>.
        </Typography>
      ) : due.length === 0 ? (
        <Typography color="text.secondary">Nothing to follow up on</Typography>
      ) : (
        <Stack spacing={1}>
          {due.map((e) => (
            <Card key={e.id} variant="outlined">
              {/* '#day' scrolls the day panel into view, which matters on a phone where it sits below the list. */}
              <CardActionArea onClick={() => router.push(`${homeHref(e.onDate)}#day`)}>
                <CardContent sx={{ pb: 1 }}>
                  <Typography sx={{ fontWeight: 600 }}>{titleLine(e)}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {dueLine(e, today)}
                  </Typography>
                  {e.note && (
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      {e.note}
                    </Typography>
                  )}
                </CardContent>
              </CardActionArea>
              <CardActions sx={{ pt: 0, px: 2, pb: 1.5 }}>
                <Button
                  size="small"
                  variant="contained"
                  disabled={pending}
                  onClick={() => act(e.id, remindedAction, 'Snoozed for 30 days')}
                >
                  Reminded
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  disabled={pending}
                  onClick={() => act(e.id, stopRemindersAction, 'Reminders stopped')}
                >
                  Delete
                </Button>
              </CardActions>
            </Card>
          ))}
        </Stack>
      )}
      <Snackbar
        open={undo !== null}
        autoHideDuration={6000}
        onClose={(_, reason) => reason !== 'clickaway' && setUndo(null)}
        message={undo?.message}
        action={
          <Button color="inherit" size="small" onClick={runUndo}>
            Undo
          </Button>
        }
      />
    </section>
  );
}
