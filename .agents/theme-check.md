# Theme Check Agent

Use this guide when running or fixing Shopify Theme Check results.

## Workflow

- Run `shopify theme check` from the theme root.
- Fix parser and schema errors before style warnings.
- Prefer one focused fix per file group.
- After fixing a Liquid schema, rerun `npm run check` before rerunning Shopify Theme Check.
- Do not delete settings or blocks just to silence warnings; preserve storefront behavior unless the requested scope says otherwise.

## Local Checks

```powershell
npm run check
```

This covers strict JSON, Liquid schema JSON, JS syntax, and JS special-character audit.
