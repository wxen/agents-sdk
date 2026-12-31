# Agents SDK

[English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

Build a local chat loop in C++17. One C function prepares model input, checks tool-call boundaries, ranks optional memories and drafts separate research jobs. The host controls storage, networking, credentials, permission checks and cancellation.

[Scoped recall](docs/integration.md#record-identifiers) keeps mixed letter-and-number identifiers intact and supports requests for multiple fields of a record. Local ranking compares complete note text for duplicates without copying every note into a second index.

[Context routing](docs/integration.md#context-routing) can check the whole conversation before compaction. If you opt in and the current model runs out of room, the SDK suggests the first authorized model with a longer window that can fit the input within your budget.

Use [turn planning](docs/integration.md#turn-planning) to suggest a main reply or separate analyses. A stable prompt can list enabled capabilities without including remote server text.

[Identical notes](docs/integration.md#ranking-and-exact-duplicates) count once. A pin or matching label can decide which eligible source is used. Both retrieval and chat preparation return that source ID. Adding a weaker copy leaves tied notes in the same order.

[Repeated reads](docs/integration.md#one-fresh-read-for-two-new-proposals) can get a fresh observation even when the next message asks twice. The host opts in and checks both call IDs before dispatch.

![Prepare relevant context, resolve tools and produce a reply](assets/flow.en.svg)

## Prepare the next turn

```c
#include <stdio.h>
#include <vey/agents.h>

int main(void) {
    char *reply = vey_agents(
        "{\"op\":\"prepare\",\"depth\":\"auto\","
        "\"messages\":[{\"role\":\"user\",\"content\":\"Compare train routes\"}]}");
    if (!reply) return 1;
    puts(reply);  /* Synthetic example only. Real replies contain private messages. */
    vey_agents_free(reply);
    return 0;
}
```

Use the returned `system`, `messages` and `depth` to construct a provider request. After the response, call `advance` on the durable transcript. Resolve pending calls by ID and repeat until the SDK returns `done` or `stop`. Do not overwrite the original transcript with a compacted view.

- **Context** keeps the latest user turn and complete tool transactions. The client may pass authorized notes and a checkpoint. Omitting notes leaves cross-session retrieval off.
- **Progress** can use native model behavior, concise milestones or a separate reporter that receives only public events.
- **Research** builds independent worker requests and a source-aware merge. Short tasks often cost less and finish sooner with a single model.

Read the [integration contract](docs/integration.md), [evaluation results and limits](docs/evaluation.md), and [maintenance guide](docs/maintenance.md).

## Build and verify

Use a C++17 compiler with exceptions, CMake 3.20 or newer, and [nlohmann/json](https://github.com/nlohmann/json/releases/tag/v3.12.0) 3.11 or newer. An installed CMake package works. For a pinned single-header checkout set `-DVEY_JSON_INCLUDE_DIR=/path/to/include` where the directory contains `nlohmann/json.hpp`. No network fetch occurs during configuration.

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
```

Keep the JSON library's MIT notice when distributing a binary or bundled header. The SDK implementation is available under the [MIT license](LICENSE).
