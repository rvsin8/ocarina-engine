import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/marcellus';
import '@fontsource-variable/figtree';
import '@fontsource/tiro-gurmukhi';
import '@fontsource-variable/anek-gurmukhi';
import './globals.css';
import './papa.css';
import './cover.css';

export const metadata: Metadata = {
  title: 'Papa, the last light of Karwal',
  description: 'A third-person adventure about a Punjabi father, his sister and his son. It runs in your browser, on a computer or a phone.',
  other: { 'apple-mobile-web-app-capable': 'yes' },
  appleWebApp: { capable: true, title: 'Papa', statusBarStyle: 'black-translucent' },
  icons: { icon: 'icon.svg', apple: { url: 'papa-180.png', sizes: '180x180', type: 'image/png' } },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#171a2b' };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      {/* Private previews need the same session cookie for the manifest as for the page. */}
      <head><link rel="manifest" href="manifest.webmanifest" crossOrigin="use-credentials" /></head>
      <body>{children}</body>
    </html>
  );
}
