import type { Metadata, Viewport } from 'next';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import { Suspense } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import Providers from './Providers';

export const metadata: Metadata = {
  title: 'Remind.er',
  description: 'Personal follow-up tracker',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

// Every route reads the session and the database per request, so all content streams inside one Suspense boundary.
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AppRouterCacheProvider>
          <Providers>
            <Suspense>{children}</Suspense>
          </Providers>
        </AppRouterCacheProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
