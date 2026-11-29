import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickerBase } from '../lakebed/shared/hosting.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root });
const revision = git('rev-parse', 'HEAD').toString().trim();
const files = git('ls-tree', '-r', '-z', `${revision}:public`, '--', 'models')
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

// This study was built with the original host's absolute paths. Serve its
// bundle from the Pages project path and return visitors to the Lakebed picker.
const solPage = join(destination, 'models/sol-6-1-landscape/index.html');
const html = await readFile(solPage, 'utf8');
await writeFile(
  solPage,
  html
    .replaceAll('="/models/sol-6-1-landscape/', '="./')
    .replaceAll('href="/?model=', `href="${pickerBase}?model=`),
);

await writeFile(join(destination, '.nojekyll'), '');
console.log(destination);
