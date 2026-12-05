import NextAuth, { type Session } from 'next-auth';
import Google from 'next-auth/providers/google';
import { redirect } from 'next/navigation';

/** Only the owner's verified Google address gets in. A missing ALLOWED_EMAIL lets nobody in. */
export function isAllowedEmail(
  email: string | null | undefined,
  verified: boolean | null | undefined,
  allowed: string | undefined,
): boolean {
  const e = email?.trim().toLowerCase();
  const a = allowed?.trim().toLowerCase();
  return verified === true && !!e && !!a && e === a;
}

// Auth.js reads AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from the environment. JWT sessions, no user tables.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  callbacks: {
    signIn: ({ profile }) => isAllowedEmail(profile?.email, profile?.email_verified, process.env.ALLOWED_EMAIL),
  },
});

/** First statement of every page, route handler and server action. */
export async function requireOwner(): Promise<Session> {
  const session = await auth();
  if (!session || !isAllowedEmail(session.user?.email, true, process.env.ALLOWED_EMAIL)) {
    redirect('/api/auth/signin');
  }
  return session;
}
