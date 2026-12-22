/* Loads Mat Log 2.0's own scripts (tests/legacy, copied verbatim from main @ 1e2c2a5)
   so the tests can ask the old app whether it still accepts what the new app writes. */
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'legacy');
const FILES = ['data', 'catalogue', 'routes', 'development', 'intelligence', 'web', 'webview', 'livetime', 'career', 'store', 'analytics', 'rounds', 'sessions', 'journey', 'coach'];

export function legacyApp(storage = {}) {
  const store = { ...storage };
  const ctx = { console, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
  vm.createContext(ctx);
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(dir, f + '.js'), 'utf8'), ctx, { filename: `legacy/${f}.js` });
  return {
    store,
    /** Throws if Mat Log 2.0 would reject this save. */
    validate: data => vm.runInContext(`validateBackup(${JSON.stringify(data)})`, ctx),
    migrate: data => JSON.parse(JSON.stringify(vm.runInContext(`migrate(${JSON.stringify(data)})`, ctx))),
    run: code => vm.runInContext(code, ctx),
  };
}
