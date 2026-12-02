# Project architecture

- Use the shared RGC response parser for plan imports and cost refreshes so both accept the provider's current `status` and legacy `success` flags and reject failures consistently.