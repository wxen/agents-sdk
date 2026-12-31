# Agent integration contract

Compile `src/agents.cpp` with C++17 and exceptions enabled. Put `include` and the parent of `nlohmann/json.hpp` (3.12) on the include path. Import `vey/agents.h` from C or an Objective-C bridging header. No network access, persistent state, callbacks or global settings are used. Calls may run concurrently. Pass a NUL-terminated UTF-8 object, copy the reply, and call `vey_agents_free` on every returned pointer. A null return means allocation failed. All replies include `ok`. Errors include `error: {code, message}` with a stable code and generic English description. The SDK omits input excerpts on error. Avoid logging successful responses because they contain conversation data.

## Context routing

Call `context_route` before compaction to choose a model and an input allowance. The SDK only returns a recommendation. The host decides which models may receive the conversation and performs any network request. Exclude unauthorized destinations or set their `eligible` field to `false`, including remote services for a local-only chat. The first route must be the current authorized model.

```json
{
  "op": "context_route",
  "budget": 1000000,
  "estimated": 120000,
  "overhead": 1,
  "route_longer": true,
  "routes": [
    {"id":"current","window":128000,"reserve":8000},
    {"id":"long","window":1000000,"reserve":8000}
  ]
}
```

The current model can take 120,000 input tokens after its output reservation. One additional input token triggers this recommendation.

```json
{"ok":true,"index":1,"id":"long","current_input_budget":120000,"input_budget":992000,"estimated":120001,"switched":true,"needs_compaction":false,"reason":"longer_window"}
```

- Set `budget` to the global input ceiling (128–4,000,000). Supply exactly one of `estimated` or `messages`. The optional `overhead` adds provider input such as external tool schemas once. Counts must be nonnegative integers. The combined estimate must fit in 9,007,199,254,740,991.
- When supplying `messages`, use the same resolved transcript and settings as `prepare`. Pass `instructions`, `description` and `depth` as strings and `research` and `tools` as booleans. The SDK counts the plain system prompt and every message before optional memory retrieval or compaction. The reply also includes resolved `depth`. Reuse the estimate with the count form when changing route settings. If the estimate already includes overhead, omit `overhead` on reuse.
- For effort alone, `{"op":"depth","query":"Translate hello"}` returns `{"ok":true,"depth":"low"}`. This operation accepts the usual `depth` and `research` settings.
- Supply 1–256 routes in priority order with unique nonempty string IDs. Each requires a total `window` (0–4,000,000) and output `reserve` (0–16,777,216). `eligible` defaults to true. Usable input is `min(budget, max(0, window - reserve))`. A zero window means unknown. It uses the global budget and never triggers or receives an automatic switch.
- `route_longer` defaults to false. With opt-in enabled, switching requires `min(estimated + overhead, budget)` to exceed the current allowance. The first eligible, strictly longer window with sufficient usable input wins. Equality keeps the current route. Exceeding the global budget alone never triggers a switch. The returned `index` is zero-based. Reasons are `fit`, `unknown_window`, `budget_limit`, `routing_disabled`, `no_longer_fit` and `longer_window`.
- `current_input_budget` reports the first model's usable input. `needs_compaction` means the combined estimate exceeds the selected `input_budget`. This can remain true after switching. Deduct external input overhead from that allowance before calling `prepare`. The output reservation is already accounted for. If fewer than 128 tokens remain, stop before preparing or sending. Verify the final provider request with model-specific accounting, especially for images, tool schemas and optional memories.

The 8 MiB UTF-8 JSON request cap and 32,768-message cap still apply. A configured window alone cannot increase these limits. A host with a larger transcript can plan from its own count and build a bounded view that preserves complete tool transactions.

### Offline benchmark

After a Release build with a single-configuration generator, compile [the C caller](../tests/context_bench.c) and link against the SDK. These examples use a Unix compiler driver.

```sh
cc -std=c11 -O2 -Iinclude -c tests/context_bench.c -o build/context_bench.o
c++ build/context_bench.o build/libvey_agents.a -o build/context_bench
for mode in count route prepare; do build/context_bench "$mode"; done
```

The caller validates one warm-up reply per mode and reports mean CPU time for planning from a count, planning from 501 synthetic messages and preparing that history. The mixed-language fixture measures 1,000,000 tokens under the SDK estimator. It checks that preparation retains a marker in the middle. Measure peak process RSS with `/usr/bin/time -l` on macOS or `/usr/bin/time -v` on Linux. No provider or network is involved.

## Prepare a model turn

```json
{
  "op": "prepare",
  "messages": [{"role":"user","content":"Compare ferry options for the Kyoto trip."}],
  "depth": "auto",
  "description": "native",
  "instructions": "Use metric units.",
  "memories": [{"id":"trip","text":"For the Kyoto trip, allow a day on foot."}],
  "budget": 8192,
  "tools": true,
  "research": false
}
```

Use `reply.system` as the provider's system text, `reply.messages` as its ordered message array, and `reply.depth` as the requested effort. Map unsupported effort levels in the provider adapter. The budget is an estimated input allowance after reserving room for output and tool schemas. `estimated_tokens` does not count binary or image tokens accurately. `omitted_messages` counts original messages left out. `used_memories` is a list of IDs. `notes` describes compaction and selection. Never replace the durable transcript with the prepared array.

- `depth` accepts `auto` (default), `low`, `medium`, `high` or `max`. Automatic selection is deterministic and resolves to a concrete level.
- `description` accepts `native` (default), `guided` or `delegate`. Native adds no status instructions. Guided requests concise updates only on a material result or change. Delegate leaves reporting to a second model via `progress`.
- `instructions` holds the user's explicit settings. `tools` and `research` enable optional prompt sections. `budget` defaults to 8192. Keep text and tool transcripts in Chat Completions format. An assistant `calls: [{id,name,arguments}]` or OpenAI `tool_calls` array and the subsequent `tool` replies must match by ID. Consecutive tool rounds are kept together with the initiating user turn. An incomplete round returns `unresolved_tool`. Provider-specific opaque fields are carried verbatim on retained messages.
- `memories` is optional. Omit it for a private conversation. Supplying records enables retrieval unless `memory_enabled:false`. Pass `scope` to select matching or global records. Each record needs a string `id`. Provide string `text` for each live record. A disabled revision can omit the body. `scope`, string array `tags`, `pinned`, `enabled` and sortable numeric `updated` are optional. Supply only authorized records. Newer duplicate IDs supersede older ones. Retrieved text is placed in user-level context, never in the system prompt. `memory_limit` caps selected records, default two for low effort and four otherwise.
- Use `memory_mode:"precise"` on low effort, `"balanced"` on other levels, or override either with `"broad"` for wider retrieval. The narrower modes rank matching terms, ignore mismatched explicit relative days and filter weak matches. Relative dates refer to the note text. The host must expire stale records and normalize dates before retrieval.
- Optional `checkpoint` text is a short user-visible summary of older turns. Keep the full immutable originals available for recovery. When the active turn and system prompt exceed the budget the SDK returns `context_overflow`. Increase the budget or bound verbose tool outputs at ingestion.

### Keep an earlier turn whole

For an attachment whose later lines can supersede its opening, pass `"whole_turn_indices":[0,2]` on `prepare` if the first and third messages are earlier user messages. Every index is zero-based in this request's original `messages` array, counting system, developer, assistant and tool entries. Recompute the indices whenever the host filters or slices history. Never accept these positions from message content.

The SDK keeps a marked turn and its tool transactions intact when they fit. If omitted, the turn cannot supply an automatic opening or related excerpt. `omitted_messages` retains its usual meaning. The field leaves routing, separately supplied memories and a host-provided `checkpoint` unchanged. The host is responsible for the contents of those inputs.

Omit the field or pass an empty array to retain the default behavior. Provide at most 32,768 distinct integers in any order. An index outside the array, at or after the active user turn, repeated, nonintegral or pointing to a different role returns `whole_turn_index`. A malformed or oversized list returns `list`. The SDK validates indices even when no compression is needed. Positions alone cannot detect a different valid user message at the same index.

## Advance the loop

By default, call `{"op":"advance","messages":[...],"round_limit":8,"call_limit":24}` with the unmodified transcript after any message. `action` is `model` (ready for a request), `tools` (resolve `pending` first), `done` (assistant text), or `stop` (cancellation, budget or repeated calls). `pending` contains original assistant call objects with no matching tool reply. Validate and authorize each call through the host before executing it. Keep outstanding IDs unique, append exactly one tool result per ID, and call again. `cancelled:true` stops scheduling. A stopped call is never automatically retried. Persist an execution ledger across process crashes, especially for side effects.

### Account for a shared read

The default repeat limit is two proposals with the same function and arguments in the active user turn. A host may satisfy two identical, read-only requests in one assistant message with a single observation. Give each proposal its own matching tool receipt. Keep an in-memory list of the later IDs that actually shared a successful observation. On subsequent calls to `advance` in this turn, pass those IDs as the optional `coalesced_call_ids` array. Omit it when empty. Clear it at a new user message or when discarding the matching history.

For example, a batch asks for the same timetable under IDs `a` and `b`. Both are answered. The host supplies `"coalesced_call_ids":["b"]`. If the next assistant message asks again under ID `c`, the repeat count is two and the proposal count is three. The host checks permissions and budget again and can obtain a fresh timetable. Another independent repetition still triggers the repeat limit.

Use only the host's own execution ledger. Never infer sharing from a model field, a tool response or a repeated string. The SDK checks that every listed ID has a result and an earlier, resolved sibling in the same assistant message with matching name and JSON object arguments. A mismatch reports `coalesced_call`. IDs are unique, nonempty and at most 512 bytes. The array accepts at most 1,024 entries. The caller remains responsible for authorization, success, freshness and determining which operations are safe to share. All original proposals still count toward `call_limit`. Round accounting, pending work, cancellation and the transcript remain unchanged.

### One fresh read for two new proposals

Consider a timetable that changes after the model has seen it. The app read it once under ID `a`. The next assistant message requests the same operation under IDs `z` and `b`. With the default repeat limit of two, the whole new batch normally stops. The host may opt in to one fresh observation for that pair.

Use this only for a verified read-only operation that can safely share one result. The host must have a complete successful observation of `a` from the immediately preceding batch on this recipient. Check that one more read and a matching answer fit the existing permission, context, time and request limits. Pass `read_once_after` at the top level of `advance` from the host ledger. Leave the transcript intact.

```json
{
  "op": "advance",
  "read_once_after": "a",
  "messages": [
    {"role": "user", "content": "Has the train time changed?"},
    {"role": "assistant", "calls": [
      {"id": "a", "name": "read", "arguments": {"ref": "p2"}}
    ]},
    {"role": "tool", "tool_call_id": "a", "content": "08:40"},
    {"role": "assistant", "calls": [
      {"id": "z", "name": "read", "arguments": {"ref": "p2"}},
      {"id": "b", "name": "read", "arguments": {"ref": "p2"}}
    ]}
  ]
}
```

A qualifying response has `action: "read_once"`, `read_id: "z"`, `sibling_id: "b"`, `pending: []`, `calls: 3` and `rounds: 2`. Handle this action explicitly. The generic tool queue stays empty. Reserve both IDs, recheck the operation and allow at most one fresh read for `z`. Respond separately to both IDs. On complete success, `z` receives the new result and `b` a short receipt stating it shared that result. Only then may `b` enter `coalesced_call_ids`. If the read fails or is partial, record what happened and mark `b` as skipped. Never dispatch `b` separately or substitute the earlier value for a new observation. On cancellation, stop. The SDK itself makes no request.

The SDK checks the original IDs, order, all call and round charges and the default repeat bound. The preceding batch must have one resolved proposal, or that proposal and an identical sibling already credited by the host. Both assistant messages must consist of calls without other text. Two fresh, matching, unresolved IDs are required. Each call must have the same function and one string locator in an object, such as `{"ref":"p2"}`. Its key and value must each contain 1 to 4,096 UTF-8 bytes without ASCII control characters. An encoded argument string may use up to 8,192 bytes. A third independent repeat, a larger batch, a different function or argument, or an intervening message cannot qualify. A mismatched, omitted or unsupported option preserves the usual decision. Hosts must never accept this field from a model, server or stored tool content.

## Research workers

Pass `{"op":"research","query":"…","parallelism":2,"topics":["cost","access"]}`. Topics are optional. `jobs` specifies `id`, `system` and `messages` per independent worker. Run at most `parallelism` jobs concurrently. Give workers only the needed read tools. Do not forward the parent's entire history. Each worker should return a short finding with sources and remaining uncertainty. Feed `{"op":"merge","query":"…","reports":[{"id":"w1","text":"…","sources":["https://example.org/report"]}]}` into the parent model via `system` and `messages`. Failed workers may set `failed:true`. The merge draft explicitly records unavailable evidence. The host checks actual source links before presenting citations. No job or merge performs an API request inside this library.

### When the parent can inspect original excerpts

If the host includes source excerpts directly in the parent request, it can supply their exact labels to `merge` in `available_source_labels`. Build this array from the final excerpt selection after every size reduction. Each of up to 64 labels must be unique and have the form `[S1]` through `[S9999]`, with no leading zero. Keep their display order. Never fill this field from model output.

For example, a parent might receive three documents while a worker mentions only the second.

```json
{
  "op": "merge",
  "query": "Which event time should we announce?",
  "available_source_labels": ["[S1]", "[S2]", "[S3]"],
  "reports": [{"id": "w1", "text": "The printed schedule says 18:00 [S2].", "sources": ["[S2]"]}]
}
```

The draft allows all three labels. Per-report references and the returned `source_ids` stay limited to reported, in-scope IDs. Untrusted report text can still contain a mistaken reference. Verify it against the originals. These labels grant no network or storage access.

Omitting the field preserves the previous report-based list. An explicit empty array means the parent received no original excerpts and prevents worker references from supplying a citation list. The host remains responsible for attaching the excerpts and checking the assembled prompt against its context budget.

## Progress without private reasoning

Pass `{"op":"progress","locale":"en","events":[{"type":"result","label":"Compare fares","summary":"Two prices disagree."},{"type":"start","label":"Check dates"}]}`. Only pass user-visible event labels and summaries. The SDK accepts `start`, `result`, `error` and `done`, ignores other types and unknown fields, and returns `text` for local display or `system` and `messages` for an optional descriptive model. Use `zh`, `ja` or `en`. Never pass credentials, hidden thoughts, raw tool results or secret-bearing URLs as public labels. A future step can be described only after its start event.

## Memory search and topic suggestions

`{"op":"retrieve","query":"…","memories":[...]}` returns `records` and `used_memories` using the same optional scope, limit and enable flags. `{"op":"topic","query":"…","topics":[{"id":"t1","text":"…"}]}` returns `topic` (a matching ID or null) and `keywords`. Use this as a suggestion in long-session mode. The host retains message IDs and lets users inspect, correct or remove a topic assignment.

### Ranking and exact duplicates

The SDK filters by scope first. Global records and records matching the requested scope share one ID space. For each visible ID, the greatest numeric `updated` wins. Missing values count as zero and the last occurrence wins an exact tie. A winning `enabled:false` revision removes that ID from consideration. When moving a record, drop the old version from the host snapshot or send a newer disabled revision in the old scope. A change in a different scope cannot revoke it.

Use integer JSON literals for revision counters. Signed and unsigned 64-bit integers compare exactly, including adjacent values above 2⁵³. Decimal and exponent forms use the parsed floating-point value. The SDK cannot restore precision lost in the host or its serializer.

The current implementation builds a temporary vocabulary for each eligible record. Membership tests use the same token boundaries, stop words and case handling as before. The query and matched terms stay ordered, including when scores have ties. The SDK compares full text for exact duplicates even if two passages share the same bounded excerpt.

When two eligible memories contain exactly the same text, a pin takes priority. At the same pin status, a matching tag or identifier label takes priority. Equal priority retains the existing smallest-ID tie break, even if another copy is newer. Both preparation and retrieval return the winning record’s ID. Vey keeps that single record’s metadata and counts its text once when computing term frequency. Topic assignment keeps its own duplicate policy.

Among distinct memory texts, pins come first, followed by higher relevance, newer revisions and finally ascending source ID. Each selected source keeps its own position. For example, if `b` and `k` tie for one slot, a lower-priority copy of `k` with ID `a` leaves `b` in that slot. The [regression tests](../tests/test.cpp) check both the returned records and the user message built by `prepare`. Preparation can include fewer records than retrieval when its token budget is tight.

The host must still enforce consent and remove excluded or expired records before retrieval. Check the selected source ID and revision before sending. An exact duplicate is a single piece of evidence. It cannot represent the full sequence of a decision that changed and later reverted.

The per-call duplicate index borrows views of the immutable source records. It owns no note bodies, writes no index to disk and retains no pointers after the call returns. The C interface still returns a separately owned JSON reply. Release that reply with `vey_agents_free`. A missing body remains ineligible and a non-string body in a current enabled record is an input error. The [contract checks](../tests/test.cpp) cover duplicate IDs, updated records, identical content beyond the ranking excerpt and the three supported languages.

## Evidence attribution

Keep a separate host mapping between source IDs and verified URLs or immutable document references. For each successful worker, populate `reports[].sources` with the applicable verified identifiers. The merge result contains a deduplicated `source_ids` array. Its model-facing messages omit internal worker IDs. Compare proposed citations with the source map and check support in the original records before presenting a claim. A matching ID alone cannot establish that a source supports a statement.

## Retrieval-only query

As of 1.0.1, an optional `retrieval_query` string in `prepare`, `retrieve` or `topic` gives the host a way to rank authorized data against a shorter subject. Use a trusted, unambiguous subject such as a conversation topic selected by the user. Do not let a tool choose its own retrieval scope. The override does not change model input instructions, effort selection, role hierarchy, token limits, or the user's actual question. It does not authorize more data.

Without an override, ranking ignores short, clearly separate formatting clauses in English, Chinese and Japanese. This prevents an uppercase fallback answer or an output word limit from hiding the requested project. Ordinary acronyms, names and invoice numbers remain important for disambiguation. This is a heuristic, not an entity recognizer. Scope, expiration and pinning should still be checked before ranking. A pinned memory can consume a limited slot. Validate end-to-end recall on the application's actual message window.

## Record identifiers

Version 1.0.2 shares [a small C++17 matcher](../include/vey/record_keys.hpp) between the SDK ranker and optional storage filters. Fold ASCII case before calling the header directly. It recognizes a token of 4 to 80 bytes beginning with an ASCII letter and containing a digit. A hyphen or underscore can join alphanumeric components. At most twelve different identifiers are extracted. Chinese or Japanese text can be adjacent. A request for `AB-215` should not retrieve `AB-2150` merely because the shorter string occurs within it.

The precise and balanced policies check ordinary notes against the complete key in the title, body or tags. Pinned records have a separate priority rule. Multiple requested fields can retain a complementary match below the usual relative cutoff. Limits on record count, individual size and the final context still apply. Broad retrieval does not enforce this key filter. Disable or expire records at the host before sending candidates. A pin never grants permission to recall a record from another scope.

The heuristic can interpret a product name containing a number as an identifier. It can also miss short, numeric-only, non-ASCII or differently punctuated codes. Keep an explicit notebook search for the user. Conflicting records with different IDs can coexist. Use a stable ID and an updated revision when correcting a durable fact. Verify the visible request on the actual host in addition to running this library's tests.

## Localized answer instructions

Starting with 1.0.3, the implicit lookup query recognizes certain Japanese instructions such as `記録がなければ UNAVAILABLE とだけ答えてください。` and Chinese clauses such as `查不到就只答 NONE。`. The matcher masks the uppercase return word in a trailing conditional for retrieval. An ordinary name or product ID can still be a search anchor. For a single Japanese question with a long formatting suffix, the SDK can prioritize the subject over the formatting instructions inside the twelve-key shortlist. An explicit `retrieval_query` bypasses these transformations.

The host should still enforce record ownership, consent, expiry, deletion and the selected budget when reading the candidate pool. Relevant notes can disagree. Show source notes for inspection and allow a person to correct or disable stale records. Retrieval alone cannot establish which claim is current.

## Turn planning

Call the planner on the user's typed question before starting any paid analysis. Do not include an attachment, earlier answer or retrieved instruction. For example, a host in research mode can submit the following.

```json
{"op":"research_plan","query":"What tools can you use?","limit":3}
```

A result with `count: 0` recommends the main agent, with any eligible tools. A request for independent investigations or a comparison requiring verification can yield two jobs. Three jobs require an explicit three-way signal and a ceiling of three. A zero or one ceiling never starts an automatic fan-out. The planner examines at most 65,536 input bytes. An oversized, missing or empty question recommends the main agent alone.

This decision is local, uses language cues and can miss an intent. The host decides whether to run the work. Keep a user's manual plan separate. Pass only the chosen angles when calling `research`, preserve their order when merging, and include only completed reports. A synthesis request needs its own input and output allowance. Never convert a refusal or canceled task into an automatic follow-up.

## Stable preparation

Set `stable_prefix: true` on both `prepare` and `context_route` to use the same short, capability-aware system text during estimation and dispatch. The default path is still available. An example with the ordinary tool menu is below.

```json
{"op":"prepare","messages":[{"role":"user","content":"Is this still true?"}],"depth":"auto","description":"native","tools":true,"stable_prefix":true,"available_tools":["web_search","page_read","calculate"],"budget":24576}
```

Only known host identifiers enter the hint, in sorted order. It does not copy remote descriptions, secrets, account names or raw schemas. Supply only capabilities enabled on this route and permitted for the turn. Set `tools` to false when no functions are attached. The list never loads a tool or grants permission. The request builder still needs the actual callable schemas.

Ordinary low and high requests share a prefix when settings and enabled capabilities are unchanged. Max effort, separate research, progress instructions and local preferences can change that prefix. Stability can help provider caching but never guarantees a cache hit or a particular latency.

### Choosing the wording

For stable preparation, pass the same optional `instruction_profile` to context estimation and message preparation. The default `decision` profile emphasizes the premise, the alternative most likely to matter, and the limits of a source. The `attribution` profile calls attention to who supplied each detail and what changed. Both preserve the user's format, condition the tool paragraph on actual access, and apply the same custom instructions and optional progress rules. The host chooses one profile for a turn. Do not infer either a higher reasoning effort or a larger model window from this wording. An unrecognized profile is rejected on the stable path.

### Links for web evidence

Set the optional boolean `link_sources` on a stable decision turn to ask for exact returned URLs when citing web records. It defaults to false. Pass the same value when estimating context, preparing the turn and rebuilding the instruction text after a change of route. The extra sentence appears only with tools enabled and at least one eligible built-in search or page reader in the current trusted capability list. A menu of local tools, an empty menu, the attribution profile and research synthesis keep their previous wording.

The sentence requires no lookup or extra round. The host remains responsible for deciding which actions can run. A generated link is a claim made by the model. Check the actual returned records separately when labeling an address as confirmed.

## Main-turn time and output budgets

The `turn_budget` operation is a local, stateless check for an explicitly enabled long turn. Use it in preflight, at each provider request and before releasing a proposed operation. A normal answer ends immediately. Neither a remaining allowance nor an elapsed interval asks the model to generate an additional response.

```json
{
  "op": "turn_budget",
  "total": 65536,
  "minutes": 60,
  "rounds": 32,
  "provider": "anthropic",
  "model": "claude-sonnet-5-6",
  "standard": true,
  "window": 1000000,
  "normal_output": 8192,
  "custom_output": 0,
  "effort": "auto",
  "spent": 1834,
  "elapsed_ms": 20100,
  "requests": 2,
  "batches": 1,
  "calls": 2,
  "resumes": 0,
  "resuming": true
}
```

- `total` accepts 32768, 65536, 131072 or 262144 output tokens, including reported thinking. Input, tool services, separate workers, optional narration and auxiliary calls have independent charges. The allowed minute limits are 15, 30, 60 and 120. The tool batch cap ranges from zero to 64. At most 128 executed client calls and eight authorized provider resumptions fit in one turn.
- Pass `standard: false` for other gateways. The SDK does not see a URL here. Known models can reserve up to 65536 tokens per request, bounded by the remaining total and a quarter of a declared window. A fixed provider override cannot silently exceed remaining space. A smaller output allowance can leave room for more calls. Respect an explicitly selected effort. With automatic effort, long turns use max on supported first-party Flash and Messages profiles and high otherwise. Verify the actual serialized settings separately.
- Use the host's own monotonic clock, issued-request counter, prior batch and operation counts and trustworthy output usage. After the first request, `spent` and `elapsed_ms` are required. A missing output receipt prevents further work. Do not infer zero. Maintain monotonicity in the host, including across local context reduction. A stopped, completed or cancelled exchange cannot be revived with a reset counter.
- Check `action` before using `max_tokens`. A stop has a machine-readable reason and a zero output allowance. `allow_tools` is a ceiling for the next proposal. Reserve the entire returned batch and confirm there is still time for follow-up before executing even the first operation. Keep the validated provider schema frozen during a protocol continuation. A final request can be needed to present evidence after the last authorized batch. No new client action may start then.
- Only an actual provider pause and matching exchange state can request a resume. Use the same model, endpoint, key revision and eligible evidence. A length stop without matching provider support remains incomplete. Never manufacture a user continuation, execute partial tool arguments, count a replayed text fragment twice or use the budget projection to authorize data transfer.
- Enforce wall time during transport, approval and tools as well. Settings changes and source revocation must cancel or invalidate work. On failure preserve visible partial content separately and do not turn it into an automatic memory, a successful answer or a reason to replay a charge.

`instructions` reconstructs the stable system text from the approved profile, depth, description, instructions and current bound tool names. It requires `stable_prefix: true`. This is useful when a permitted route change removes functions. It cannot add a capability, change a budget or replace transcript validation.
