'use strict';
// Run once after copying src/db into the existing application.
// Add missing settings only. Never touch .env, the lockfile or ESLint config.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pkgPath = path.join(root, 'package.json');
const envPath = path.join(root, '.env.example');
const scripts = {
  'db:seed': 'node db/seed.cjs',
  'db:seed:check': 'node db/check-seeds.cjs',
  'db:verify': 'node db/verify.cjs'
};
const deps = { pg: '^8.13.0', bcrypt: '^6.0.0', dotenv: '^16.4.0' };

function main() {
  const original = fs.readFileSync(pkgPath, 'utf8');
  const clean = original.replace(/^\uFEFF/, '');
  const pkg = JSON.parse(clean);
  pkg.scripts ??= {};
  for (const [key, value] of Object.entries(scripts)) {
    if (Object.hasOwn(pkg.scripts, key) && pkg.scripts[key] !== value) {
      throw new Error(`Existing script ${key} differs. Review it manually; no files modified.`);
    }
    pkg.scripts[key] = value;
  }
  pkg.dependencies ??= {};
  for (const [key, version] of Object.entries(deps)) {
    if (['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']
      .some(section => Object.hasOwn(pkg[section] || {}, key))) {
      console.log(`Keep existing dependency declaration: ${key} (review compatibility).`);
    } else {
      pkg.dependencies[key] = version;
    }
  }
  const originalEnv = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const template = fs.readFileSync(path.join(__dirname, 'env.example.merge'), 'utf8');
  const keys = new Set(Array.from(originalEnv.matchAll(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm), m => m[1]));
  const additions = template.split(/\r?\n/).filter(line => {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=/);
    return match && !keys.has(match[1]);
  });
  const endline = original.includes('\r\n') ? '\r\n' : '\n';
  const envEndline = originalEnv.includes('\r\n') ? '\r\n' : '\n';
  const indent = clean.match(/^([ \t]+)"/m)?.[1] || '  ';
  // Retain BOM and line-end convention if present.
  const updatedPkg = (original.startsWith('\uFEFF') ? '\uFEFF' : '') +
    JSON.stringify(pkg, null, indent).replace(/\n/g, endline) + endline;
  const updatedEnv = additions.length ?
    originalEnv + (originalEnv && !originalEnv.endsWith('\n') ? envEndline : '') +
      (originalEnv ? envEndline : '') + '# ClubHub disposable test seed' + envEndline +
      additions.join(envEndline) + envEndline : originalEnv;
  if (updatedPkg !== original) fs.writeFileSync(pkgPath, updatedPkg);
  if (updatedEnv !== originalEnv) fs.writeFileSync(envPath, updatedEnv);
  console.log('Config merge complete. Review git diff, npm install, and use a dedicated test database.');
}

try { main(); } catch (error) {
  console.error('Config merge failed:', error.message);
  process.exitCode = 1;
}
