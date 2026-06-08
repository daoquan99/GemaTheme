# Shopify Theme Agent

Use this guide for Liquid, JSON templates, snippets, sections, blocks, and assets.

## Rules

- Section and block schemas must be strict JSON.
- Template JSON may have a leading comment block in imported source; strip that before validation.
- Do not rename section/block types unless every template reference is updated.
- Keep snippets reusable and avoid duplicating large Liquid fragments.
- When editing schema IDs, check all `section.settings.*`, `block.settings.*`, and template JSON references.
- Preserve Shopify translation keys like `t:sections.*` and `t:settings_schema.*` unless replacing the locale coverage intentionally.

## Validation

Run:

```powershell
npm run check:json
npm run check
shopify theme check
```
