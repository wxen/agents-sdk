#ifndef VEY_AGENTS_H
#define VEY_AGENTS_H
#ifdef __cplusplus
extern "C" {
#endif

/* UTF-8 JSON. Returns an owned, NUL-terminated JSON reply. See docs/integration.md. */
char *vey_agents(const char *request_json);
void vey_agents_free(char *reply);

#ifdef __cplusplus
}
#endif
#endif
