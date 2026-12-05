'use client';

import { createAuthClient } from '@neon/auth/next';

// Talks to Neon Auth through this app's own /api/auth route.
export const authClient = createAuthClient();
