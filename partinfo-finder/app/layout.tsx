import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { SiteHeader } from '@/components/SiteHeader';
import { clerkConfigured } from '@/lib/config';
import './globals.css';

export const metadata: Metadata = {
  title: 'PartIntel — Find the Right Part',
  description:
    'Upload a photo, describe what you need, or enter a part number. PartIntel helps identify industrial components and find purchasing options.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const page = (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </>
  );

  return (
    <html lang="en">
      <body>
        {clerkConfigured() ? <ClerkProvider>{page}</ClerkProvider> : page}
      </body>
    </html>
  );
}
