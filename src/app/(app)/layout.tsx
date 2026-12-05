import Container from '@mui/material/Container';
import { requireOwner } from '@/lib/auth';
import TopBar from './TopBar';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return (
    <>
      <TopBar />
      <Container maxWidth="lg" sx={{ py: 2 }}>
        {children}
      </Container>
    </>
  );
}
