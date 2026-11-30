# Agentic Infrastructure Setup (Documentation)

This document defines infrastructure and runtime configuration for the upcoming agentic feature while preserving current repository constraints.

## Runtime topology

- Frontend (React/Vite) calls only `/api/*`.
- Azure Functions host:
  - Agent chat endpoints
  - MCP endpoints
  - Existing Family Butler API endpoints
- Supabase remains the system of record.
- LLM provider APIs are called from server-side functions only.

## Environment variables (API runtime)

Add these in Azure Static Web Apps **Application settings** (not in source control):

- `LLM_PROVIDER=openai`
- `OPENAI_API_KEY=<secret>`
- `OPENAI_MODEL_CHAT=<model name, e.g. gpt-4.1>`
- `OPENAI_MODEL_VISION=<model name>`
- `AGENT_MAX_FILE_BYTES=<numeric limit>`
- `AGENT_MAX_FILES_PER_MESSAGE=<numeric limit>`
- `AGENT_MAX_REQUEST_BYTES` (30 MiB), `AGENT_MAX_TOTAL_FILE_BYTES` (20 MiB), and text/history limits
- `AGENT_MAX_TOOL_CALLS_PER_RESPONSE`, `AGENT_MAX_TOOL_CALLS_PER_TURN`, `AGENT_MAX_TOOL_RESULT_CHARS`, `AGENT_MAX_OUTPUT_TOKENS`, and `AGENT_MAX_EXECUTION_MS`
- `AGENT_USER_DAILY_LIMIT`, `AGENT_HOUSEHOLD_DAILY_LIMIT`, `AGENT_USER_CONCURRENCY_LIMIT`, and `AGENT_HOUSEHOLD_CONCURRENCY_LIMIT`
- `AGENT_RESERVATION_TIMEOUT_SECONDS` (stale-execution cleanup window)

Keep existing Supabase variables:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`

## Storage and file handling

Recommended options for attachment payloads:

1. Supabase Storage bucket (preferred for alignment with existing stack), or
2. Azure Blob Storage (if operationally preferred later).

Minimum controls:

- random/object-id file naming
- MIME + extension validation
- max-size enforcement before provider call
- metadata persistence in DB for auditability

The chat function enforces the raw body size when exposed by the runtime and the request-size header when present, plus decoded and aggregate attachment sizes, canonical base64, supported file signatures, attachment count, and bounded message/history lengths. Azure Functions may parse HTTP request bodies before invoking the JavaScript handler, so the handler cannot reject by body size before that host-level parse; configure the hosting ingress limit as well. Defaults permit up to four 5 MiB files (20 MiB decoded total) and a 30 MiB request.

## Agent usage budget

Apply `/docs/sql/agent-execution-budget.sql` to the Supabase database before enabling the updated chat function. Its security-definer RPCs reserve and release executions atomically across API instances. Reservations count toward rolling 24-hour per-user and per-household request limits; unfinished reservations stop counting toward concurrency after the configured stale-reservation timeout. Keep the RPCs restricted to `service_role` and configure the limits in server-side Azure application settings.

The defaults are 40 requests per user and 100 requests per household per rolling 24 hours. A request here means one chat execution reserved by the API, not a token: it is counted once regardless of how many prompt or response tokens it uses. These settings do not enforce a household token budget. `AGENT_MAX_OUTPUT_TOKENS` separately caps generated output per model response.

To raise the household request limit, set `AGENT_HOUSEHOLD_DAILY_LIMIT` to the desired positive integer in Azure Static Web Apps **Application settings** (for example, `250`). The per-user limit applies as well, so raise `AGENT_USER_DAILY_LIMIT` too if users should be able to exceed its default of 40. These settings are read by the API at startup; restart or redeploy the app if the new values are not picked up.

## Operational safeguards

- Per-user rate limiting for chat and MCP tool calls.
- Request/response correlation IDs in logs.
- Centralized error mapping to safe client messages.
- Timeouts and retries for provider API calls.

## CI/CD compatibility notes

- Keep all new APIs as Azure Function handlers (`function.json` + `index.js`).
- Do not introduce long-running Node HTTP server processes.
- Keep secrets out of repository and out of frontend runtime bundles.

## Rollout plan (phased)

1. Phase 1: Agent chat (text only) with OpenAI provider.
2. Phase 2: Attachments (PDF/image) with validation and storage.
3. Phase 3: MCP read-only tools.
4. Phase 4: MCP write tools with audit logs and stricter quotas.
