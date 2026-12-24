# Runtime evaluation · 2026-12-24

**Use one model for short, self-contained questions.** Keep cross-session memory optional and show which records were used. Parallel extraction can shrink a parent request when most of a long document is irrelevant. It increased total tokens and wall time in these tests.

The public [aggregate results](results.json) contain 231 text requests, 378 requests across research experiments and nine requests in a separate tool loop. The [synthetic cases](../tests/evals/cases.mjs) contain no user transcripts. The comparison is against direct model API calls. There was no controlled comparison against the ChatGPT, Claude, Gemini or Doubao apps. These measurements do not establish product parity, general intelligence, or a global optimization ceiling.

## Text tasks

The paired arms used gpt-6.3-astra via Responses, claude-opus-5-6 via a Messages-compatible gateway, and deepseek-flash via Chat Completions. Each model received the same user text. The direct arm used no SDK system prompt or saved notes. The SDK arm supplied prepared messages and authorized synthetic notes. Low mode used a 320-output-token cap, native low effort for the first two models and thinking disabled for the third. High mode used a 1,536-token cap and native high effort. No private reasoning was scored or retained. Reported token counts are provider counters, and a high cap can cover both output and reasoning.

| Set | Direct checks | SDK checks | SDK inputs | Median direct / SDK |
| --- | ---: | ---: | ---: | ---: |
| Seven diagnostic cases × three models, low | 47 / 54 | 53 / 54 | 1,865 | 2.04 / 2.10 s |
| Six transfer cases × three models, low | 37 / 42 | 41 / 42 | 1,652 | 2.26 / 2.51 s |
| Same transfer cases, high | 34 / 42 | 41 / 42 | 2,890 | 2.91 / 3.08 s |
| Six new confirmation cases × three models, low | 20 / 27 | 26 / 27 | 1,546 | 1.93 / 2.01 s |

A check is an observable pattern such as a correct number, an explicit unknown, a price formula or a follow-up question. Individual questions contribute different numbers of checks. Multiple checks on one answer are correlated. A pattern can match a wrong answer or miss a correct paraphrase. The small sets and single observations per model and arm make these descriptive figures only.

The confirmation set was written after freezing the low-effort behavior. Of the six net added checks, three came from a saved archive ID unavailable to the direct arm. Four came from a Chinese estimate that asked for missing price information or named the unit price. One DeepSeek time calculation regressed. Both arms preserved the correction and avoided choosing a meeting room from the wrong team. Direct confirmation inputs totaled 711 tokens. Additional context has a real cost.

### Prompt iterations

1. The first prompt scored 52/54 on diagnostics. The missing-input task exposed a trade-off between giving a useful formula and asking a question.
2. A more focused missing-input clause reached 54/54 but fell to 36/42 on transfer. One incomplete response at the output cap counted as zero on all its checks.
3. An unconditional shorter prompt scored 51/54. Further shortening alone did not improve quality.
4. The released prompt skips estimation instructions on direct translation and constrained short answers. Low effort also limits notes to two and uses a stricter retrieval policy. Across the same diagnostic and transfer cases, total SDK inputs fell from 4,828 to 3,517 tokens, a 27.2% reduction relative to iteration two. These reused cases are tuning data. No more prompt variants were selected against the confirmation set.

## Memory and compression

The [offline retrieval probe](../tests/evals/memory.mjs) has 16 English, Chinese and Japanese queries, 14 matching notes, and two no-match queries. Broad matching returned 28 notes including all 14 targets. Balanced matching returned 17 including all targets. Precise matching returned the 14 targets only after adding a check for conflicting relative days. Those examples informed the retrieval policy and are regression fixtures. Generalization to unrelated vocabulary, transliteration and old relative dates remains untested. Pin stable preferences, expire stale records and preserve a private-session switch.

Release CLI measurements on arm64 macOS included JSON parsing, local pipes and serialization after four warm-up requests. Preparing a low-effort request against 21, 201 and 2,001 short notes took median 0.10, 0.88 and 12.32 ms over 50 runs per size. A 601-message synthetic transcript took median 13.49 ms and 95th percentile 14.00 ms over 40 runs. Run large retrieval work off the main thread. A lexical match does not establish semantic equivalence.

## Research experiments

The [research runner](../tests/evals/research.mjs) gives a model three independent records per task. It compares a single prompt, one worker per record (`split`), and three workers receiving all records with generic angles (`open`). Each parallel run includes the final parent call. The long condition inserts 72 irrelevant historical notes per task. Measures below use the final merge format, three tasks per row and the same closed records. A decision counts if the correct option appears in the first 55 characters. That heuristic does not prove the explanation is correct. A source mention counts a supplied record ID seen in the output, without checking entailment.

| Model and records | Method | Completed | Decision near start | Source mentions | Parent / total input | Median elapsed |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| GPT, short | Single | 3/3 | 3/3 | 9/9 | 691 / 691 | 3.47 s |
| GPT, short | Split | 3/3 | 3/3 | 9/9 | 957 / 2,486 | 7.83 s |
| GPT, short | Open | 3/3 | 3/3 | 9/9 | 1,283 / 3,458 | 7.78 s |
| DeepSeek, short | Single | 3/3 | 3/3 | 9/9 | 872 / 872 | 3.46 s |
| DeepSeek, short | Split | 3/3 | 1/3 | 9/9 | 1,163 / 2,656 | 6.79 s |
| DeepSeek, short | Open | 3/3 | 3/3 | 9/9 | 1,502 / 3,641 | 5.24 s |
| DeepSeek, long | Single | 3/3 | 3/3 | 9/9 | 6,506 / 6,506 | 4.13 s |
| DeepSeek, long | Split | 2/3 | 2/3 | 6/9 | 1,140 / 8,267 | 5.23 s |
| DeepSeek, long | Open | 3/3 | 3/3 | 9/9 | 1,483 / 20,524 | 5.30 s |

GPT used low effort across workers and the parent. DeepSeek used non-thinking workers and a high-effort parent with a 4,096-token cap. On the long cases, open exploration reduced the parent input by about 77% while more than tripling combined input. Short cases usually grew the parent request. These experiments measured local documents, not live web search, and the runner deliberately used three workers even where a single request was adequate.

Early runs showed an important failure. The model could mention every relevant number and still lead with the wrong decision. In a second failure it cited internal worker IDs instead of original documents. The released merge omits scheduler IDs, carries supplied source IDs separately and puts the user's request last. Source mentions rose from 0/9 to 9/9 for the long, open DeepSeek condition with the same cap. Some split runs still truncated or chose a wrong answer. A larger cap improved some completions but did not consistently improve choice quality. Keep the simpler route available.

## End-to-end tools and local checks

Each of the three models received an unseen synthetic stock count through a local document lookup and then called a calculator. All three returned the expected integer in three HTTP turns per model. DeepSeek requested one redundant lookup. Actual execution used the paired provider and tools SDKs, isolated per-exchange provider state and synthetic local content. The test did not exercise arbitrary remote tool servers.

Apple Clang 21 release and AddressSanitizer/UndefinedBehaviorSanitizer builds passed the [contract suite](../tests/test.cpp). The sanitizer suite counted 903 assertions including concurrent repetitions. A separate malformed-input probe sent 2,200 requests without a process crash or sanitizer diagnostic. C headers linked from a C caller. Arm64 object compilation succeeded for iOS device and simulator targets. These are local checks, not a device performance guarantee.

## Reproduction

Build the CLI and see the [evaluation adapter contract](../tests/evals/README.md). The machine-readable file keys `first`, `second`, `third` and `v4diag` are the four prompt passes. `held` and `v4transfer` are the low-effort transfer passes. `high` and `confirm` are the high-effort and independent checks. Research entries record experimental history. Entries named `research-v6-*` use the released evidence format, `research-v5large-*` use a 4,096-token cap with worker IDs visible, and `research-v5-*` use the previous 1,536-token cap. Prior experiments are retained to show failures. A new run is stochastic and should be reported separately.
