import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/marcellus';
import '@fontsource-variable/figtree';
import './globals.css';

export const metadata: Metadata = { title: 'Ember of Lantern Cove', description: 'A third-person 3D adventure that runs in your browser.', icons: { icon: 'icon.svg' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#15132a' };
export default function RootLayout({ children }: { children: ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
