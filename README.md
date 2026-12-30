# dsh-routerplus

**RouterPlus model provider and Pass console for DeepSeek Harness (DSH).**
Use one RouterPlus API key for every model provider in DSH, control provider routing per model, and — when signed in — see RouterPlus Pass billing, usage, logs and TTFB inside the DSH sidebar.

> Unofficial third-party plugin. Not affiliated with RouterPlus or DeepSeek.

## Features

- **RouterPlus as a DSH model provider** — registers the `dsh-routerplus` route. Models only appear in the DSH model picker after you enable them in the dashboard.
- **Model dashboard** — searchable catalog of all RouterPlus chat models with pricing (input / cached / output per 1M), context window, max output, input modalities (from the authenticated `GET /v1/models`) and lab.
- **Complete model capabilities in DSH** — the adapter reports each model's exact context window and output limit, its input modalities (`text`, `image`) and reasoning-effort controls (Off, Minimal, Low, Medium, High, Extra high, Max) for reasoning-capable models; known non-reasoning families (GPT-4/4.1, Mistral, Llama, Granite, Gemma 1–3, Morph, ScaleDown and similar) hide the effort selector.
- **Per-model provider routing** — for each model, toggle which providers may be used, drag them into order (or use the arrow buttons), and switch failover on or off. The plugin sends the result per request as `provider.only`, `provider.order` and `allow_fallbacks`. Models without an override use RouterPlus automatic routing. No server-side routing policy is created or changed.
- **Provider information** — list price, TTFB p50 (24h), uptime (24h) and data-retention policy for every provider serving a model, plus an advisory route preview from `POST /v1/route`.
- **Protocol dropdown** — Chat Completions (default), Responses, or Anthropic Messages, applied globally to DSH model requests.
- **RouterPlus Pass console (read-only, signed in)** — Overview (Pass allowance, spend per day, where spend went, recent requests), Usage grouped by model/provider/key for 24h/7d/MTD with TTFB p50 and success rate, Logs for the last 30 days with request details and cost breakdown, and the Pass page (used/remaining allowance, renewal, payment method, plans, credit balance).
- **Works without a Pass session** — API-key usage from `GET /v1/usage` (balance, credit, recent 20 attempts), model catalog and provider settings remain available. Pass tabs stay locked until you sign in.
- **Sidebar page and Settings section** — the dashboard is available from the DSH sidebar (on by default) and from DSH Settings → RouterPlus.

## Requirements

- DeepSeek Harness `>= 0.4.0-rc.1`
- Node.js `>= 22.19`
- A RouterPlus API key (`tm_vk_…`)
- Optional: a RouterPlus account with Pass for the signed-in console

## Install

From GitHub:

```sh
dsh plugin --profile web add github:xiryuudev/dsh-routerplus
```

Or from a local clone (useful for development):

```sh
dsh plugin --profile web add /absolute/path/to/dsh-routerplus
```

Restart the client or `dsh web` if the RouterPlus entry does not appear.

## Setup

1. Open **RouterPlus** in the DSH sidebar.
2. In **Settings**, paste your RouterPlus API key. It is stored in DSH credentials as `ROUTERPLUS_API_KEY` (an existing value is used automatically). The key is validated against `GET /v1/models` before saving.
3. Open **Models**, enable the models you want in the DSH model picker, and optionally configure providers per model.
4. Pick a model under **RouterPlus** in any conversation's model picker.

### Provider order

For a model, drag providers into the order you want and disable the ones you do not want. The order is saved per model and sent with every request:

```json
{
  "provider": {
    "only": ["provider-a", "provider-b"],
    "order": ["provider-a", "provider-b"],
    "allow_fallbacks": true
  }
}
```

Models without a saved override send no `provider` object and use RouterPlus automatic (cheapest-first) routing. **Reset to auto** removes the override. Pass-served models (for example `deepseek/deepseek-v4.1-flash-1214`) are detected from the route preview and shown read-only, because RouterPlus serves them through its `routerplus` deployment.

### RouterPlus Pass sign-in

Billing, Pass allowance, logs, TTFB and grouped usage are only available in the RouterPlus web console, which uses a browser session cookie. The plugin keeps a read-only copy of that session in DSH credentials (`ROUTERPLUS_SESSION`):

1. In **Settings → RouterPlus Pass**, click **Open RouterPlus sign-in** and sign in at `app.routerplus.com` in your browser.
2. Return to the plugin and click **Use browser session**. The host reads the RouterPlus cookies from a local Firefox/Zen (or unencrypted Chromium) profile and validates them with `GET /api/me`.
3. If automatic import is unavailable, click **Paste cookie** and paste the `tm_s=…` cookie from your browser's devtools.

The dashboard reads the server-rendered console pages (`/console`, `/console/usage`, `/console/logs`, `/console/pass`). It never writes to the console, changes billing, creates keys or edits routing policies. When the session expires, sign in again and re-import. **Sign out** removes the stored session.

## Privacy and security

- The API key and browser session are stored through the DSH credential service and are never written to plugin state, logs or the UI.
- The plugin has no telemetry. It talks only to `api.routerplus.com` and `app.routerplus.com`.
- HTTP routes are mounted under `/api/routerplus/v1` with DSH's authenticated route policy; the session cookie never leaves the host.
- State is stored in `~/.dsh/integrations/dsh-routerplus/state.json` (mode `0600`); catalog and latency caches live in the same directory.

## Development

```sh
npm install
npm run build   # builds lib/index.js (host) and lib/client.js (client)
npm test        # node:test unit tests
```

Source layout:

- `plugin-src/host/` — host plugin: LLM adapter, RouterPlus API client, catalog/model-page parser, console parser, browser-session import, HTTP routes, state store.
- `plugin-src/client/` — React dashboard (sidebar page and Settings section), styles and API client.
- `test/` — unit tests for parsers, provider controls, state, protocol translation and HTTP routes.

`lib/` is committed so the plugin installs without a build step.

## License

MIT
