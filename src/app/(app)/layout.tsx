import Container from '@mui/material/Container';
import { signedInUser } from '@/lib/auth';
import TopBar from './TopBar';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin } = await signedInUser();
  return (
    <>
      <TopBar isAdmin={isAdmin} />
      <Container maxWidth="lg" sx={{ py: 2 }}>
        {children}
      </Container>
    </>
  );
}
