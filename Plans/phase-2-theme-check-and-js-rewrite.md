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

Status: Phase 3.1 complete.

Do not start the full rewrite until Phase 2 smoke testing is complete.

Rewrite policy:

- Treat imported `assets/main.js` as behavior reference only.
- Use source `D:\Projects\ThemeTemplates\main.clean.js.txt` only for understanding behavior.
- Final code should be readable, named, and modular.
- Do not blindly decode `\x22`, `\x20`, or `\x27`.

## Phase 3.1: Hybrid `main.js` Scaffold

Status: complete.

What changed:

- Rebuilt `assets/main.js` from the current decoder helper plus `D:\Projects\ThemeTemplates\main.clean.js.txt`.
- Kept the decoder helper because the clean source still calls `a0_0x5cI9e6f`, `a0_0x23f2`, and related obfuscated identifiers in several constructors/methods.
- This is not the final rewrite. It is a safer intermediate state with more readable custom element registration and less obfuscated body code.

Metrics:

- `assets/main.js` size: 196192 bytes -> 154214 bytes.
- Audit `obfuscatedIds`: 6517 -> 3139.
- Escape sequences remain: 252 (`\x22:147`, `\x20:97`, `\x27:8`) because the decoder table is still present.
- Custom element definitions are now readable for 29 tags, including `cart-items`, `cart-drawer`, `product-form`, `quantity-input`, `variant-selects`, and `card-variant-selects`.

Verification:

- `npm run check` passes.
- `shopify theme check -o json --no-color` remains 0 errors and 82 warnings.
- Browser interaction smoke test passes on `/products/selling-plans-ski-wax`.

## Phase 3.2: Remove Decoder Dependencies By Slice

Next priority: remove remaining decoder calls and `\x` escapes without changing behavior.

Order:

1. Complete: cart primitives: `CartRemoveButton`, `CartItems`, `CartDrawer`, `CartDrawerItems`, `cart-note`.
2. Complete: product purchase flow: `ProductForm`, `ProductInfo`, `QuantityInput`.
3. Complete: variant flow: `VariantSelects`, `SecondaryVariantSelect`, `CardVariantSelects`.
4. Complete: upsells and bundle flows: `QuantityBreaks`, `QuantityGifts`, `BundleDeals`, `MainBundleOffer`, cart upsells/gifts.
5. Complete: lower-risk widgets: `SearchForm`, `PredictiveSearch`, `DynamicDates`, `ClickableDiscount`, `PromoPopup`, videos, comparison slider.

### Phase 3.2 Cart Slice Result

Status: complete.

Rewritten:

- Pub/sub helpers used by cart and product components.
- `CartRemoveButton` remove and clear-cart behavior.
- `CartItems` section rendering, quantity updates, loading states, live regions, and cart clearing.
- `cart-note` and cart discount handlers.
- `CartDrawer`, `CartDrawerItems`, and `fixParsedHtml`.

Decoder audit:

- Cart slice decoder calls: 0.
- Cart slice obfuscated identifiers: 0.
- Cart slice `\x` escapes: 0.
- Whole `assets/main.js` size: 154214 bytes -> 152024 bytes.
- Whole-file audit `obfuscatedIds`: 3139 -> 2537.
- Whole-file escapes: 252 -> 243 (`\x22:141`, `\x20:94`, `\x27:8`).
- The shared decoder remains because later product, variant, bundle, and widget slices still use it.

Verification:

- `npm run check` passes.
- `shopify theme check -o json --no-color`: 0 errors, 82 warnings.
- Storefront routes `/`, `/products/selling-plans-ski-wax`, and `/cart`: HTTP 200.
- Product add-to-cart: HTTP 200, cart item count becomes 1.
- Cart drawer opens and renders one item.
- Quantity update: HTTP 200, quantity changes from 1 to 2.
- Remove action: `/cart/clear` HTTP 200, cart item count becomes 0.
- Browser smoke reported no internal page errors or console errors.

### Phase 3.2 Product Purchase Slice Result

Status: complete.

Rewritten:

- `ProductForm` initialization, loading state, cart response handling, and error rendering.
- Batch line-item generation for quantity breaks, bundle deals, gifts, upsells, custom fields, selling plans, and app properties.
- Batch inputs are now created through DOM APIs instead of escaped HTML strings.
- `ProductInfo` quantity boundary calculation and quantity-rule refresh behavior.
- `QuantityInput` increment/decrement behavior and quantity-rule button states.
- Fixed the Simple Bundles property loop using an undefined `input` variable.
- Removed the temporary `REF ===` console output.

Decoder audit:

- Product purchase slice decoder calls: 0.
- Product purchase slice obfuscated identifiers: 0.
- Product purchase slice `\x` escapes: 0.
- Whole `assets/main.js` size: 152024 bytes -> 149990 bytes.
- Whole-file audit `obfuscatedIds`: 2537 -> 2183.
- Whole-file escapes: 243 -> 199 (`\x22:111`, `\x20:80`, `\x27:8`).

Verification:

- `npm run check` passes.
- `shopify theme check -o json --no-color`: 0 errors, 82 warnings.
- Quantity-break batch add sends one generated line item with quantity 2.
- Shopify cart returns HTTP 200 with item quantity 2.
- Clicking the nested plus icon in `QuantityInput` updates drawer quantity from 2 to 3.
- Invalid variant test returns HTTP 422, displays `Cannot find variant`, and clears the loading state.
- `ProductInfo` quantity rules correctly recalculate min/max from cart quantity and refreshed section HTML.
- Browser smoke reported no unexpected page errors or console errors.

### Phase 3.2 Variant Flow Slice Result

Status: complete.

Rewritten:

- `VariantSelects` option resolution, availability states, media selection, URL/share updates, form ID synchronization, pickup availability, and section rendering.
- Primary and sticky variant picker synchronization through `SecondaryVariantSelect` and `SecondaryVariantSelectSeparate`.
- Product price, sticky price/image, SKU, inventory, custom labels, quantity-break pricing, and add-button refresh handling.
- `CardVariantSelects` form ID, product image `src`/`srcset`, quick-add URL, and availability handling.
- Added null guards around optional product media, SKU, inventory, and source-section elements.
- Added fetch error reporting without removing the existing section-rendering behavior.

Decoder audit:

- Variant flow slice decoder calls: 0.
- Variant flow slice obfuscated identifiers: 0.
- Variant flow slice `\x` escapes: 0.
- Whole `assets/main.js` size: 149990 bytes -> 147985 bytes.
- Whole-file audit `obfuscatedIds`: 2183 -> 1755.
- Whole-file escapes: 199 -> 187 (`\x22:105`, `\x20:74`, `\x27:8`).

Verification:

- `npm run check` passes.
- `npm run audit` passes.
- `shopify theme check -o json --no-color`: 0 errors, 82 warnings.
- On `/products/the-complete-snowboard`, selecting `Dawn` updates the URL, current variant, product form ID, and sticky picker.
- Selecting `Powder` from the sticky picker updates the primary checked option, URL, and product form ID.
- Adding `Powder` returns HTTP 200 and creates one cart item with variant ID `49016287002947`.
- The current collection configuration does not render `card-variant-selects`, so a browser DOM smoke test verified card variant ID, image `src`/`srcset`, quick-add URL, and enabled add button.
- Browser smoke reported no unexpected page errors.

### Phase 3.2 Upsells And Bundle Slice Result

Status: complete.

Rewritten:

- `BundleDeals` checkbox state, variant resolution, grouped line items, product media, item pricing, and total pricing.
- `QuantityBreaks` selected quantities, per-unit variant IDs, variant price placeholders, product media updates, and gift synchronization.
- Shared `updateVariantStatuses` and `findAvailableVariant` helpers, including safe handling for option values containing special characters.
- `QuantityGifts` threshold initialization and unlocked gift line-item tracking.
- `ProductInfoUpsell`, `CartDrawerUpsell`, and `CartDrawerGift` selection, variant, price, image, add/remove, and cart reconciliation behavior.
- `MainBundleOffer`, `displayPrices`, and `formatMoney` total-price handling.
- Fixed `QuantityGifts` looking for `Quantity-Form--<section>` while Liquid renders `Quantity-Form-<section>`.
- Removed the temporary `Running findAvailableVariant` console output.

Decoder audit:

- Upsells and bundle slice decoder calls: 0.
- Upsells and bundle slice obfuscated identifiers: 0.
- Upsells and bundle slice `\x` escapes: 0.
- Whole `assets/main.js` size: 147985 bytes -> 145861 bytes.
- Whole-file audit `obfuscatedIds`: 1755 -> 960.
- Whole-file escapes: 187 -> 160 (`\x22:90`, `\x20:62`, `\x27:8`).

Verification:

- `npm run check` passes.
- `npm run audit` passes.
- `shopify theme check -o json --no-color`: 0 errors, 82 warnings.
- Real quantity-break flow selected quantity 2 with separate `Ice` and `Dawn` variants.
- Add-to-cart returned HTTP 200 and created two correct cart line items with quantity 1 each.
- Synthetic browser tests verified bundle item prices, total prices, checkbox removal, grouped `formVariants`, and variant image updates.
- Quantity gifts initialized from the corrected quantity-selector ID and unlocked the expected gift IDs at thresholds 2 and 3.
- Main bundle variant changes updated item ID, item price, compare price, and aggregate bundle totals.
- Cart upsell/gift tests verified add/remove dispatch, variant ID synchronization, and reconciliation state.
- Variant fallback changed an option containing a double quote without selector errors.
- Browser smoke reported no unexpected page errors.

### Phase 3.2 Lower-Risk Widgets Slice Result

Status: complete.

Rewritten:

- `SearchForm` and `PredictiveSearch` reset, keyboard navigation, live-region, caching, abort, and section-rendering behavior.
- Shared focus/media helpers: `getFocusableElements`, details summary accessibility, `trapFocus`, `removeTrapFocus`, `onKeyUpEscape`, `pauseAllMedia`, `debounce`, `fetchConfig`, date helpers, and Shopify country/province helpers.
- `InternalVideo` play/pause, mute, spinner, timeline seeking, drag/touch seeking, autoplay intersection loading, and external source cleanup.
- `ComparisonSlider`, `PromoPopup`, `SectionsGroup`, `ClickableDiscount`, `DynamicDates`, `StickyAtc`, `CustomProductField`, and `playMedia`.
- Removed the shared decoder table and boolean alias after all runtime references were replaced.

Decoder audit:

- Lower-risk widget slice decoder calls: 0.
- Lower-risk widget slice obfuscated identifiers: 0.
- Lower-risk widget slice `\x` escapes: 0.
- Whole `assets/main.js` size: 145861 bytes -> 124085 bytes.
- Whole-file audit `obfuscatedIds`: 960 -> 0.
- Whole-file escapes: 160 -> 0.

Verification:

- `npm run check:js` passes.
- `npm run check:special-js` passes; `assets/main.js`: `escapes=0`, `obfuscatedIds=0`.
- `npm run check` passes.
- `npm run audit` passes.
- `shopify theme check --fail-level error --no-color`: 0 errors, 82 warnings.
- `shopify theme dev` preview runs on `http://127.0.0.1:9293`.
- HTTP smoke passes for `/`, `/products/selling-plans-ski-wax`, `/products/the-complete-snowboard`, `/cart`, and `/search`.
- Browser smoke verified lower-risk custom elements are defined, predictive search opens/results for `snow`, product dynamic dates have no placeholders, sticky ATC exists, and no unexpected page/console errors were seen.

Phase 3.2 result: complete. `assets/main.js` no longer depends on the decoder helper.

Acceptance for each slice:

- Decoder references inside the slice are replaced with readable strings/method names.
- No behavior removal just to simplify code.
- `npm run check` passes.
- Browser smoke for the affected workflow passes before moving to the next slice.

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

## Phase 4: `facets.js` And `secondary.js` Cleanup

Status: `assets/facets.js` complete; `assets/secondary.js` rewrite-by-slice complete.

Current audit:

- `assets/facets.js` before cleanup: `bytes=19229`, one unique non-ASCII character, `escapes=0`, `obfuscatedIds=0`.
- `assets/facets.js` result: `bytes=18040`, `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.
- `assets/facets.js` non-ASCII occurrences were both comment apostrophes: line 283 `aren't` text used U+2019, and line 374 `we're` text used U+2019.
- `assets/secondary.js`: `bytes=101794`, one unique non-ASCII character, `escapes=0`, `obfuscatedIds=0`.
- `assets/secondary.js` non-ASCII occurrence is the loading text ellipsis U+2026 on the minified line 1 near the Splide pagination/rendering code.
- `assets/secondary.js` scaffold result: `bytes=155965`, 4399 lines, `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.
- `assets/secondary.js` rewrite result: `bytes=170398`, `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.
- Neither file currently has decoder calls, `\x` escapes, or obfuscated identifier audit hits. The remaining intentionally minified code in `secondary.js` is the bundled Splide vendor block.

Scope rules:

- Do not touch `assets/main.js` unless a shared runtime contract is proven broken.
- Do not wholesale-copy from `D:\Projects\ThemeTemplates`; use it only as reference input.
- Keep `tnc-chekcbox` as-is unless all Liquid, CSS, and JS references are intentionally migrated together. The typo is part of the current public custom element contract.
- Preserve custom element tag names and load order while rewriting `secondary.js`.

### Phase 4.1: ASCII And Audit Baseline

1. Replace the two curly apostrophes in `assets/facets.js` comments with ASCII apostrophes.
2. Replace the single ellipsis character in `assets/secondary.js` with ASCII `...`.
3. Run `node --check assets/facets.js`.
4. Run `node --check assets/secondary.js`.
5. Run `npm run check:special-js` and confirm both files report `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.

### Phase 4.2: `facets.js` Focused Cleanup

Target runtime elements:

- `facet-filters-form` / `FacetFiltersForm`.
- `price-range` / `PriceRange`.
- `facet-remove` / `FacetRemove`.

Work:

1. Remove the old commented-out `PriceRange` implementation after confirming the live `PriceRange` block is the only runtime definition.
2. Review null-safety around collection/search filter containers: `ProductGridContainer`, `ProductCount`, `FacetFiltersFormMobile`, and `menu-drawer`.
3. Keep filter URL generation and browser history behavior unchanged.
4. Keep price slider pointer, keyboard, and form-submit behavior unchanged.

Browser smoke:

- Collection page: sort or filter updates product grid and count without full reload.
- Collection page: price slider pointer and keyboard controls update min/max inputs and trigger filtering.
- Collection page: active facet removal updates the grid and re-enables facet buttons.
- Search page: filter flow still works with `sections/main-search.liquid`.
- Back/forward navigation restores previous facet search params.
- Mobile drawer filter path still calls `menu-drawer.bindEvents()` when the drawer exists.

### Phase 4.2 `facets.js` Result

Status: complete.

Changed:

- Replaced the two curly apostrophes in comments with ASCII apostrophes.
- Removed the old commented-out `PriceRange` implementation.
- Confirmed runtime custom elements are unchanged and defined once: `facet-filters-form`, `price-range`, and `facet-remove`.

Verification:

- `node --check assets/facets.js` passes.
- `npm run check:special-js` passes; `assets/facets.js`: `bytes=18040`, `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.
- `npm run check:js` passes.
- `npm run check` passes.
- `npm run audit` passes.
- `shopify theme check --fail-level error --no-color`: 0 errors, 82 warnings.
- HTTP smoke: `/collections/all` and `/search?q=snow` return HTTP 200 and render `facet-filters-form` plus `price-range`.
- Browser smoke on `/collections/all`: `PriceRange` keyboard interaction updates `filter.v.price.lte`, product count changes from 13 products to 12 of 13 products, `FacetRemove` clears the price filter, and product count returns to 13 products.
- Browser smoke on `/search?q=snow`: `PriceRange` keyboard interaction updates `filter.v.price.lte`, result count changes from 12 results to 11 results, `FacetRemove` clears the price filter, and result count returns to 12 results.
- No unexpected internal page errors or console errors were seen in browser smoke.

### Phase 4.3: `secondary.js` Readability Scaffold

`secondary.js` currently registers 31 custom elements in one minified line. First pass should make it readable without behavioral edits:

- `product-recommendations`
- `menu-drawer`
- `header-drawer`
- `products-mega-menu`
- `modal-dialog`
- `modal-opener`
- `deferred-media`
- `copy-button`
- `slider-component`
- `countdown-timer`
- `slideshow-component`
- `splide-component`
- `details-disclosure`
- `header-menu`
- `details-modal`
- `hotspot-button`
- `parallax-hero`
- `content-tabs`
- `insta-stories`
- `tnc-chekcbox`
- `contact-form`
- `popup-copy-button`
- `page-scroll-progress`
- `date-countdown-timer`
- `localization-form`
- `results-container`
- `guma-timeline`
- `timeline-slider`
- `json-animation`
- `sticky-group-manager`
- `sticky-announcement`

Acceptance for the scaffold:

- The custom element registration list is unchanged.
- `node --check assets/secondary.js` passes after formatting.
- No behavior edits are mixed into the formatting-only diff except the ASCII ellipsis replacement from Phase 4.1.

### Phase 4.3 `secondary.js` Scaffold Result

Status: complete.

Changed:

- Replaced the single U+2026 ellipsis in the Splide loading text with ASCII `...`.
- Ran a formatting-only scaffold pass with Prettier so `assets/secondary.js` is no longer one minified line.
- Preserved all 31 custom element registrations and tag names, including the existing `tnc-chekcbox` tag contract.

Verification:

- `node --check assets/secondary.js` passes.
- `npm run check:special-js` passes; `assets/secondary.js`: `bytes=155965`, `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.
- `npm run check` passes.
- `npm run audit` passes.
- `shopify theme check --fail-level error --no-color`: 0 errors, 82 warnings.
- HTTP smoke: `/` and `/products/selling-plans-ski-wax` return HTTP 200 and load `secondary.js`.
- Browser smoke on `/`, `/products/selling-plans-ski-wax`, `/collections/all`, `/search?q=snow`, and `/pages/contact` verified all 31 custom elements are defined, route-local `secondary.js` elements initialize, header drawer opens/closes, slider controls can be clicked, and no unexpected internal page/console errors were seen.

### Phase 4.4: `secondary.js` Rewrite By Slice

Suggested order:

1. Core/header/modals: `focusVisiblePolyfill`, `ProductRecommendations`, `MenuDrawer`, `HeaderDrawer`, `ProductsMegaMenu`, `DetailsDisclosure`, `HeaderMenu`, `DetailsModal`, `ModalDialog`, `ModalOpener`, `DeferredMedia`.
2. Sliders/media: `SliderComponent`, `SlideshowComponent`, `SplideComponent`, `HotspotButton`, `ParallaxHero`, `ContentTabs`, `InstaStories`, `JsonAnimation`.
3. Forms/localization/copy/progress/timers: `CopyButton`, `PopupCopyButton`, `CountdownTimer`, `DateCountdownTimer`, `ContactForm`, `TncCheckbox`, `LocalizationForm`, `PageScrollProgress`.
4. Landing/section widgets: `ResultsContainer`, `GumaTimeline`, `TimelineSlider`, `StickyGroupManager`, `StickyAnnouncement`.

Verification for each slice:

```powershell
node --check assets/secondary.js
npm run check:js
npm run check:special-js
npm run check
```

Browser smoke for the full `secondary.js` pass:

- Header drawer opens/closes, submenu navigation works, and focus trap is released.
- Announcement bar/sticky group keeps the header and announcement offsets stable while scrolling.
- Slider/slideshow/splide sections initialize and arrow/dot controls work on a page where those sections render.
- Product recommendations fetch/render on a product page.
- Collage or media modal opens, loads deferred media, and closes cleanly.
- Contact page `contact-form` and `tnc-chekcbox` validation still gate submit behavior.
- Countdown/date countdown renders numeric values.
- Timeline/results/json-animation widgets initialize on pages where configured.
- No unexpected browser page errors or console errors.

### Phase 4.4 `secondary.js` Slice Results

Status: complete.

Completed slices:

- Core/header/modal readability rewrite: `focusVisiblePolyfill`, `ProductRecommendations`, `MenuDrawer`, `HeaderDrawer`, `ProductsMegaMenu`, `ModalDialog`, `ModalOpener`, `DeferredMedia`, `CopyButton`, `DetailsDisclosure`, `HeaderMenu`, and `DetailsModal`.
- Slider/media readability rewrite: `SliderComponent`, `CountdownTimer`, `SlideshowComponent`, `SplideComponent`, `HotspotButton`, `ParallaxHero`, `ContentTabs`, `InstaStories`, and `JsonAnimation`.
- Forms/localization/timers/results readability rewrite: `TncCheckbox`, `ContactForm`, `PopupCopyButton`, `PageScrollProgress`, `DateCountdownTimer`, `LocalizationForm`, and `ResultsContainer`.
- Section wrapper readability rewrite: `GumaTimeline`, `TimelineSlider`, `StickyGroupManager`, and `StickyAnnouncement`.

Behavior notes:

- Preserved all public custom element tag names, including the existing `tnc-chekcbox` typo contract.
- Left the bundled Splide library internals untouched as vendor code.
- Removed the risky slider artifact that blanked `document.body.innerHTML` when fewer than two `[data-defer]` nodes existed.
- Fixed `ContactForm` submit validation to reference `this.tnc` instead of an undeclared `tnc` variable.
- Moved `customElements.define("slideshow-component", SlideshowComponent)` out of the Splide IIFE boundary for readability without changing the tag name or load order relative to the class.
- Stored sticky group media-query and intersection observers so `disconnectedCallback` can clean up the exact handlers it registered.
- Removed leftover `GumaTimeline` debug logging.
- Added `GumaTimeline` cleanup for the timeline marker resize listener and pending active-content timer.

Verification:

- `node --check assets/secondary.js` passes after each edited slice.
- `npm run check:special-js` passes; `assets/secondary.js`: `bytes=170398`, `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.
- `npm run check` passes.
- `npm run audit` passes.
- HTTP smoke: `/`, `/products/selling-plans-ski-wax`, `/collections/all`, `/search?q=snow`, and `/pages/contact` return HTTP 200.
- Browser smoke on `/`, `/products/selling-plans-ski-wax`, `/collections/all`, `/search?q=snow`, and `/pages/contact` verified `secondary.js` loads, all 31 custom element definitions exist, route-local `secondary.js` elements initialize, header drawer opens/closes, `slider-component` next control can be clicked, and `contact-form` blocks empty required submit without internal page/console errors. External Shopify analytics/Shop Pay console noise was filtered.
- Browser smoke after the sticky/json slice verified `secondary.js` loads on the same five routes, all 31 custom element definitions exist, sticky group sets `--sticky-group-height`, scrolling applies sticky state, header drawer opens/closes, and no internal page/console errors occur. External Shopify analytics/Shop Pay console noise was filtered.
- Synthetic browser smoke after the final `InstaStories` and `GumaTimeline` rewrite verified both custom element definitions, story open/next/close behavior, and timeline accordion activation without internal page/console errors.
- `shopify theme check --fail-level error --no-color`: 0 errors, 82 warnings.

Final Phase 4 acceptance:

- `assets/facets.js`: `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.
- `assets/secondary.js`: `nonAscii=0`, `escapes=0`, `obfuscatedIds=0`.
- `assets/secondary.js` is no longer a single minified line.
- `npm run check`, `npm run audit`, and `shopify theme check --fail-level error --no-color` pass.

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
