const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { walk, rel } = require('./theme-utils');

const root = process.cwd();
const errors = [];

for (const file of walk(path.join(root, 'assets')).filter((f) => f.endsWith('.js'))) {
  try {
    new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file });
  } catch (error) {
    errors.push(`${rel(file, root)}: ${error.message}`);
  }
}

if (errors.length) {
  console.log('JavaScript syntax errors:');
  for (const error of errors) console.log(`- ${error}`);
  process.exit(1);
}

console.log('JavaScript syntax OK');
