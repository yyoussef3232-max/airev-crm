# OnDemand Analytics — Self-Hosted Mixpanel

Product analytics for OnDemand, built on the same Supabase project as the CRM.
Events flow from your product into Postgres; the **Analytics** tab in this app
is the dashboard (KPIs, trends, top events, funnels, live feed).

```
OnDemand app → od-analytics.js SDK → Supabase Postgres → Analytics tab (this app)
```

---

## Setup (10 min)

### 1. Create the analytics schema

In Supabase Dashboard → **SQL Editor** → **New Query**, paste the entire
contents of `src/supabase/analytics-schema.sql` and run it. This creates:

- `analytics_events` — the event store (indexed by time, event name, user)
- Row Level Security: **anyone can insert** (the SDK writes with the public
  anon key, like a Mixpanel project token), **only signed-in team members can read**
- SQL functions the dashboard calls: totals, daily/hourly stats, top events,
  event names, and a sequential funnel
- Realtime on `analytics_events` for the live feed

### 2. Embed the SDK in OnDemand

The SDK is served by this app at `/od-analytics.js` (it lives in `public/`,
so after deploy it's at `https://YOUR-CRM-DOMAIN/od-analytics.js`). Add to
OnDemand's HTML:

```html
<script src="https://YOUR-CRM-DOMAIN/od-analytics.js"></script>
<script>
  od.init("https://YOURPROJECT.supabase.co", "SUPABASE_ANON_KEY", { app: "ondemand" });
</script>
```

You can also copy `public/od-analytics.js` directly into OnDemand's codebase —
it has zero dependencies.

### 3. Track things

```js
// Automatic: $pageview is tracked on load and on SPA route changes.

// After a user signs in — ties all their events together:
od.identify("user_123", { plan: "pro" });

// Anywhere in the product:
od.track("Request Created", { category: "delivery", value: 40 });
od.track("Checkout Completed", { plan: "pro", amount: 99 });

// On logout:
od.reset();
```

Open the **Analytics** tab in this app and events appear in the live feed
within seconds.

---

## SDK reference

| Call | What it does |
|---|---|
| `od.init(url, anonKey, opts?)` | Start the SDK. `opts.app` tags events (default `"ondemand"`); `opts.trackPageviews: false` disables auto page views. |
| `od.track(name, props?)` | Record an event. Props are stored as JSON and queryable later. |
| `od.identify(id, props?)` | Set the user's identity after login. Sends an `$identify` event carrying the previous anonymous device id (`$anon_id`) for stitching. |
| `od.reset()` | Clear identity + session on logout. |

Behavior details:

- **Device id** persists in `localStorage` (`od_device_id`) — anonymous users
  are still counted consistently across visits.
- **Sessions** roll over after 30 minutes of inactivity.
- **Batching**: events queue and flush every 3 s (or at 25 events). When the
  tab is hidden or closed, the queue is flushed with `sendBeacon` so nothing
  is lost.
- **Auto-collected properties** (Mixpanel-style `$` prefix): `$url`, `$path`,
  `$referrer`, `$browser`, `$os`, `$device`, `$screen_width/height`, `$lib`.

## Instrumenting OnDemand

The dashboard is only as good as the events you send. This is the recommended
taxonomy for OnDemand — consistent naming ("Object Action") and a small set of
properties make every chart, funnel, and breakdown work immediately.

### Frontend (in OnDemand's web app)

```js
// Identity — the moment a user signs in or a session restores:
od.identify(user.id, { plan: user.plan });

// Core product events:
od.track("Signup Completed", { method: "google" });
od.track("Agent Opened",     { agent: "seo-writer", source: "marketplace" });
od.track("Chat Started",     { agent: "seo-writer" });
od.track("Feature Used",     { feature: "export-pdf" });
od.track("Plan Upgraded",    { plan: "pro", amount: 99 });

// On logout:
od.reset();
```

### Backend (agent calls, API usage)

Agent executions happen server-side, so track them server-side — same table,
same anon key, plain HTTP. Node example:

```js
async function track(event, distinctId, props = {}) {
  await fetch(`${process.env.SUPABASE_URL}/rest/v1/analytics_events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: process.env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}`,
      Prefer: "return=minimal",
    },
    body: JSON.stringify([{
      app_id: "ondemand",
      event_name: event,
      distinct_id: String(distinctId),
      properties: { ...props, $lib: "od-server" },
    }]),
  }).catch((e) => console.error("analytics:", e.message));
}

// In your agent execution handler:
await track("Agent Call", userId, {
  agent: agentName,
  model: "gpt-4o",
  plugin: pluginName,         // when a plugin/tool is involved
  tokens: usage.total_tokens,
  latency_ms: elapsed,
  status: "success",          // or "error"
});
```

The property names `model`, `agent`, `plugin`, `feature`, and `tokens` are
special: the Users explorer builds its per-user profile sections (models used,
agents used, plugins used, token spend) from exactly these keys, and `tokens`
is summed into total/per-user/per-model token-spend metrics.

```js
```

Use the same user id in `od.identify()` (frontend) and `distinct_id`
(backend) so unique-user counts line up across both.

### What the dashboard answers once these flow

| Question | Where |
|---|---|
| DAU / WAU / MAU and growth vs prior period? | Growth tiles (top of dashboard) |
| Do users come back? (investor slide material) | Weekly retention cohort grid |
| How many unique users this week? | KPI tiles / trend chart (Users) |
| How many agent calls, and trending how? | Top events + trend |
| Which agents get used the most? | **Breakdown**: `Agent Call` by `agent` |
| Which features are used, by how many people? | **Breakdown**: `Feature Used` by `feature` |
| Which pages do people actually visit? | **Breakdown**: `$pageview` by `$path` |
| Do signups convert to agent usage? | **Funnel**: Signup Completed → Agent Call |
| What's happening right now? | Live feed |
| What is user X doing — models, agents, plugins, tokens? | **Users** table → click a user |
| Who are the heaviest users / token spenders? | **Users** table (ranked, searchable) |
| Total token spend this period? | Tokens spent KPI tile |

## Dashboard features

- **Growth section (as of today)** — DAU/WAU/MAU with period-over-period
  growth deltas, stickiness (DAU/MAU), and weekly retention cohorts.
- **Date range filter** — today (hourly), last 7/30/90 days; scopes everything
  below it.
- **KPIs** — events, unique users, sessions, events per user.
- **Trend chart** — events or unique users over time, with hover readout and a
  table view.
- **Top events** — ranked by volume with unique-user counts.
- **Feature usage breakdown** — split any event (or all events) by any
  property: agent calls by agent, feature usage by feature, page views by path.
- **Users explorer** — searchable per-user table (events, sessions, tokens,
  last seen); click any user for their full profile: top events, models,
  agents, plugins, features, pages, and a recent-activity feed.
- **Funnels** — pick 2–5 events; conversion is computed server-side with
  sequential matching (a user must do step N *after* step N−1), like Mixpanel.
  Step choices are remembered per browser.
- **Live feed** — events stream in via Supabase Realtime as they happen.

## Notes & limits

- The anon key being public is by design (same model as a Mixpanel token).
  RLS makes the table write-only for the public; reads require team sign-in.
- Aggregations are SQL functions, so the dashboard stays fast well past
  hundreds of thousands of events. At Supabase free-tier limits (500 MB),
  expect room for roughly 1–2 M events; add a retention cron or upgrade
  after that.
- To track a second product, pass a different `app` in `od.init` — events are
  tagged by `app_id` (dashboard filtering by app is a natural next step).
