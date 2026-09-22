import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GPT-6 Sakura Studies | Full Environment',
  description: 'Three interactive sakura dioramas built by GPT-6 Astra, Sol, and Luna in the full Pi environment.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
