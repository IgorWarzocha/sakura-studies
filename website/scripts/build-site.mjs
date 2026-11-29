import { execFileSync } from 'node:child_process';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root });
const revision = git('rev-parse', 'HEAD').toString().trim();
const prefix = git('rev-parse', '--show-prefix').toString().trimEnd();
const files = git(
  'ls-tree',
  '--full-tree',
  '-r',
  '-z',
  `${revision}:${prefix}public`,
  '--',
  'models',
)
  .toString()
  .split('\0')
  .filter(Boolean)
  .map((entry) => {
    const [metadata, path] = entry.split('\t');
    const [mode, type, id] = metadata.split(' ');
    if (
      mode !== '100644' ||
      type !== 'blob' ||
      !/^models(?:\/[\w.-]+)+$/.test(path) ||
      path.split('/').some((part) => part.startsWith('.'))
    ) {
      throw new Error(`Refusing to publish this entry: ${entry}`);
    }
    return { path, id };
  });
if (files.length === 0) throw new Error('No committed study files.');

const destination = await mkdtemp(join(tmpdir(), 'sakura-studies-'));
for (const { path, id } of files) {
  const output = join(destination, path);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, git('cat-file', 'blob', id));
}

// Lakebed still uses this directory's index.html. Keep that URL's link
// behaviour intact and give the Pages picker its own entry to the same study.
const solDir = join(destination, 'models/sol-6-1-landscape');
const solPage = join(solDir, 'index.html');
const html = await readFile(solPage, 'utf8');
const solHtml = html.replaceAll('="/models/sol-6-1-landscape/', '="./');
await Promise.all([
  writeFile(
    solPage,
    solHtml.replaceAll(
      'href="/?model=',
      'href="https://gpt6-sakura-full-environment.lakebed.app/?model=',
    ),
  ),
  writeFile(
    join(solDir, 'study.html'),
    solHtml.replaceAll('href="/?model=', 'href="../../?model='),
  ),
  ...[
    'index.html',
    'picker.css',
    'comparison.html',
    'comparison.css',
    'favicon.svg',
  ].map((file) => copyFile(join(root, 'site', file), join(destination, file))),
  build({
    absWorkingDir: root,
    entryPoints: ['site/picker.tsx', 'site/comparison.tsx'],
    outdir: destination,
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2022',
    jsx: 'automatic',
    jsxImportSource: 'preact',
  }),
  writeFile(join(destination, '.nojekyll'), ''),
]);
console.log(destination);
