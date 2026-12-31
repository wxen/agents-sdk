# Agents SDK

[English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

チャットの処理を端末上で組み立てる C++17 ライブラリです。共通の C API でモデル入力の準備、ツールの呼び出しと結果の照合、任意の記憶検索、調査タスクの分割ができます。保存、通信、認証、許可、キャンセルはアプリ側が担当します。

[メモリ検索](docs/integration.md#record-identifiers)は英数字の識別子をひとまとまりで照合し、同じ項目の複数の情報を探せます。端末上でメモの全文を比較して重複を除きます。別の索引にすべての本文を複製する必要はありません。

[コンテキストのルーティング](docs/integration.md#context-routing)では、圧縮前に会話全体の長さを見積もれます。自動切り替えを有効にすると、現在のモデルの容量が足りないときに、許可済みのモデルを優先順に調べます。より長い文脈を扱え、予算内の入力が収まる最初の候補を返します。

[ターンの計画](docs/integration.md#turn-planning)では、主モデルだけで回答するか、独立した分析を追加するかを提案します。安定した指示文には、有効な標準機能のみを列挙できます。

[本文が同じメモ](docs/integration.md#ranking-and-exact-duplicates)は一度だけ数えます。利用できる候補のうち、ピン留めしたメモを優先し、次にラベルの一致を確認します。検索時も会話の準備時も、選んだメモの ID を返します。優先度の低いコピーを追加しても、同点のメモの順序は変わりません。

一度読んだ資料をモデルが次のメッセージで二度求めた場合、ホストは[一度だけ読み直す](docs/integration.md#one-fresh-read-for-two-new-proposals)ことができます。実行前に権限と両方の呼び出し ID を確認します。

![文脈を選び、ツールを呼び出して回答をまとめる](assets/flow.ja.svg)

## 次のターンを準備する

```c
#include <stdio.h>
#include <vey/agents.h>

int main(void) {
    char *reply = vey_agents(
        "{\"op\":\"prepare\",\"depth\":\"auto\","
        "\"messages\":[{\"role\":\"user\",\"content\":\"Compare train routes\"}]}");
    if (!reply) return 1;
    puts(reply);  /* サンプル専用です。実際の応答には個人情報が含まれます。 */
    vey_agents_free(reply);
    return 0;
}
```

戻り値の `system`、`messages`、`depth` をモデルのアダプターに渡します。応答後は完全な履歴で `advance` を呼び出し、未処理の呼び出しに対応する結果を ID ごとに追加します。`done` または `stop` で終了します。圧縮した履歴で元の履歴を上書きしないでください。

- 直近の依頼とツールの呼び出しから結果までをひとまとまりで保持します。許可された記憶を渡した場合に限り、会話をまたいで検索します。
- 進捗は通常表示、短い経過報告、公開イベントだけを受け取る別モデルによる説明から選べます。
- 調査では並行タスクの分割と出典を含む集約ができます。短い依頼では、単一モデルの方が速く低コストな場合があります。

[組み込みガイド](docs/integration.md) · [評価結果と限界](docs/evaluation.md) · [保守ガイド](docs/maintenance.md)

## ビルドとテスト

例外処理を有効にした C++17 コンパイラー、CMake 3.20 以上、[nlohmann/json](https://github.com/nlohmann/json/releases/tag/v3.12.0) 3.11 以上を用意します。単一ヘッダーを使う場合は、`nlohmann/json.hpp` を含むディレクトリを `-DVEY_JSON_INCLUDE_DIR=/path/to/include` で指定してください。構成時のネットワーク通信はありません。

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
```

SDK は [MIT ライセンス](LICENSE) で公開されています。バイナリやヘッダーを再配布する場合は JSON ライブラリの MIT 表示を保持してください。
