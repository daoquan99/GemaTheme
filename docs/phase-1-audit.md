# Phase 1 Audit

## Source And Target

- Source theme: `D:\Projects\ThemeTemplates`
- New theme repo: `D:\Projects\GemaTheme`
- Source version metadata: ThemeTemplates 1.7.0 by Shrine.
- Rebuild strategy: clone first, then clean and rewrite.

## Imported Theme Inventory

- Assets: 37 files.
- Blocks: 100 files.
- Config: 3 files.
- Layout: 2 files.
- Locales: 52 files.
- Sections: 90 files, including section group JSON files.
- Snippets: 128 files.
- Templates: 25 files including customer templates.

## Known Technical Notes

- `layout/theme.liquid` loads `assets/main.js` and `assets/secondary.js`.
- `assets/main.js` is the imported obfuscated runtime.
- Source `main.clean.js.txt` parsed as JavaScript but was not copied into the theme root.
- Imported `assets/main.js` has no non-ASCII characters, but retains 252 escape sequences: `\x22`, `\x20`, and `\x27`.
- Imported JSON templates can include leading block comments; validation tooling strips a leading comment before parsing.
- `sections/header.liquid` had trailing commas in schema option arrays and was repaired during Phase 1 setup.

## Phase 1 Completion Criteria

- Theme folders exist in `D:\Projects\GemaTheme`.
- Agent docs exist under `AGENTS.md` and `.agents/`.
- Local validation scripts exist under `tools/`.
- `npm run check` runs from the theme root and passes.
- Shopify Theme Check findings are separated from basic JSON/JS syntax validity in `docs/theme-check-baseline.md`.
