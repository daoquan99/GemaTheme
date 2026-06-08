const fs = require('fs');
const path = require('path');
const { walk, rel } = require('./theme-utils');

const root = process.cwd();
const files = [
  ...walk(path.join(root, 'assets')).filter((f) => f.endsWith('.js')),
];

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const nonAscii = [...new Set([...source].filter((char) => char.charCodeAt(0) > 127))];
  const escapeSequences = source.match(/\\u[0-9a-fA-F]{4}|\\x[0-9a-fA-F]{2}/g) || [];
  const obfuscatedIds = source.match(/_[0-9a-fA-Fx]{4,}/g) || [];
  console.log(`${rel(file, root)}: bytes=${fs.statSync(file).size} nonAscii=${nonAscii.length} escapes=${escapeSequences.length} obfuscatedIds=${obfuscatedIds.length}`);
  if (escapeSequences.length) {
    const counts = new Map();
    for (const item of escapeSequences) counts.set(item, (counts.get(item) || 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    console.log(`  escapes: ${top.map(([key, value]) => `${key}:${value}`).join(', ')}`);
  }
}
