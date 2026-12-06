import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localizeSeoHtml } from './localize-seo-html.mjs';
import { feedbackSeoHtml } from './feedback-seo-html.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = resolve(projectRoot, 'dist/index.html');
const html = await readFile(sourcePath, 'utf8');
for (const locale of ['ko', 'zh', 'es']) {
  const outputPath = resolve(projectRoot, 'dist', locale, 'index.html');
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, localizeSeoHtml(html, locale));
}
await writeFile(sourcePath, localizeSeoHtml(html, 'en'));

await writeFile(resolve(projectRoot, 'dist/feedback.html'), feedbackSeoHtml(html));
