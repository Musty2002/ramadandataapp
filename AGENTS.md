# Project architecture

- Use the shared RGC response parser for plan imports and cost refreshes so both accept the provider's current `status` and legacy `success` flags and reject failures consistently.
- Treat every distinct RGC plan category label (network word removed) as its own admin import category, never merging types, so new provider categories appear without code changes.
