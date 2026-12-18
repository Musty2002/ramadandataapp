# Project architecture

- Use the shared RGC response parser for plan imports and cost refreshes so both accept the provider's current `status` and legacy `success` flags and reject failures consistently.
- Use the RGC category helper for both category discovery and plan filtering so configured grouping applies consistently and new provider categories appear without code changes.
- Import brand logo files from `src/assets` as bundled images, never as CDN asset pointers: the phone app ships its files inside the package and has no server to resolve asset URLs.
- Credit incoming bank transfers only through the `credit_wallet_deposit` database function, then `_shared/deposit-effects.ts`, so a repeated provider alert can never credit a wallet twice and every provider triggers the same notifications and referral bonus.
- Verify the provider signature in every payment webhook before reading its body; keep parsing and signature checks in a `_shared` module with tests.
- Show pop-up images through `src/lib/popupImages.ts`: the bucket is private because the workspace blocks public buckets.
- The phone app loads the hosted web build through `server.url` in `capacitor.config.ts`; keep `public/offline.html` self-contained (no bundler imports, plain ES5) because it is the only page shipped for the no-connection case, and remember new native plugins still need a store release.
- Write `wallets` and `transactions` only with the service-role client or a `SECURITY DEFINER` database function: users have no insert/update policy on them, so a signed-in user can never edit a balance or forge a purchase record.
- Credit data cashback only through `credit_data_cashback` (amount from `_shared/cashback.ts`, saved on the purchase record), called wherever a data purchase becomes completed, so it is paid once whether delivery is instant or confirmed by webhook.
- Give providers the delivery-confirmation address from `_shared/webhook-token.ts` (`confirmationUrl`), never the bare `data-webhook` URL: the function refuses any call whose token does not match the purchase reference, so nobody can fail or complete someone's purchase by guessing its reference.
- Reserve Paga accounts only through `ensurePagaAccount` in `_shared/paga-account.ts`, so the user's own request, the sign-up trigger and the admin backfill apply the same skip rules and reference.
- Create PalmPay accounts only through `ensurePalmpayAccount` in `_shared/palmpay-account.ts` (mirrors `ensurePagaAccount`), so the user's request and support retries send the same cleaned phone/email and report the provider's own refusal reason.
- Record every Aspfiy alert and its outcome in `payment_webhook_events` (payload omitted when the signature fails), so an uncredited deposit can be traced without relying on function logs.
- Frontend rules are tested with Vitest 3 (`bunx vitest run`, Vite 5 compatible); backend `_shared` helpers keep their Bun tests.

