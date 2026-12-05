import { isAdminRole } from '@/lib/authPaths';
import { isUuid } from '@/lib/db';
import type { Result } from '@/features/lists/types';

// Managing who can sign in, through Neon Auth's admin API, which the caller passes in. Neon Auth only answers for a
// session with the admin role; the callers check that first too (requireAdmin).

type Reply<T> = Promise<{ data: T | null; error: { status?: number; code?: string; message?: string } | null }>;
type AuthUser = { id: string; email: string; role?: string | null; createdAt: string | Date };

/** The three calls used here. @neon/auth 0.8.2 types its admin API as unknown, so callers cast it to this. */
export type Admin = {
  listUsers(args: { query: { limit: number; sortBy: 'createdAt'; sortDirection: 'asc' } }): Reply<{ users: AuthUser[] }>;
  createUser(args: { email: string; name: string }): Reply<unknown>;
  removeUser(args: { userId: string }): Reply<unknown>;
};
export type Person = { id: string; email: string; isAdmin: boolean; addedOn: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ok: Result<void> = { ok: true, value: undefined };
const fail = (column: string, message: string): Result<void> => ({ ok: false, errors: [{ column, message }] });

/** Everyone who can sign in, oldest first. ponytail: one page of 500; page through listUsers if that is ever short. */
export async function listPeople(admin: Admin): Promise<Person[]> {
  const { data, error } = await admin.listUsers({ query: { limit: 500, sortBy: 'createdAt', sortDirection: 'asc' } });
  if (error || !data) throw new Error('Could not load people');
  return data.users.map((u) => ({
    id: u.id,
    email: u.email,
    isAdmin: isAdminRole(u.role),
    addedOn: new Date(u.createdAt).toISOString().slice(0, 10),
  }));
}

/** Lets one more address sign in (with an emailed code; no password). They start with no lists. */
export async function addPerson(admin: Admin, rawEmail: unknown): Promise<Result<void>> {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email)) return fail('Email', 'must be a valid email address');
  const { error } = await admin.createUser({ email, name: email });
  if (!error) return ok;
  if (/ALREADY_EXISTS/.test(String(error.code)) || /already exists/i.test(String(error.message))) {
    return fail('Email', 'is already on the list');
  }
  return fail('Email', 'could not be added. Please try again.');
}

/** Deletes the account; the database then deletes all of their lists and entries (on delete cascade). */
export async function removePerson(admin: Admin, selfId: string, userId: unknown): Promise<Result<void>> {
  if (typeof userId !== 'string' || !isUuid(userId)) return fail('Person', 'not found');
  if (userId === selfId) return fail('Person', 'cannot be yourself');
  const { error } = await admin.removeUser({ userId });
  return error ? fail('Person', 'could not be removed. Please try again.') : ok;
}
