import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/marcellus';
import '@fontsource-variable/figtree';
import '@fontsource/tiro-gurmukhi';
import '@fontsource-variable/anek-gurmukhi';
import './globals.css';
import './papa.css';

export const metadata: Metadata = { title: 'Papa, the last light of Karwal', description: 'A third-person adventure about a Punjabi father, his sister and his son. It runs in your browser, on a computer or a phone.', icons: { icon: 'icon.svg' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#171a2b' };
export default function RootLayout({ children }: { children: ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
