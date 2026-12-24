/* Offline C ABI benchmark. See docs/integration.md for build commands. */
#include <vey/agents.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static char request[3 * 1024 * 1024];
static size_t bytes;

static void append(const char *text) {
    const size_t n = strlen(text);
    if (n >= sizeof request - bytes) exit(2);
    memcpy(request + bytes, text, n + 1);
    bytes += n;
}

int main(int argc, char **argv) {
    const int count = argc == 2 && !strcmp(argv[1], "count");
    const int prepare = argc == 2 && !strcmp(argv[1], "prepare");
    if (!count && !prepare && (argc != 2 || strcmp(argv[1], "route"))) {
        fprintf(stderr, "Usage: context_bench count|route|prepare\n");
        return 2;
    }
    append(prepare ? "{\"op\":\"prepare\"," : "{\"op\":\"context_route\",");
    append("\"budget\":1000000,");
    if (!prepare)
        append("\"route_longer\":true,\"routes\":["
               "{\"id\":\"short\",\"window\":128000,\"reserve\":8000},"
               "{\"id\":\"long\",\"window\":1048576,\"reserve\":48576}],");
    if (count) {
        append("\"estimated\":1000000}");
    } else {
        append("\"messages\":[");
        for (int i = 0; i < 250; ++i) {
            append("{\"role\":\"user\",\"content\":\"Review.\"},"
                   "{\"role\":\"assistant\",\"content\":\"");
            if (i == 125) append("KEEP_MIDDLE_MARKER ");
            for (int k = 0; k < 320; ++k) append("File 123. 文件。資料。");
            /* Calibrate this fixture to one million estimated input tokens. */
            if (!i)
                for (int k = 0; k < 5389; ++k) append("abc");
            append("\"},");
        }
        append("{\"role\":\"user\",\"content\":\"Summarize the records.\"}]}");
    }

    char *reply = vey_agents(request);
    const int valid = reply && strstr(reply, "\"ok\":true") &&
        (prepare ? (strstr(reply, "\"estimated_tokens\":1000000") &&
                    strstr(reply, "\"omitted_messages\":0") && strstr(reply, "KEEP_MIDDLE_MARKER"))
                 : (strstr(reply, "\"estimated\":1000000") && strstr(reply, "\"id\":\"long\"") &&
                    strstr(reply, "\"needs_compaction\":false")));
    vey_agents_free(reply);
    if (!valid) return 1;

    const int runs = count ? 10000 : 15;
    const clock_t start = clock();
    for (int i = 0; i < runs; ++i) {
        reply = vey_agents(request);
        if (!reply) return 1;
        vey_agents_free(reply);
    }
    const double ms = 1000.0 * (clock() - start) / CLOCKS_PER_SEC / runs;
    printf("%s: %zu request bytes, %d runs, %.4f CPU ms/call\n", argv[1], bytes, runs, ms);
    return 0;
}
