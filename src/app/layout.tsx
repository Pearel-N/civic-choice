import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Civic Choice',
  description:
    'Compare the candidates in your constituency on their declared record — before you see the party.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // The blind grid scrolls horizontally; pinch-zoom must stay available.
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
