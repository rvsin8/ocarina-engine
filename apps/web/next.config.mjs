import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** A fully static site: no server code, so any static host can serve `out/`. */
export default {
  output: 'export', reactStrictMode: false, images: { unoptimized: true }, turbopack: { root }, devIndicators: false,
  assetPrefix: process.env.RELATIVE_ASSETS ? './' : undefined,
};
