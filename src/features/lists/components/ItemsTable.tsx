'use client';

import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { PAGE_SIZE } from '../types';
import type { CellValue, ColumnDef, Item, ListDef } from '../types';
import { TYPE_LABELS } from './ColumnDialog';

const cell = (v: CellValue | undefined) => (v === undefined || v === false ? '' : v === true ? '✓' : String(v));

/** One line of the non-empty values for a phone card; a true Yes/No shows as its column name. */
const cardLine = (item: Item, columns: ColumnDef[]) =>
  columns
    .flatMap((c) => {
      const v = item.values[c.id];
      if (v === undefined || v === false || v === '') return [];
      return [v === true ? c.name : String(v)];
    })
    .join(' · ');

type Props = {
  list: ListDef;
  items: Item[];
  total: number;
  page: number;
  onRowClick: (item: Item) => void;
  onHeaderClick: (column: ColumnDef | null, anchor: HTMLElement) => void;
  onPageChange: (page: number) => void;
};

export function ItemsTable({ list, items, total, page, onRowClick, onHeaderClick, onPageChange }: Props) {
  const pagination = (
    <TablePagination
      component="div"
      count={total}
      page={Math.min(page - 1, Math.max(0, Math.ceil(total / PAGE_SIZE) - 1))}
      rowsPerPage={PAGE_SIZE}
      rowsPerPageOptions={[]}
      onPageChange={(_, p) => onPageChange(p + 1)}
    />
  );
  const header = (column: ColumnDef | null, name: string, type: string) => (
    <TableCell key={column?.id ?? 'title'} sx={{ whiteSpace: 'nowrap', verticalAlign: 'bottom' }}>
      <ButtonBase
        onClick={(e) => onHeaderClick(column, e.currentTarget)}
        aria-label={`Column ${name} options`}
        sx={{ flexDirection: 'column', alignItems: 'flex-start', font: 'inherit', fontWeight: 600 }}
      >
        <span>{column === null ? `★ ${name}` : name}</span>
        <Typography variant="caption" color="text.secondary">
          {type}
        </Typography>
      </ButtonBase>
    </TableCell>
  );

  return (
    <>
      <TableContainer sx={{ display: { xs: 'none', md: 'block' } }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {header(null, list.titleLabel, 'Title · text')}
              {list.columns.map((c) => header(c, c.name, TYPE_LABELS[c.type]))}
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id} hover onClick={() => onRowClick(item)} sx={{ cursor: 'pointer' }}>
                <TableCell sx={{ fontWeight: 600 }}>{item.title}</TableCell>
                {list.columns.map((c) => (
                  <TableCell key={c.id}>{cell(item.values[c.id])}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Stack spacing={1} sx={{ display: { xs: 'flex', md: 'none' } }}>
        {items.map((item) => (
          <Card key={item.id} variant="outlined">
            <CardActionArea onClick={() => onRowClick(item)}>
              <CardContent sx={{ py: 1, '&:last-child': { pb: 1 } }}>
                <Typography sx={{ fontWeight: 600 }}>{item.title}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                  {cardLine(item, list.columns)}
                </Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Stack>

      {items.length === 0 ? (
        <Box sx={{ py: 3, color: 'text.secondary' }}>No items yet. Add one, or upload a CSV.</Box>
      ) : (
        pagination
      )}
    </>
  );
}
