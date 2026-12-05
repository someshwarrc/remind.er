import { beforeEach, expect, test, vi } from 'vitest';
import { type Admin, addPerson, listPeople, removePerson } from './people';

// A stand-in for Neon Auth's admin API (auth.admin): same calls, same { data, error } replies.
const listUsers = vi.fn();
const createUser = vi.fn();
const removeUser = vi.fn();
const admin = { listUsers, createUser, removeUser } as unknown as Admin;

const SELF = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

beforeEach(() => {
  vi.resetAllMocks();
  createUser.mockResolvedValue({ data: { user: { id: OTHER } }, error: null });
  removeUser.mockResolvedValue({ data: { success: true }, error: null });
});

test('listPeople lists everyone oldest first and marks admins', async () => {
  listUsers.mockResolvedValue({
    data: {
      users: [
        { id: SELF, email: 'me@example.com', role: 'admin', createdAt: '2026-12-01T10:00:00.000Z' },
        { id: OTHER, email: 'friend@example.com', role: 'user', createdAt: '2026-12-06T08:30:00.000Z' },
      ],
      total: 2,
    },
    error: null,
  });
  expect(await listPeople(admin)).toEqual([
    { id: SELF, email: 'me@example.com', isAdmin: true, addedOn: '2026-12-01' },
    { id: OTHER, email: 'friend@example.com', isAdmin: false, addedOn: '2026-12-06' },
  ]);
  expect(listUsers).toHaveBeenCalledWith({ query: { limit: 500, sortBy: 'createdAt', sortDirection: 'asc' } });
});

test('listPeople fails loudly when Neon Auth refuses', async () => {
  listUsers.mockResolvedValue({ data: null, error: { status: 403, message: 'Forbidden' } });
  await expect(listPeople(admin)).rejects.toThrow('Could not load people');
});

test('addPerson creates the account from a cleaned-up address', async () => {
  expect(await addPerson(admin, '  Friend@Example.COM ')).toEqual({ ok: true, value: undefined });
  expect(createUser).toHaveBeenCalledWith({ email: 'friend@example.com', name: 'friend@example.com' });
});

test('addPerson rejects anything that is not an email address, without calling Neon Auth', async () => {
  for (const bad of ['', '   ', 'friend', 'friend@example', 'a b@example.com', '@example.com', `${'a'.repeat(250)}@x.com`, 42]) {
    expect(await addPerson(admin, bad), String(bad)).toEqual({
      ok: false,
      errors: [{ column: 'Email', message: 'must be a valid email address' }],
    });
  }
  expect(createUser).not.toHaveBeenCalled();
});

test('addPerson explains an address that is already there', async () => {
  createUser.mockResolvedValue({
    data: null,
    error: { status: 422, code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', message: 'User already exists. Use another email.' },
  });
  expect(await addPerson(admin, 'friend@example.com')).toEqual({
    ok: false,
    errors: [{ column: 'Email', message: 'is already on the list' }],
  });
});

test('addPerson reports any other failure', async () => {
  createUser.mockResolvedValue({ data: null, error: { status: 502, message: 'Bad Gateway' } });
  expect(await addPerson(admin, 'friend@example.com')).toEqual({
    ok: false,
    errors: [{ column: 'Email', message: 'could not be added. Please try again.' }],
  });
});

test('removePerson removes someone else', async () => {
  expect(await removePerson(admin, SELF, OTHER)).toEqual({ ok: true, value: undefined });
  expect(removeUser).toHaveBeenCalledWith({ userId: OTHER });
});

test('removePerson never removes the signed-in admin or a garbage id', async () => {
  expect(await removePerson(admin, SELF, SELF)).toEqual({
    ok: false,
    errors: [{ column: 'Person', message: 'cannot be yourself' }],
  });
  for (const bad of ['', 'not-a-uuid', 42, null]) {
    expect(await removePerson(admin, SELF, bad)).toEqual({ ok: false, errors: [{ column: 'Person', message: 'not found' }] });
  }
  expect(removeUser).not.toHaveBeenCalled();
});

test('removePerson reports a failure', async () => {
  removeUser.mockResolvedValue({ data: null, error: { status: 404, message: 'User not found' } });
  expect(await removePerson(admin, SELF, OTHER)).toEqual({
    ok: false,
    errors: [{ column: 'Person', message: 'could not be removed. Please try again.' }],
  });
});
