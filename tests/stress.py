"""Pipe deterministic, malformed JSON to an already-built CLI. No network calls."""
import json
import os
import random
import subprocess
import sys


def sample(generator, depth):
    if depth <= 0 or generator.random() < 0.3:
        return generator.choice([
            {}, [], True, False, None, generator.randrange(-10, 30), "中Aあ", "#👋", "",
            "Aa1" * generator.randrange(1, 40)
        ])
    if generator.random() < 0.4:
        return [sample(generator, depth - 1) for _ in range(generator.randrange(5))]
    keys = ("op tools params messages id _meta type inputSchema content source key tags mode "
            "name arguments version nextCursor query depth memory_limit max_calls output "
            "method role text index").split()
    return {generator.choice(keys): sample(generator, depth - 1) for _ in range(generator.randrange(7))}


def main(cli):
    generator = random.Random(4891)
    operations = "advance prepare retrieve topic progress research merge".split()
    cases = []
    for _ in range(2000):
        message = sample(generator, 4)
        if not isinstance(message, dict):
            message = {"messages": message, "tools": message}
        message["op"] = generator.choice(operations)
        cases.append(json.dumps(message, ensure_ascii=False))
    for _ in range(200):
        text = json.dumps(sample(generator, 6), ensure_ascii=False)
        cases.append(text[:generator.randrange(1, len(text) + 1)])
    result = subprocess.run(
        [cli], input=("\n".join(cases) + "\n").encode(), stdout=subprocess.PIPE,
        stderr=subprocess.PIPE, timeout=90, check=True,
        env={**os.environ, "UBSAN_OPTIONS": "halt_on_error=1", "ASAN_OPTIONS": "halt_on_error=1"}
    )
    lines = result.stdout.splitlines()
    if result.stderr or len(lines) != len(cases):
        raise RuntimeError("Unexpected output from the CLI")
    for line in lines:
        if not isinstance(json.loads(line)["ok"], bool):
            raise ValueError("Invalid JSON response")
    print(f"{len(lines)} inputs completed")


if __name__ == "__main__":
    main(sys.argv[1])
