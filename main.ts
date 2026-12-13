// main.ts — hands Lanternmere in: copies game/ and screenshots/ from this
// repository to the output directory and writes dossier.json there with the
// kit's buildDossier. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output. Deterministic: same repository in, same bytes out, every run.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const dest = join(outDir, part);
  rmSync(dest, { recursive: true, force: true });
  cpSync(join(repoDir, part), dest, { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Lanternmere handed in: game/ + screenshots/ + dossier.json (${dossier.length} bytes) -> ${outDir}`);
