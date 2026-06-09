# Theme Check Baseline

Generated during Phase 1 after the local JSON, Liquid schema, and JavaScript syntax checks passed.
Updated during Phase 2.1 after parser errors were fixed.
Updated during Phase 2.2 after Shopify upload smoke testing passed.
Updated during Phase 2.3 after browser interaction smoke testing passed.
Updated during Phase 3.1 after the hybrid `main.js` scaffold passed validation.

## Summary

- Shopify Theme Check now passes with 0 errors.
- Current baseline: 0 errors and 82 warnings across 42 files.
- Phase 2.1 fixed the dynamic HTML tag parser errors and the `snippets/facet-block.liquid` `details`/`div` mismatch.
- Phase 2.2 fixed Shopify upload validation by converting JSON `display_id` settings from boolean `false` to empty strings.
- Phase 2.3 fixed the `StickyHeader` compiled script syntax error in `sections/header.liquid`.
- Phase 3.1 reduced `assets/main.js` obfuscation while keeping Theme Check unchanged.
- Remaining warnings are non-blocking cleanup items.

## Fixed Errors

| File | Line | Check | Next action |
| --- | ---: | --- | --- |
| `blocks/cart-drawer_items.liquid` | 101 | `LiquidHTMLSyntaxError` | Fixed. |
| `blocks/product_bundle-offer.liquid` | 44 | `LiquidHTMLSyntaxError` | Fixed. |
| `blocks/product_sticky-atc.liquid` | 193 | `LiquidHTMLSyntaxError` | Fixed. |
| `blocks/review-avatars.liquid` | 21 | `LiquidHTMLSyntaxError` | Fixed. |
| `sections/announcement-bar.liquid` | 56 | `LiquidHTMLSyntaxError` | Fixed. |
| `sections/header.liquid` | 223 | `LiquidHTMLSyntaxError` | Fixed. |
| `sections/logo-list.liquid` | 82 | `LiquidHTMLSyntaxError` | Fixed. |
| `sections/results.liquid` | 186 | `LiquidHTMLSyntaxError` | Fixed. |
| `snippets/bundle-offer.liquid` | 41 | `LiquidHTMLSyntaxError` | Fixed. |
| `snippets/facet-block.liquid` | 186 | `LiquidHTMLSyntaxError` | Fixed. |
| `snippets/header-logo.liquid` | 10 | `LiquidHTMLSyntaxError` | Fixed. |
| `snippets/review-avatars.liquid` | 21 | `LiquidHTMLSyntaxError` | Fixed. |
| `snippets/upsell-block.liquid` | 34 | `LiquidHTMLSyntaxError` | Fixed. |

## Warning Groups

- Remote assets for fonts, flags, video/image URLs, Lottie CDN, and 17Track.
- Variable naming warnings such as `currentVariant`, `scaleX`, `scaleY`, `anchorId`, and `moduloResult`.
- Unused assigns in several product/cart/media blocks.
- Undefined object warnings inherited from the imported theme.
- Deprecated default fonts in `config/settings_schema.json`.
- Unclosed HTML warnings in bundle offer title-link branches remain warnings, not parser errors.
