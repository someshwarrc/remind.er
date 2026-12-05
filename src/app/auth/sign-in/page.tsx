'use client';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { authClient } from '@/lib/authClient';

// Public page: no data here. Sign-in is an emailed code; sign-ups are off, so only the owner's address gets one.
export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: () => Promise<void>, failure: string) => {
    setPending(true);
    setError(null);
    try {
      await work();
    } catch {
      setError(failure);
    } finally {
      setPending(false);
    }
  };

  const sendCode = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: 'sign-in' });
      setCode('');
      setCodeSent(true);
    }, 'Could not send a code. Please try again.');
  };

  const signIn = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await authClient.signIn.emailOtp({ email: email.trim(), otp: code.trim() });
      router.replace('/');
      router.refresh();
    }, 'That code did not work. Check it, or send a new one.');
  };

  return (
    <Stack sx={{ minHeight: '100dvh', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Paper variant="outlined" sx={{ p: 3, width: '100%', maxWidth: 380 }}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700, mb: 2 }}>
          Remind.er
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {!codeSent ? (
          <Stack component="form" spacing={2} onSubmit={sendCode}>
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" variant="contained" disabled={pending || !email.trim()}>
              {pending ? 'Sending…' : 'Email me a code'}
            </Button>
          </Stack>
        ) : (
          <Stack component="form" spacing={2} onSubmit={signIn}>
            <Typography variant="body2" color="text.secondary">
              If {email.trim()} can sign in, a code is on its way. It may take a minute; check spam too.
            </Typography>
            <TextField
              label="Code"
              required
              autoFocus
              autoComplete="one-time-code"
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button type="submit" variant="contained" disabled={pending || !code.trim()}>
              {pending ? 'Signing in…' : 'Sign in'}
            </Button>
            <Button size="small" disabled={pending} onClick={() => setCodeSent(false)}>
              Use a different email or send a new code
            </Button>
          </Stack>
        )}
      </Paper>
    </Stack>
  );
}
