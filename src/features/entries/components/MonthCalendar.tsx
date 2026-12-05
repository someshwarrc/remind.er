'use client';

import Badge from '@mui/material/Badge';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import { PickerDay, type PickerDayProps } from '@mui/x-date-pickers/PickerDay';
import dayjs, { type Dayjs } from 'dayjs';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { homeHref } from '../format';

type MarkedDayProps = PickerDayProps & { marked?: Set<string> };

function MarkedDay({ marked, ...props }: MarkedDayProps) {
  const day = props.day as Dayjs;
  const show = !props.outsideCurrentMonth && !!marked?.has(day.format('YYYY-MM-DD'));
  return (
    <Badge overlap="circular" variant="dot" color="primary" invisible={!show}>
      <PickerDay {...props} />
    </Badge>
  );
}

/**
 * Month view. The selected day lives in the URL; browsing months stays in the browser.
 * The value is memoized: a new Dayjs on every render makes DateCalendar jump back to the selected month.
 */
export default function MonthCalendar({ selected, marked }: { selected: string; marked: string[] }) {
  const router = useRouter();
  const value = useMemo(() => dayjs(selected), [selected]);
  const markedSet = useMemo(() => new Set(marked), [marked]);
  return (
    <DateCalendar
      value={value}
      onChange={(v: Dayjs | null) => v && router.replace(homeHref(v.format('YYYY-MM-DD')), { scroll: false })}
      slots={{ day: MarkedDay }}
      slotProps={{ day: { marked: markedSet } as never }}
      sx={{ mx: 0, width: '100%', maxWidth: 360 }}
    />
  );
}
