# Evaluation adapter

The CLI accepts one UTF-8 request object per line. Node.js 20 or later runs these fixtures. Run offline retrieval from the repository root.

```sh
node tests/evals/memory.mjs ./build/vey_agents_cli
```

Online evaluation is opt-in. It can consume billable tokens. Provide a local ES module outside the checkout exporting the function below. Use an authorized endpoint, bounded timeout, configured route and one credential binding per service. Never print request bodies, raw provider responses, private reasoning, headers or keys.

```js
// Input to your own adapter
export async function run({provider,system,messages,depth,cap}) {
  // Call your configured transport and return public fields only.
  // latency is wall time through the entire body, in milliseconds.
  // input and output are the provider's token counters.
  // complete must be false for a truncated or failed response.
  return {model, status, complete, text, input, output, latency}
}
```

The adapter pseudocode describes the local boundary. It intentionally has no provider credentials, transport defaults or hard-coded account routing. Replace the names below with the desired local adapter path and a provider label accepted by that adapter. The runner prints only per-case counts, status and timing. Do not commit raw response text.

```sh
node tests/evals/run.mjs ./build/vey_agents_cli /path/to/adapter.mjs modelA diagnostics low both
node tests/evals/run.mjs ./build/vey_agents_cli /path/to/adapter.mjs modelA heldOut high both
node tests/evals/run.mjs ./build/vey_agents_cli /path/to/adapter.mjs modelA confirmation low both
node tests/evals/research.mjs ./build/vey_agents_cli /path/to/adapter.mjs modelA low short
node tests/evals/research.mjs ./build/vey_agents_cli /path/to/adapter.mjs modelB mixed long 4096
```

`run.mjs` alternates which arm starts. `research.mjs` rotates the order of single, split and open runs. Short records and long records involve identical decisions. Mixed mode uses low workers with a high-effort parent. It passes record IDs in a separate field alongside worker summaries. Configure the adapter to map low effort appropriately for each provider. Retain incomplete trials in the denominator. See [the evaluation report](../../docs/evaluation.md) before interpreting counts.
