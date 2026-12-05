import { beforeEach, expect, test, vi } from 'vitest';

const getSession = vi.fn();
vi.mock('@neon/auth/next/server', () => ({ createNeonAuth: () => ({ getSession }) }));
vi.mock('next/cache', () => ({ io: async () => {} }));
// Like Next's redirect(): it throws, so nothing after it runs.
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));

const { requireAdmin, requireUser, signedInUser } = await import('./auth');

const session = (id: string, emailVerified: boolean, role: string | null = 'user') => ({
  data: { user: { id, email: 'someone@example.com', emailVerified, role }, session: { id: 's1' } },
  error: null,
});

beforeEach(() => getSession.mockReset());

test('requireUser returns the signed-in user id', async () => {
  getSession.mockResolvedValue(session('u1', true));
  await expect(requireUser()).resolves.toBe('u1');
});

test('requireUser sends everyone else to the sign-in page', async () => {
  getSession.mockResolvedValue({ data: null, error: null });
  await expect(requireUser()).rejects.toThrow('redirect:/auth/sign-in');

  getSession.mockResolvedValue(session('u1', false));
  await expect(requireUser()).rejects.toThrow('redirect:/auth/sign-in');

  getSession.mockResolvedValue(session('', true));
  await expect(requireUser()).rejects.toThrow('redirect:/auth/sign-in');

  getSession.mockResolvedValue({ data: null, error: new Error('NETWORK_TIMEOUT') });
  await expect(requireUser()).rejects.toThrow('redirect:/auth/sign-in');
});

test('signedInUser says whether Neon Auth gave the user the admin role', async () => {
  getSession.mockResolvedValue(session('u1', true, 'admin'));
  await expect(signedInUser()).resolves.toEqual({ id: 'u1', isAdmin: true });
  getSession.mockResolvedValue(session('u1', true, 'user, admin'));
  await expect(signedInUser()).resolves.toEqual({ id: 'u1', isAdmin: true });
  getSession.mockResolvedValue(session('u1', true, 'user'));
  await expect(signedInUser()).resolves.toEqual({ id: 'u1', isAdmin: false });
  getSession.mockResolvedValue(session('u1', true, 'administrator'));
  await expect(signedInUser()).resolves.toEqual({ id: 'u1', isAdmin: false });
  getSession.mockResolvedValue(session('u1', true, null));
  await expect(signedInUser()).resolves.toEqual({ id: 'u1', isAdmin: false });
});

test('requireAdmin returns the admin id and sends other users home', async () => {
  getSession.mockResolvedValue(session('a1', true, 'admin'));
  await expect(requireAdmin()).resolves.toBe('a1');

  getSession.mockResolvedValue(session('u1', true, 'user'));
  await expect(requireAdmin()).rejects.toThrow('redirect:/');

  getSession.mockResolvedValue({ data: null, error: null });
  await expect(requireAdmin()).rejects.toThrow('redirect:/auth/sign-in');
});
