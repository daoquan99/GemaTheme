# Phase 2 Plan: Theme Check Cleanup And JS Rewrite Prep

## Summary

Goal: make the imported Shopify theme structurally clean before rewriting `assets/main.js`.

Current baseline:

- `npm run check` passes.
- Shopify Theme Check has 0 errors and 82 warnings after Phase 2.1.
- Remaining Theme Check warnings are documented in `docs/theme-check-baseline.md`.
- `assets/main.js` is still imported obfuscated code with 252 escape sequences and 6517 obfuscated identifiers.

## Phase 2.1: Fix Theme Check Errors

Status: complete. Shopify Theme Check now reports 0 errors.

Original priority: reduce Shopify Theme Check errors to zero before deeper JavaScript rewrite work.

Main error pattern:

```liquid
<{% if condition %}a{% else %}div{% endif %}>
```

Theme Check cannot parse dynamic HTML tag names. Refactor these into explicit Liquid branches while preserving output behavior.

Files to fix first:

- `blocks/cart-drawer_items.liquid`
- `blocks/product_bundle-offer.liquid`
- `blocks/product_sticky-atc.liquid`
- `blocks/review-avatars.liquid`
- `sections/announcement-bar.liquid`
- `sections/header.liquid`
- `sections/logo-list.liquid`
- `sections/results.liquid`
- `snippets/bundle-offer.liquid`
- `snippets/facet-block.liquid`
- `snippets/header-logo.liquid`
- `snippets/review-avatars.liquid`
- `snippets/upsell-block.liquid`

Implementation rules:

- Do not remove behavior to satisfy Theme Check.
- Preserve all classes, IDs, data attributes, ARIA attributes, hrefs, and custom element names.
- Prefer explicit `if/else` branches over dynamic tag construction.
- Keep each file change focused and rerun validation after each small group.
- For `snippets/facet-block.liquid`, fix the `details`/`div` branch structure so every branch opens and closes matching tags.

Acceptance:

- Done: `npm run check` passes.
- Done: `shopify theme check` reports 0 errors.
- Done: remaining warnings are documented and can be handled later.

## Phase 2.2: Theme Smoke Test

Status: complete for upload and basic route smoke test.

After Theme Check errors are gone, run the theme locally.

Command:

```powershell
shopify theme dev
```

Smoke test pages:

- Home page
- Product page
- Collection page
- Cart page
- Search page
- Account/login page if customer accounts are enabled

Smoke test interactions:

- Header navigation opens/closes.
- Header drawer works on mobile.
- Cart drawer opens/closes.
- Add to cart works.
- Quantity selector works.
- Variant picker updates product selection.
- Product media/gallery opens and changes media.
- Quick add does not throw console errors.
- Search/predictive search does not throw console errors.

Acceptance:

- Done: Shopify upload succeeds after converting JSON `display_id` settings from boolean `false` to empty strings.
- Done: `theme dev` preview starts on `http://127.0.0.1:9293`.
- Done: `/`, `/collections`, `/cart`, `/search`, and `/products` returned HTTP 200 in the local preview.
- No fatal Liquid render errors.
- No blocking JavaScript console errors on the smoke pages.
- Visual layout is usable enough to proceed to JS rewrite.

## Phase 2.3: Browser Interaction Smoke Test

Status: complete.

Runtime:

- `shopify theme dev --port 9293 --no-color --live-reload off`
- Browser automation used temporary Playwright from outside the repo and system Chrome.
- Product used for PDP smoke: `/products/selling-plans-ski-wax`.

Passed checks:

- Home page renders with HTTP 200.
- Header drawer opens on mobile.
- Search modal opens and accepts a query.
- Header cart entry opens the cart page.
- Product page renders product forms.
- Quantity selector changes selected quantity.
- Variant selector changes variant.
- Product media/gallery accepts a thumbnail/button click.
- Add-to-cart increases cart item count from 0 to 1.
- Cart quantity plus increases item count from 1 to 2.
- No page-level JavaScript errors after fixing `sections/header.liquid`.

Non-theme preview noise observed and ignored:

- Shopify analytics `api/collect` CORS errors in local preview.
- `shop.app` iframe CSP/403 errors.
- `favicon.ico` 404.

Fix applied during this phase:

- Removed a stray comma in the `StickyHeader` scroll handler inside `sections/header.liquid`, which compiled to `compiled_assets/scripts.js` and caused `SyntaxError: Unexpected token ','`.

## Phase 3 Prep: `main.js` Rewrite

Do not start the full rewrite until Phase 2.1 is complete.

Rewrite policy:

- Treat imported `assets/main.js` as behavior reference only.
- Use source `D:\Projects\ThemeTemplates\main.clean.js.txt` only for understanding behavior.
- Final code should be readable, named, and modular.
- Do not blindly decode `\x22`, `\x20`, or `\x27`.

Suggested rewrite order:

1. Cart drawer and cart updates.
2. Variant picker and product form.
3. Quantity selectors.
4. Product media gallery and modals.
5. Predictive search and search interactions.
6. Localization, country list, and RTL behavior.
7. Sticky add-to-cart, upsells, countdowns, tickers, and review widgets.

Verification for each JS slice:

```powershell
npm run check:js
npm run check:special-js
npm run check
```

Manual verification should cover the affected storefront interaction before moving to the next slice.

## Commands

Use these from the theme root:

```powershell
npm run audit
npm run check
shopify theme check
shopify theme dev
```

## Notes

- Keep `docs/theme-check-baseline.md` updated after each Theme Check cleanup pass.
- Do not copy deobfuscation artifacts into production theme folders.
- Do not copy secrets or local Claude/Codex credentials into the repo.
- Prefer small commits by phase once the user asks to commit.
