import Box from '@mui/material/Box';
import type { PickerList } from '@/features/lists/repo';
import type { Entry } from '../repo';
import DayPanel from './DayPanel';
import DueList from './DueList';
import MonthCalendar from './MonthCalendar';

type Props = {
  today: string;
  selected: string;
  due: Entry[];
  dayEntries: Entry[];
  marked: string[];
  picker: PickerList[];
};

/** Desktop: due list beside calendar + day panel. Phone: stacked in that order. */
export default function HomeView({ today, selected, due, dayEntries, marked, picker }: Props) {
  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1.3fr)' } }}>
      <DueList due={due} today={today} hasLists={picker.length > 0} />
      <Box>
        <MonthCalendar selected={selected} marked={marked} />
        <DayPanel date={selected} entries={dayEntries} picker={picker} />
      </Box>
    </Box>
  );
}
