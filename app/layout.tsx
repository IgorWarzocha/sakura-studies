import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sakura Studies | Dioramas and Landscapes',
  description: 'Eight interactive sakura dioramas and five explorable landscapes made with GPT-6, GPT-6.1 and GPT-5.6.',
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
