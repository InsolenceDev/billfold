import { build } from 'esbuild'
import { decompress } from 'wawoff2'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'

await mkdir('dist', { recursive: true })
await Promise.all(['index.html', 'mark.svg'].map((file) => copyFile('src/' + file, 'dist/' + file)))
// The PDF subsetter needs uncompressed glyph tables for accented letters.
// Keep the UI on WOFF2 and load these two files only during PDF export.
for (const weight of [400, 700]) {
  const path = 'node_modules/@fontsource/dm-sans/files/dm-sans-latin-' + weight + '-normal.woff2'
  await writeFile('dist/dm-' + weight + '.ttf', await decompress(await readFile(path)))
}
await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  format: 'esm',
  splitting: true,
  target: 'es2022',
  minify: true,
  outdir: 'dist',
  loader: { '.woff2': 'file', '.woff': 'file' },
  legalComments: 'inline',
})
const notices = await Promise.all(
  [
    '@fontsource-variable/bricolage-grotesque/LICENSE',
    '@fontsource/dm-sans/LICENSE',
    'pdf-lib/LICENSE.md',
    '@pdf-lib/standard-fonts/LICENSE.md',
    '@pdf-lib/upng/LICENSE',
    'pako/LICENSE',
    'tslib/LICENSE.txt',
  ].map(async (pkg) => pkg + '\n\n' + (await readFile('node_modules/' + pkg, 'utf8'))),
)
await writeFile(
  'dist/licenses.txt',
  [
    await readFile('LICENSE', 'utf8'),
    await readFile('fontkit-license.txt', 'utf8'),
    ...notices,
  ].join('\n\n-----\n\n'),
)
