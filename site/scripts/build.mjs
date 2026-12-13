import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist');

async function checkModules(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  for (const entry of entries) {
    const file = join(folder, entry.name);
    if (entry.isDirectory()) await checkModules(file);
    else if (/\.[cm]?js$/.test(file)) {
      const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
      if (result.status !== 0) throw new Error(`Invalid JavaScript: ${file}`);
    }
  }
}

await Promise.all(['public', 'server'].map(directory => checkModules(join(root, directory))));
await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const name of ['server', 'public', 'package.json']) {
  await cp(join(root, name), join(output, name), { recursive: true });
}
await writeFile(join(output, 'build.json'), JSON.stringify({ commit: process.env.GITHUB_SHA ?? 'local' }) + '\n');
console.log(`Runnable build: ${output}`);
