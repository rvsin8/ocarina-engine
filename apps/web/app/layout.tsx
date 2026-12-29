import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/marcellus';
import '@fontsource-variable/figtree';
import '@fontsource/tiro-gurmukhi';
import '@fontsource-variable/anek-gurmukhi';
import './globals.css';
import './papa.css';
import './cover.css';
import './film.css';
import './paper.css';

const title = 'Papa · The Last Light of Karwal';
const description = 'Papa remembers carrying a lantern through five gates. His son asks who held them. A playable family story in Punjabi and English, from Karwal to New York.';
const image = {
  url: '/paintings/papa.jpg?v=canal', width: 1200, height: 630,
  alt: 'Papa · The Last Light of Karwal. A boy in an orange turban faces a red bridge across a winding canal between mustard fields.',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || 'ocarina-engine.vercel.app')),
  openGraph: { type: 'website', title, description, images: [image] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
  title: 'Papa, the last light of Karwal',
  description: 'A third-person adventure about a Punjabi father, his sister and his son. It runs in your browser, on a computer or a phone.',
  other: { 'apple-mobile-web-app-capable': 'yes' },
  appleWebApp: { capable: true, title: 'Papa', statusBarStyle: 'black-translucent' },
  icons: { icon: 'icon.svg', apple: { url: 'papa-180.png', sizes: '180x180', type: 'image/png' } },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#182244' };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      {/* Private previews need the same session cookie for the manifest as for the page. */}
      <head><link rel="manifest" href="manifest.webmanifest" crossOrigin="use-credentials" /></head>
      <body>{children}</body>
    </html>
  );
}
