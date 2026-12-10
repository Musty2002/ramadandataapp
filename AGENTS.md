# Project architecture

- Use the shared RGC response parser for plan imports and cost refreshes so both accept the provider's current `status` and legacy `success` flags and reject failures consistently.
- Use the RGC category helper for both category discovery and plan filtering so configured grouping applies consistently and new provider categories appear without code changes.
- Import brand logo files from `src/assets` as bundled images, never as CDN asset pointers: the phone app ships its files inside the package and has no server to resolve asset URLs.
- Credit incoming bank transfers only through the `credit_wallet_deposit` database function, then `_shared/deposit-effects.ts`, so a repeated provider alert can never credit a wallet twice and every provider triggers the same notifications and referral bonus.
- Verify the provider signature in every payment webhook before reading its body; keep parsing and signature checks in a `_shared` module with tests.
- Show pop-up images through `src/lib/popupImages.ts`: the bucket is private because the workspace blocks public buckets.
- The phone app loads the hosted web build through `server.url` in `capacitor.config.ts`; keep `public/offline.html` self-contained (no bundler imports, plain ES5) because it is the only page shipped for the no-connection case, and remember new native plugins still need a store release.
