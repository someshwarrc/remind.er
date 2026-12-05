// Shared by server and browser code. Neon Auth's route protection treats this path as public by default.
export const SIGN_IN_PATH = '/auth/sign-in';

/** Neon Auth stores roles as one comma-separated string, e.g. "user,admin". */
export const isAdminRole = (role: unknown): boolean =>
  typeof role === 'string' && role.split(',').some((r) => r.trim() === 'admin');
