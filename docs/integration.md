# Agent integration contract

Compile `src/agents.cpp` with C++17 and exceptions enabled. Put `include` and the parent of `nlohmann/json.hpp` (3.12) on the include path. Import `vey/agents.h` from C or an Objective-C bridging header. No network access, persistent state, callbacks or global settings are used. Calls may run concurrently. Pass a NUL-terminated UTF-8 object, copy the reply, and call `vey_agents_free` on every returned pointer. A null return means allocation failed. All replies include `ok`. Errors include `error: {code, message}` with a stable code and generic English description. The SDK omits input excerpts on error. Avoid logging successful responses because they contain conversation data.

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
- `memories` is optional. Omit it for a private conversation. Supplying records enables retrieval unless `memory_enabled:false`. Pass `scope` to select matching or global records. Each record needs string `id` and `text`. `scope`, string array `tags`, `pinned`, `enabled` and sortable numeric `updated` are optional. Supply only authorized records. Newer duplicate IDs supersede older ones. Retrieved text is placed in user-level context, never in the system prompt. `memory_limit` caps selected records, default two for low effort and four otherwise.
- Use `memory_mode:"precise"` on low effort, `"balanced"` on other levels, or override either with `"broad"` for wider retrieval. The narrower modes rank matching terms, ignore mismatched explicit relative days and filter weak matches. Relative dates refer to the note text. The host must expire stale records and normalize dates before retrieval.
- Optional `checkpoint` text is a short user-visible summary of older turns. Keep the full immutable originals available for recovery. When the active turn and system prompt exceed the budget the SDK returns `context_overflow`. Increase the budget or bound verbose tool outputs at ingestion.

## Advance the loop

Call `{"op":"advance","messages":[...],"round_limit":8,"call_limit":24}` with the unmodified transcript after any message. `action` is `model` (ready for a request), `tools` (resolve `pending` first), `done` (assistant text), or `stop` (cancellation, budget or repeated calls). `pending` contains original assistant call objects with no matching tool reply. Validate and authorize each call through the host before executing it. Keep outstanding IDs unique, append exactly one tool result per ID, and call again. `cancelled:true` stops scheduling. A stopped call is never automatically retried. Persist an execution ledger across process crashes, especially for side effects.

## Research workers

Pass `{"op":"research","query":"…","parallelism":2,"topics":["cost","access"]}`. Topics are optional. `jobs` specifies `id`, `system` and `messages` per independent worker. Run at most `parallelism` jobs concurrently. Give workers only the needed read tools. Do not forward the parent's entire history. Each worker should return a short finding with sources and remaining uncertainty. Feed `{"op":"merge","query":"…","reports":[{"id":"w1","text":"…","sources":["https://example.org/report"]}]}` into the parent model via `system` and `messages`. Failed workers may set `failed:true`. The merge draft explicitly records unavailable evidence. The host checks actual source links before presenting citations. No job or merge performs an API request inside this library.

## Progress without private reasoning

Pass `{"op":"progress","locale":"en","events":[{"type":"result","label":"Compare fares","summary":"Two prices disagree."},{"type":"start","label":"Check dates"}]}`. Only pass user-visible event labels and summaries. The SDK accepts `start`, `result`, `error` and `done`, ignores other types and unknown fields, and returns `text` for local display or `system` and `messages` for an optional descriptive model. Use `zh`, `ja` or `en`. Never pass credentials, hidden thoughts, raw tool results or secret-bearing URLs as public labels. A future step can be described only after its start event.

## Memory search and topic suggestions

`{"op":"retrieve","query":"…","memories":[...]}` returns `records` and `used_memories` using the same optional scope, limit and enable flags. `{"op":"topic","query":"…","topics":[{"id":"t1","text":"…"}]}` returns `topic` (a matching ID or null) and `keywords`. Use this as a suggestion in long-session mode. The host retains message IDs and lets users inspect, correct or remove a topic assignment.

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
