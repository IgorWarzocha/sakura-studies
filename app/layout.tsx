import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sakura Studies | GPT-6, 6.1 and 5.6',
  description: 'Eight interactive sakura dioramas from GPT-6 Astra, Sol and Luna; GPT-6.1 Sol and Terra; and GPT-5.6 Terra, Luna and Sol.',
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
