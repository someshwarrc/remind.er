import { createNeonAuth } from '@neon/auth/next/server';
import { io } from 'next/cache';
import { redirect } from 'next/navigation';
import { isAdminRole, SIGN_IN_PATH } from './authPaths';

export { SIGN_IN_PATH };

// Neon Auth (Managed Better Auth) holds users and sessions in the neon_auth schema. Sign-in is an emailed code.
// Sign-ups are off on the branch, so only people an admin adds (Settings page, or `neon neon-auth user create`) can
// get a code.
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});

/** The signed-in, verified user, or a redirect to sign-in. */
export async function signedInUser(): Promise<{ id: string; isAdmin: boolean }> {
  // Keeps the session read out of Next's prerender (Cache Components flags request-time work there); during a real
  // request it resolves at once.
  await io();
  const { data: session } = await auth.getSession();
  const user = session?.user;
  if (!user?.id || user.emailVerified !== true) redirect(SIGN_IN_PATH);
  return { id: user.id, isAdmin: isAdminRole((user as { role?: unknown }).role) };
}

/** First statement of every page, route handler and server action. Returns the user id that scopes every query. */
export async function requireUser(): Promise<string> {
  return (await signedInUser()).id;
}

/** requireUser for the people settings: anyone without Neon Auth's admin role goes home. Neon Auth checks the role
 * again on every admin call. */
export async function requireAdmin(): Promise<string> {
  const user = await signedInUser();
  if (!user.isAdmin) redirect('/');
  return user.id;
}
