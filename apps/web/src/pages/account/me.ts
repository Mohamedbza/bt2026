import { createResource, createRoot } from 'solid-js';
import { get, loggedIn } from '../../lib/api';
import type { Earnings, Me } from '../../lib/types';

// Shared across account pages so the header card and the overview don't double-fetch.
const { me, refetchMe, setMe, earnings, refetchEarnings } = createRoot(() => {
  const [me, { refetch: refetchMe, mutate: setMe }] = createResource(() => loggedIn() || false, () => get<Me>('/me'));
  const [earnings, { refetch: refetchEarnings }] = createResource(() => loggedIn() || false, () => get<Earnings>('/me/earnings'));
  return { me, refetchMe, setMe, earnings, refetchEarnings };
});
export { me, refetchMe, setMe, earnings, refetchEarnings };
export const initials = (name?: string) => (name ?? '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
export const inviteLink = (id: string) => `${location.origin}/register?ref=${encodeURIComponent(id)}`;
