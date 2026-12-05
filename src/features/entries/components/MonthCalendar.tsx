'use client';

import Badge from '@mui/material/Badge';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import { PickerDay, type PickerDayProps } from '@mui/x-date-pickers/PickerDay';
import dayjs, { type Dayjs } from 'dayjs';
import { useRouter } from 'next/navigation';
import { homeHref } from '../format';

type MarkedDayProps = PickerDayProps & { marked?: string[] };

function MarkedDay({ marked = [], ...props }: MarkedDayProps) {
  const day = props.day as Dayjs;
  const show = !props.outsideCurrentMonth && marked.includes(day.format('YYYY-MM-DD'));
  return (
    <Badge overlap="circular" variant="dot" color="primary" invisible={!show}>
      <PickerDay {...props} />
    </Badge>
  );
}

/** Month view. Selected day and visible month live in the URL; days with entries get a dot. */
export default function MonthCalendar({ selected, marked }: { selected: string; marked: string[] }) {
  const router = useRouter();
  return (
    <DateCalendar
      value={dayjs(selected)}
      onChange={(v: Dayjs | null) => v && router.push(homeHref(v.format('YYYY-MM-DD')))}
      onMonthChange={(v: Dayjs) => router.push(homeHref(selected, v.format('YYYY-MM')))}
      slots={{ day: MarkedDay }}
      slotProps={{ day: { marked } as never }}
      sx={{ mx: 0, width: '100%', maxWidth: 360 }}
    />
  );
}
