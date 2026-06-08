# JavaScript Rewrite Agent

Use this guide for rewriting the imported `assets/main.js`.

## Source Policy

- `assets/main.js` is currently imported from the source theme and remains obfuscated.
- `main.clean.js.txt` from the source project is a behavior reference only.
- Final JS should be readable modules with stable names and small public surfaces.

## Rewrite Order

1. Cart drawer and cart updates.
2. Variant picker and product form.
3. Quantity selectors.
4. Product media gallery and modal behavior.
5. Predictive search and search interactions.
6. Localization, country list, and RTL behavior.
7. Sticky add-to-cart, upsells, countdowns, tickers, and review widgets.

## Escape Sequence Rules

- `\x22` means a double quote character.
- `\x20` means a space character.
- Decode escapes only inside string literals where the behavior remains identical.
- Do not blindly decode every escape sequence.
- After each rewrite slice, run `npm run check:js` and browser smoke tests.
