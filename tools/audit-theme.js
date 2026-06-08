const fs = require('fs');
const path = require('path');
const { THEME_DIRS, walk } = require('./theme-utils');

const root = process.cwd();

for (const dir of THEME_DIRS) {
  const full = path.join(root, dir);
  const count = walk(full).length;
  console.log(`${dir}: ${count}`);
}

const keyFiles = [
  'layout/theme.liquid',
  'layout/password.liquid',
  'assets/main.js',
  'assets/secondary.js',
  'config/settings_schema.json',
  'config/settings_data.json',
  'templates/index.json',
  'templates/product.json',
  'templates/cart.json',
  'sections/header-group.json',
  'sections/footer-group.json',
];

console.log('\nKey files:');
for (const file of keyFiles) {
  const full = path.join(root, file);
  console.log(`${fs.existsSync(full) ? 'OK' : 'MISSING'} ${file}`);
}
