import { addDays } from '@/lib/dates';

export const FOLLOW_UP_DAYS = 30;

export const firstDueOn = (onDate: string): string => addDays(onDate, FOLLOW_UP_DAYS);

export const remindedDueOn = (today: string): string => addDays(today, FOLLOW_UP_DAYS);

// ISO 'YYYY-MM-DD' strings compare correctly as text.
export const isDue = (nextDueOn: string | null, today: string): boolean => nextDueOn !== null && nextDueOn <= today;
