#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const roots = ['src', 'scripts', 'setup.js', 'start-integrated.js', 'init-check.js'];
const files = [];

function collect(entry) {
  const absolute = path.resolve(entry);
  if (!fs.existsSync(absolute)) return;
  const stat = fs.statSync(absolute);
  if (stat.isFile() && absolute.endsWith('.js')) {
    files.push(absolute);
    return;
  }
  if (!stat.isDirectory()) return;
  for (const child of fs.readdirSync(absolute)) {
    collect(path.join(absolute, child));
  }
}

for (const root of roots) collect(root);

let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(result.stderr || `Syntax error in ${file}\n`);
  }
}

if (failed) process.exit(1);
console.log(`JavaScript syntax OK (${files.length} files checked).`);
