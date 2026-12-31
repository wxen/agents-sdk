# Changelog

## Unreleased

- Offer a [single new read](docs/integration.md#one-fresh-read-for-two-new-proposals) for two identical proposals immediately following an eligible observation. The host opts in with the earlier call ID. The default repeat limit and the C ABI are unchanged.

- Mark [earlier turns that must stay whole](docs/integration.md#keep-an-earlier-turn-whole) with `whole_turn_indices` during preparation. Omitted attachments can no longer supply stale automatic excerpts when the host marks them.

- Account for successful same-batch reads with the optional [host execution ledger](docs/integration.md#account-for-a-shared-read). A follow-up can get a fresh observation while every proposal still uses its call allowance.
- Keep equally ranked memories in the order of their selected source IDs. Adding a lower-priority copy can no longer displace a different source at the count or token limit. Compare integer revisions at full 64-bit precision so an older copy cannot override a newer correction or removal through rounding. [Ordering and revision rules](docs/integration.md#ranking-and-exact-duplicates)

- Preserve an eligible pin or matching label when another memory has the same text. Return the selected source ID in retrieval and chat preparation. [Duplicate selection](docs/integration.md#ranking-and-exact-duplicates)

- Add optional [links for web evidence](docs/integration.md#links-for-web-evidence) to stable decision instructions. Keep the original text when the host omits the option or the current menu has no eligible web function.

- Reduce temporary allocations in local retrieval. Use membership sets for the per-record vocabulary and compare full immutable text for duplicates. Keep the original scoring order, scope, hit sequence and JSON fields.

- Let a host projecting original excerpts supply the citation labels actually visible to the parent. Preserve the existing report references and merge behavior for callers that omit the field.

- Check time, cumulative model usage, batch and continuation limits for explicitly extended main turns. Rebuild capability descriptions after a route change.

- Support decision and attribution instructions as stable profiles. The same profile participates in preparation and capacity checks.

- Add a local research planner that can recommend zero preliminary jobs.
- Support a stable system prefix and a bounded list of standard capabilities. Apply the same choices to preparation and context estimates.

## 1.1.0 · 2026-12-24 UTC

- Add opt-in `context_route` planning before compaction. Check host-provided counts or estimate a resolved transcript with the same prompt and message accounting as `prepare`. A separate `depth` operation resolves effort from the active query.
- Keep the C ABI, existing operation defaults, 8 MiB input limit and 32,768-message limit. Add boundary, priority, privacy and million-token history checks plus an offline C benchmark.
- Build JSON arrays in a single pass with the public SAX interface. Long conversations avoid repeated scans of earlier messages. Duplicate keys, invalid UTF-8 and excessive nesting still fail before dispatch.

## 1.0.3 · 2026-12-24 UTC

- Keep Japanese subject terms in a crowded shortlist. Mask narrowly defined Japanese and Chinese fallback literals on the retrieval copy only. Keep model messages, explicit retrieval queries, permission checks, thresholds, budgets and the C ABI unchanged.
- Add localized name, identifier and query preservation checks. Cover 1,118 contract assertions in the SDK suite.
- Add read-only CMake and CTest jobs for Linux, Apple Clang and MSVC, including a separate C consumer and the offline malformed-input probe.

## 1.0.2 · 2026-12-24 UTC

- Match bounded alphanumeric identifiers before ranking, keep complementary fields for a compound question, and expose a header for host-side candidate filtering. The C ABI, prompt text, worker instructions and communication policy are unchanged.
- Rechecked 1,037 contract assertions in a local CMake Release build and with AddressSanitizer and UndefinedBehaviorSanitizer. The consumer must recheck provisioning, retrieval budgets and note authorization.

## 1.0.1 · 2026-12-24 UTC

- Prevent short output-format instructions from becoming retrieval subjects. Keep the exact model request and depth rules intact. Add a host-selected retrieval-only query. No ABI change.
- Reproduced a missing-fare case with untagged Chinese messages. Added negative controls for real named entities and order numbers. The precise retrieval fixture still matches all 16 expected sets. Historical API results describe revision `eb55758`.

## 1.0.0 · 2026-12-24 UTC

- Added a C++17 runtime and owned UTF-8 JSON C interface.
- Implemented automatic effort selection, scoped memory retrieval, transaction-preserving compaction, progress descriptions and bounded tool-loop decisions.
- Added isolated research assignments, source-aware synthesis and tests that keep scheduler IDs separate from citations.
- Revised low-effort prompts after paired trials. Documented quality regressions, independent checks, latency and the limits of API comparisons in [the evaluation report](docs/evaluation.md).
- Verified release and sanitizer builds, C linkage and arm64 Apple target compilation. Added a maintenance workflow for the three localized README files.
