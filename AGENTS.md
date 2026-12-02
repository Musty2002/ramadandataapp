# Project architecture

- Use the shared RGC response parser for plan imports and cost refreshes so both accept the provider's current `status` and legacy `success` flags and reject failures consistently.
- Use the RGC category helper for both category discovery and plan filtering so configured grouping applies consistently and new provider categories appear without code changes.
