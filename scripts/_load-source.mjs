// Loads the legacy TS data files by evaluating them as plain JS.
// They are pure data (array literals + string concatenation), no imports,
// so stripping the TS-isms is enough and avoids a compile step.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

function evalDataFile(relPath) {
  const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const stripped = src
    .replace(/^\s*export\s+default\s+\w+\s*;?\s*$/m, '')
    .replace(/^\s*const\s+(\w+)\s*=/m, 'globalThis.__data =');
  const ctx = { globalThis: {} };
  vm.createContext(ctx);
  vm.runInContext(stripped + '\n;globalThis.__out = globalThis.__data;', ctx);
  const out = ctx.globalThis.__out ?? ctx.__data;
  if (!Array.isArray(out)) throw new Error(`${relPath} did not evaluate to an array`);
  return out;
}

export const hymns = evalDataFile('content/source/HymnsData.ts');
export const songs = evalDataFile('content/source/MissionSongsData.ts');
