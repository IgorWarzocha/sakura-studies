import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sakura Studies | GPT-6 and Sol 6.1',
  description: 'Four interactive sakura dioramas by GPT-6 Astra, Sol, Luna, and Sol 6.1.',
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
