// The icon uses the boy from the supplied canal panel, including the folds in his turban.
// Run at the repository root after changing the drawing: node tools/papa/icon.mjs
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const dir = 'apps/web/public/';
const cover = await readFile(dir + 'paintings/canal.svg', 'utf8');
const boy = cover.match(/<g id="boy">[\s\S]*?<\/g>/)?.[0];
const folds = cover.match(/<clipPath id="folds">.*?<\/clipPath>/)?.[0];
if (!boy || !folds) throw Error('Missing canal artwork');
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="43 309 178 178">
  <title>Papa</title>
  <defs>${folds}</defs>
  <path fill="#f5c32d" d="M43 309h178v178H43z"/>
  ${boy}
</svg>
`;
await writeFile(dir + 'icon.svg', icon);
for (const size of [180, 192, 512]) {
  await sharp(Buffer.from(icon), { density: 576 }).resize(size, size).png().toFile(dir + 'canal-' + size + '.png');
}
