import { auth, SIGN_IN_PATH } from '@/lib/auth';

// Sends signed-out visitors to sign-in before anything renders, and refreshes the session cookie. /api/auth and
// /auth/sign-in stay public by default. requireUser() still checks the session on every page, route and action.
export default auth.middleware({ loginUrl: SIGN_IN_PATH });

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
