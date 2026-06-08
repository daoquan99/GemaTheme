# Theme Check Baseline

Generated during Phase 1 after the local JSON, Liquid schema, and JavaScript syntax checks passed.

## Summary

- Shopify Theme Check still fails.
- Remaining baseline: 13 errors and about 57 warnings.
- The fixed Phase 1 errors were parser-blocking external scripts and the invalid `templates` property in `sections/email-signup-banner.liquid`.
- Most remaining errors are Liquid parser limitations around dynamic HTML tag names like `<{% if ... %}a{% else %}div{% endif %}>`.

## Remaining Errors

| File | Line | Check | Next action |
| --- | ---: | --- | --- |
| `blocks/cart-drawer_items.liquid` | 101 | `LiquidHTMLSyntaxError` | Refactor dynamic title tag into explicit `if/else` markup. |
| `blocks/product_bundle-offer.liquid` | 44 | `LiquidHTMLSyntaxError` | Refactor dynamic custom element opening tag. |
| `blocks/product_sticky-atc.liquid` | 193 | `LiquidHTMLSyntaxError` | Refactor dynamic closing tag for secondary variant selector. |
| `blocks/review-avatars.liquid` | 21 | `LiquidHTMLSyntaxError` | Refactor dynamic `a/div` wrapper. |
| `sections/announcement-bar.liquid` | 56 | `LiquidHTMLSyntaxError` | Refactor dynamic section wrapper tag. |
| `sections/header.liquid` | 223 | `LiquidHTMLSyntaxError` | Refactor dynamic header wrapper tag. |
| `sections/logo-list.liquid` | 82 | `LiquidHTMLSyntaxError` | Refactor dynamic link/container tag. |
| `sections/results.liquid` | 186 | `LiquidHTMLSyntaxError` | Refactor dynamic result wrapper tag. |
| `snippets/bundle-offer.liquid` | 41 | `LiquidHTMLSyntaxError` | Refactor dynamic custom element opening tag. |
| `snippets/facet-block.liquid` | 186 | `LiquidHTMLSyntaxError` | Normalize `details`/`div` branching so tags close in one branch. |
| `snippets/header-logo.liquid` | 10 | `LiquidHTMLSyntaxError` | Refactor dynamic `a/div` logo wrapper. |
| `snippets/review-avatars.liquid` | 21 | `LiquidHTMLSyntaxError` | Refactor dynamic `a/div` wrapper. |
| `snippets/upsell-block.liquid` | 34 | `LiquidHTMLSyntaxError` | Refactor dynamic `product-recommendations/div` wrapper. |

## Warning Groups

- Remote assets for fonts, flags, video/image URLs, Lottie CDN, and 17Track.
- Variable naming warnings such as `currentVariant`, `scaleX`, `scaleY`, `anchorId`, and `moduloResult`.
- Unused assigns in several product/cart/media blocks.
- Undefined object warnings inherited from the imported theme.
- Deprecated default fonts in `config/settings_schema.json`.
