const fs = require('fs');
const path = require('path');
const {
  extractLiquidSchema,
  readUtf8,
  rel,
  stripLeadingBlockComment,
  themeFiles,
  walk,
} = require('./theme-utils');

const root = process.cwd();
const jsonOnly = process.argv.includes('--json-only');
const errors = [];
const warnings = [];

function parseJson(label, source) {
  try {
    JSON.parse(source);
  } catch (error) {
    errors.push(`${label}: ${error.message}`);
  }
}

for (const dir of ['config', 'locales', 'templates']) {
  for (const file of walk(path.join(root, dir)).filter((f) => f.endsWith('.json'))) {
    parseJson(rel(file, root), stripLeadingBlockComment(readUtf8(file)));
  }
}

for (const file of walk(path.join(root, 'sections')).filter((f) => f.endsWith('.json'))) {
  parseJson(rel(file, root), stripLeadingBlockComment(readUtf8(file)));
}

if (!jsonOnly) {
  for (const file of themeFiles(root).filter((f) => f.endsWith('.liquid'))) {
    const schema = extractLiquidSchema(readUtf8(file));
    if (schema == null) continue;
    parseJson(`${rel(file, root)} schema`, schema);
  }

  for (const file of themeFiles(root).filter((f) => f.endsWith('.liquid'))) {
    const content = readUtf8(file);
    const starts = (content.match(/{%\s*schema\s*%}/g) || []).length;
    const ends = (content.match(/{%\s*endschema\s*%}/g) || []).length;
    if (starts !== ends) warnings.push(`${rel(file, root)}: schema tag count mismatch ${starts}/${ends}`);
  }
}

if (warnings.length) {
  console.log('Warnings:');
  for (const warning of warnings) console.log(`- ${warning}`);
}

if (errors.length) {
  console.log('Errors:');
  for (const error of errors) console.log(`- ${error}`);
  process.exit(1);
}

console.log(jsonOnly ? 'JSON validation OK' : 'JSON and Liquid schema validation OK');
