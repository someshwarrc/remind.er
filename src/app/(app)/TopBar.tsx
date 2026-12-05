'use client';

import AppBar from '@mui/material/AppBar';
import Button from '@mui/material/Button';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/lists', label: 'Lists' },
];

export default function TopBar() {
  const pathname = usePathname();
  return (
    <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
      <Toolbar variant="dense" sx={{ gap: 1 }}>
        <Typography variant="h6" component="div" sx={{ fontWeight: 700, mr: 'auto' }}>
          Remind.er
        </Typography>
        {LINKS.map((l) => (
          <Button
            key={l.href}
            component={Link}
            href={l.href}
            color={pathname === l.href ? 'primary' : 'inherit'}
            aria-current={pathname === l.href ? 'page' : undefined}
          >
            {l.label}
          </Button>
        ))}
      </Toolbar>
    </AppBar>
  );
}
