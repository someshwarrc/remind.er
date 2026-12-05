import { auth } from '@/lib/auth';

// Proxies the browser's sign-in calls to Neon Auth. Public by design: this is how you sign in.
export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
