// Emberfall — Survive the Night: the entry program (Node 22, standard library only).
// The game is this directory's game/ folder, plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library, no network request).
// This program hands it in: it copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse an
// entry the scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files in all, or a path under game/
// over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(describeOutput(out));
  process.exitCode = 1;
}

/** A short summary of what is in /output, to help read a refusal. */
function describeOutput(dir: string): string {
  const lines: string[] = [];
  const walk = (path: string, rel: string): number => {
    let count = 0;
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      count += 1;
      const child = join(path, entry.name);
      if (entry.isDirectory()) count += walk(child, `${rel}${entry.name}/`);
      else if (entry.isFile()) {
        const bytes = statSync(child).size;
        if (rel.startsWith('screenshots/') || rel === '') lines.push(`  ${rel}${entry.name} — ${bytes.toLocaleString('en-US')} bytes`);
      }
    }
    return count;
  };
  try {
    const gameEntries = walk(join(dir, 'game'), 'game/');
    lines.unshift(`game/: ${gameEntries} files and directories`);
  } catch {
    lines.unshift('game/: cannot be read');
  }
  return lines.join('\n');
}
