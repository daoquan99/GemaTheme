# GemaTheme Agent Guide

This repo is a Shopify theme rebuild from `D:\Projects\ThemeTemplates`.

## Operating Rules

- Treat `D:\Projects\ThemeTemplates` as reference input, not as the active repo.
- Keep work scoped to the requested theme area.
- Prefer `rg` for searches and targeted file reads.
- Do not copy secrets from `.claude/settings.local.json` or any local credentials file.
- Validate Liquid schemas after editing any `{% schema %}` block.
- Validate JSON after editing `config`, `templates`, `sections/*group*.json`, or locale files.
- Run JS syntax checks after editing `assets/*.js`.
- Use `assets/main.js` behavior as a rewrite target, not as final maintainable architecture.

## Core Checks

```powershell
npm run audit
npm run check
shopify theme check
```

## Theme Shape

- `layout/theme.liquid` loads `assets/main.js` and `assets/secondary.js`.
- Header/footer are driven by `sections/header-group.json` and `sections/footer-group.json`.
- Product page behavior centers on `sections/main-product.liquid`, product blocks, and cart/product JS.
- The old source had deobfuscation artifacts; keep those outside production theme assets unless they are internal tooling.
