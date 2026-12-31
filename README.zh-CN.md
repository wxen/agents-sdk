# Agents SDK

[English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

在本地运行聊天循环。通过统一的 C 接口准备模型输入、检查工具调用是否完整、检索可选记忆并生成相互独立的研究任务。存储、网络、凭证、授权和取消由宿主应用处理。

[记忆检索](docs/integration.md#record-identifiers)支持区分相似的字母数字编号，并保留同一编号下与多个问题相关的信息。在本机排序时会核对笔记全文去重，无需在另一份索引里复制所有笔记。

[上下文路由](docs/integration.md#context-routing)可以在压缩前估算整段对话的长度。启用自动切换后，若当前模型的窗口不足，SDK 会按优先级推荐首个窗口更长、能容纳预算内输入且已获授权的模型。

使用[单轮规划](docs/integration.md#turn-planning)判断是否需要独立分析。可选的稳定提示词只列出已启用的标准能力，不拼入远程服务描述。

[正文相同的笔记](docs/integration.md#ranking-and-exact-duplicates)只计一次。多个来源都可用时，优先选择置顶项，再看标签是否匹配。检索和对话准备会返回选中来源的 ID。新增优先级较低的副本不会改变同分笔记的顺序。

模型看过结果后，在下一条消息里又两次请求读取同一份资料，宿主可以选择[重新读取一次](docs/integration.md#one-fresh-read-for-two-new-proposals)。发送前仍要核对权限和两个调用编号。

![选择上下文、处理工具调用并生成回答](assets/flow.zh-CN.svg)

## 准备下一轮对话

```c
#include <stdio.h>
#include <vey/agents.h>

int main(void) {
    char *reply = vey_agents(
        "{\"op\":\"prepare\",\"depth\":\"auto\","
        "\"messages\":[{\"role\":\"user\",\"content\":\"Compare train routes\"}]}");
    if (!reply) return 1;
    puts(reply);  /* 仅供演示，真实返回值可能包含私人消息。 */
    vey_agents_free(reply);
    return 0;
}
```

把返回的 `system`、`messages` 和 `depth` 交给模型适配器。收到回复后，向 `advance` 传入完整会话。按 ID 为每次待处理调用补齐结果，直到返回 `done` 或 `stop`。压缩后的内容只用于请求，原始记录应单独保留。

- 上下文会保留最新用户请求和完整的工具调用记录。只有传入已获授权的记忆时，才会进行跨会话检索。
- 进度显示支持模型原生方式、简短进展说明，或仅接收公开事件的独立描述模型。
- 研究模式可以拆分并行任务并汇总来源。简单任务通常在单模型下更快、更省。

[集成指南](docs/integration.md) · [评测结果与局限](docs/evaluation.md) · [维护指南](docs/maintenance.md)

## 构建与验证

需要开启异常支持的 C++17 编译器、CMake 3.20 或更高版本和 [nlohmann/json](https://github.com/nlohmann/json/releases/tag/v3.12.0) 3.11 或更高版本。使用单头文件时，请通过 `-DVEY_JSON_INCLUDE_DIR=/path/to/include` 指定包含 `nlohmann/json.hpp` 的目录。配置过程不会访问网络。

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
```

本 SDK 采用 [MIT 协议](LICENSE)。分发二进制或随附头文件时，请保留 JSON 库的 MIT 许可声明。
