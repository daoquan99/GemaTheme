const fs = require('fs');
const path = require('path');

const THEME_DIRS = ['assets', 'blocks', 'config', 'layout', 'locales', 'sections', 'snippets', 'templates'];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function rel(file, root = process.cwd()) {
  return path.relative(root, file).replace(/\\/g, '/');
}

function stripLeadingBlockComment(input) {
  return input.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '');
}

function extractLiquidSchema(input) {
  const match = input.match(/{%\s*schema\s*%}([\s\S]*?){%\s*endschema\s*%}/);
  return match ? match[1] : null;
}

function readUtf8(file) {
  return fs.readFileSync(file, 'utf8');
}

function themeFiles(root = process.cwd()) {
  return THEME_DIRS.flatMap((dir) => walk(path.join(root, dir)));
}

module.exports = {
  THEME_DIRS,
  walk,
  rel,
  stripLeadingBlockComment,
  extractLiquidSchema,
  readUtf8,
  themeFiles,
};
