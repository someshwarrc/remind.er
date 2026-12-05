'use client';

import HomeOutlined from '@mui/icons-material/HomeOutlined';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import AppBar from '@mui/material/AppBar';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { SIGN_IN_PATH } from '@/lib/authPaths';
import { authClient } from '@/lib/authClient';

// Icons only, on phone and desktop. Each one's name is its tooltip and what screen readers announce.
const LINKS = [
  { href: '/', label: 'Home', Icon: HomeOutlined },
  { href: '/lists', label: 'Lists', Icon: ListAltOutlined },
];
const SETTINGS = { href: '/settings', label: 'Settings', Icon: SettingsOutlined };

export default function TopBar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const signOut = async () => {
    try {
      await authClient.signOut();
    } finally {
      router.replace(SIGN_IN_PATH);
      router.refresh();
    }
  };
  return (
    <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
      <Toolbar variant="dense" sx={{ gap: 0.5, px: { xs: 1, sm: 2 } }}>
        <Typography variant="h6" component="div" sx={{ fontWeight: 700, mr: 'auto' }}>
          Remind.er
        </Typography>
        {(isAdmin ? [...LINKS, SETTINGS] : LINKS).map(({ href, label, Icon }) => (
          <Tooltip key={href} title={label}>
            <IconButton
              component={Link}
              href={href}
              aria-label={label}
              color={pathname === href ? 'primary' : 'inherit'}
              aria-current={pathname === href ? 'page' : undefined}
            >
              <Icon />
            </IconButton>
          </Tooltip>
        ))}
        <Tooltip title="Sign out">
          <IconButton color="inherit" onClick={signOut} aria-label="Sign out">
            <LogoutOutlined />
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}
