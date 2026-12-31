# Maintaining the agent runtime

The SDK owns deterministic preparation and scheduling decisions. The app owns the durable transcript, user authorization, credentials and model execution. The provider adapter owns wire-specific reasoning state and effort fields. The tools adapter owns exposed names and argument validation.

## Primary references checked on 2026-12-24

- [OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling) describes correlation between calls and outputs. A restored window must not split those pairs.
- [OpenAI reasoning](https://developers.openai.com/api/docs/guides/reasoning) and [DeepSeek thinking mode](https://api-docs.deepseek.com/guides/thinking_mode/) document model-specific controls. [Claude effort](https://platform.claude.com/docs/en/build-with-claude/effort) describes another distinct control. Keep field selection in the provider adapter.
- [OpenAI compaction](https://developers.openai.com/api/docs/guides/compaction) describes provider-side opaque state. This SDK's local history projection is separate. Do not mix manual trimming with a server-managed conversation unless the provider contract permits it.
- [Anthropic context engineering](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) and [multi-agent research](https://www.anthropic.com/research/multi-agent-research-system) informed the short evidence summaries and worker isolation. Re-evaluate cost and quality on each workload.
- [OpenAI evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices) supports task-specific checks and independent evaluation. See [measured results](evaluation.md) for the limits of the current synthetic set.

## Failure handling

A tool response without a matching ID, a duplicate call ID or an incomplete round requires repairing the local transcript from the last trusted event. Do not send corrupted history or replay a side effect. For budget overflow reduce oversized attachments at ingestion or use a larger compatible context. On retrieval regressions reduce the number of notes or switch off cross-session recall while preserving the underlying data. Judge changes separately for each supported language.

## Maintenance workflow

1. Record the date, affected upstream contract, consumer version and a minimal synthetic reproducer. Separate provider outages, network timeouts, protocol changes and local bugs. Never store secrets, prompts from real accounts or raw model traces.
2. Confirm behavior against current primary documentation and one pinned consumer. Add a failing contract test before changing behavior. Bound memory, retries and work per request.
3. Build in release and sanitizer configurations. Link from a plain C caller. Recheck the target platforms used by the consuming app. Compare baseline and candidate with the same fixtures. Record regressions and known gaps alongside improvements.
4. Use semantic versioning. Preserve existing operation names and JSON types for compatible releases. Announce changes to defaults, add a migration note for a breaking contract and retain the last known compatible revision for rollback.
5. Maintain the English changelog and docs. Update `README.en.md`, `README.zh-CN.md`, `README.ja.md` and all three diagrams together. GitHub uses the English README at the root. The Gitee mirror uses the Chinese README there. Compare trees while allowing only that root file to differ.
6. Review the staged file list and diff for credentials, device paths, private transcripts, binary caches and copied upstream code. Publish the reviewed revision to both mirrors and record the exact dependency revision in each consumer. If deployment fails, restore the previous consumer pin and keep the regression fixture.

## Reproduce diagnostics

From a clean source tree with the JSON dependency installed, run the normal README build. On Apple Clang or Clang, configure a second build for sanitizer checks.

```sh
cmake -S . -B build-san -DCMAKE_BUILD_TYPE=Debug \
  -DCMAKE_CXX_FLAGS="-fsanitize=address,undefined -fno-omit-frame-pointer" \
  -DCMAKE_EXE_LINKER_FLAGS="-fsanitize=address,undefined"
cmake --build build-san
ctest --test-dir build-san --output-on-failure
```

A consumer with a vendored JSON header can add `-DVEY_JSON_INCLUDE_DIR=/path/to/include`. Use the same dependency version in the SDK and application. The tested header was nlohmann/json 3.12.0.
Run `python3 tests/stress.py build-san/vey_agents_cli` to exercise 2,200 additional bounded malformed-input cases.

## Checking a tied memory result

On 2026-12-31 UTC, revision `630945a` selected a different note after the host added a weaker copy of an existing source. Reproduce with `recall_winner_order` in [the contract suite](../tests/test.cpp). Compare a one-slot lookup, a two-slot lookup and a two-slot request with room for just one body. Check the selected IDs, complete records and prepared message. Then run `current_revisions` with a newer disabled revision before a pinned older copy. Verify the host removes revoked records when changing scope, including any cached shortlist or prepared request.

## Rechecking an immediately repeated read

On 31 December 2026 UTC, revision `faf8b05` stopped the entire pair when one earlier observation and two matching proposals met the repeat guard. The optional [read plan](integration.md#one-fresh-read-for-two-new-proposals) preserves the original transcript and checks the entire pair. [DeepSeek's tool calling guide](https://api-docs.deepseek.com/guides/tool_calls/) documents the matching of each result to a distinct call ID. Whether to share one observation is a local host choice.

Run `single_observation` and `coalesced_reads` in the [C++ contract suite](../tests/test.cpp). Check the unmodified request first. The same request with a host-supplied prior ID may identify one new read. Check a third independent proposal, a reduced call budget, conflicting IDs, raw arguments, an unconfirmed sibling and an unrelated earlier violation. In the application, verify a fresh response body, both local receipts and a failed second observation. Count model and provider requests separately. To roll back, omit `read_once_after` or restore the prior pin.

## Continuous integration

[Native contracts](../.github/workflows/ci.yml) runs on push to `main`, on pull requests and on manual dispatch. The jobs use GitHub-hosted Ubuntu, macOS and Windows runners with read-only repository access. Checkout credentials are not persisted. Only dependency preparation needs public downloads. All test cases are synthetic.

Enable `BUILD_TESTING` and pass `VEY_JSON_INCLUDE_DIR`. The workflow builds the C++ contract suite and a separate C application using `add_subdirectory` and `vey::agents`. The C caller requests a synthetic loop decision and frees the reply through the public header. The Linux job also runs `tests/stress.py`. The CI path never invokes the optional model evaluation adapters.

The workflow pins [checkout](https://github.com/actions/checkout/releases/tag/v7.0.1) by commit and [nlohmann/json 3.12.0](https://github.com/nlohmann/json/releases/tag/v3.12.0) by SHA-256. When updating a dependency, verify the release identity, update its URL and digest together, and check all three native jobs. Investigate a hash mismatch before replacing a pin. Keep live credentials and captured user data out of CI.

Allow CMake to select the installed generator. A hosted Windows runner may change Visual Studio versions while keeping the same operating-system label. The macOS job uses the Intel runner to complement local arm64 checks.

## Rechecking changes to agent behavior

Keep the release path available when changing a default. Freeze the model, resolved effort, output allowance, source pool and tool access for each comparison. Use the same turns for all conditions and new questions for confirmation. Include incomplete answers, unnecessary requests, permission interruptions and unsupported claims. Compare the main agent alone with the full proposed parallel workflow, including its synthesis. A faster concurrent schedule alone says little about the result the user receives.

Compare actual request preparation with context estimation after every wording change. Verify that a zero-analysis plan never produces a billable worker request. A manual count belongs to the host. Keep synthetic failures as focused regression fixtures. Store model transcripts and review data separately from public release sources.
