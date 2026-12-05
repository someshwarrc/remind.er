'use client';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

type Reply =
  | { ok: true; added: number; skipped: number }
  | { ok: false; fatal: string }
  | { ok: false; errors: string[]; moreErrors: number };

export function UploadDialog({ listId, listName, onClose }: { listId: string; listName: string; onClose: () => void }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [reply, setReply] = useState<Reply | null>(null);
  const [pending, startTransition] = useTransition();

  const upload = () =>
    startTransition(async () => {
      if (!file) return;
      const body = new FormData();
      body.set('file', file);
      try {
        const res = await fetch(`/api/lists/${listId}/upload`, { method: 'POST', body });
        const data = (await res.json()) as Reply;
        setReply(data);
        if (data.ok) router.refresh();
      } catch {
        setReply({ ok: false, fatal: 'Upload failed. Please try again.' });
      }
    });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Upload CSV to {listName}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          Use the downloaded template. Nothing is saved unless every row is valid. Rows whose title already exists are
          skipped.
        </DialogContentText>
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="CSV file"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setReply(null);
          }}
        />
        {reply?.ok === true && (
          <Alert severity="success" sx={{ mt: 2 }}>
            {reply.added} added, {reply.skipped} skipped as duplicates
          </Alert>
        )}
        {reply && !reply.ok && 'fatal' in reply && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {reply.fatal}
          </Alert>
        )}
        {reply && !reply.ok && 'errors' in reply && (
          <Alert severity="error" sx={{ mt: 2 }}>
            Nothing was imported. Fix these rows and upload again:
            <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
              {reply.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
            {reply.moreErrors > 0 && <div>…and {reply.moreErrors} more</div>}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{reply?.ok ? 'Done' : 'Cancel'}</Button>
        <Button variant="contained" onClick={upload} disabled={!file || pending}>
          Upload
        </Button>
      </DialogActions>
    </Dialog>
  );
}
