# Long Tail for Temporal

## Temporal solves reliability. Long Tail solves uncertainty.

Sooner or later, your workflow waits on something outside its control: a reviewer's approval, an agent's answer, a machine's finished cycle. Call `conditional()` there. The work lands in a role's queue, someone resolves it, and the answer comes back to your workflow as a typed value. Temporal keeps owning time, retries and history.

```bash
npm install @hotmeshio/long-tail-temporal
```

```ts
// workflows.ts
import { conditional } from '@hotmeshio/long-tail-temporal/workflow';

export async function reviewOrder(orderId: string) {
  const decision = await conditional<{ approved: boolean }>(`review-${orderId}`, {
    role: 'reviewer',
    type: 'order-review',
    metadata: { orderId },
    timeout: '48h',
  });
  if (!decision) return 'expired or cancelled';
  return decision.approved ? 'approved' : 'rejected';
}

// worker.ts: start Long Tail, then register its activities beside your own
const lt = { client: createClient({ auth: { userId: workflowBotId } }) };
activities: { ...activities, ...longTailActivities(lt) }
```

## What you get

- **Queues by role.** Each wait lands in a role's queue, filtered and counted by its `metadata` facets.
- **Forms.** The role's schema renders the form and validates every answer before it reaches the workflow.
- **Claims.** A person claims an item before working it, so two people never work one item.
- **Deadlines.** `timeout` becomes the escalation's SLA; on expiry the workflow gets `null`.
- **Resets.** A wait follows its workflow through a Temporal reset, and the escalation of a run that ended is cancelled.
- **A dashboard.** Queues, escalation detail, your Temporal executions and their timelines, and a link into the Temporal UI.
- **API and MCP.** Anything a person does, a service or an agent can do over HTTP or MCP, under the same permissions. Workflows call MCP tools with `tools.call(server, tool, args)`.
- **Invoke and schedules.** Register a workflow and start it from the dashboard, HTTP, MCP or a cron schedule.

`conditional()` returns the payload, `false` when the wait expired, or `null` when it was cancelled, the same as on HotMesh. `withResolution: true` adds who resolved it and when, and `conditionalOutcome()` returns the raw record. Batches, accumulators, signal keys, assignment, lineage and form prefill are options on the same call. Machine line workflows import their contracts from `@hotmeshio/long-tail/machines/contracts`, which fits the workflow bundle.

## Run it

```bash
docker compose up -d --build
```

This runs Postgres, Temporal, the Temporal UI (http://localhost:8080), Long Tail (http://localhost:3200, `superadmin` / `l0ngt@1l`) and two example workers. Each worker runs Long Tail in its own process ([`examples/long-tail.ts`](examples/long-tail.ts)), on the same database as the dashboard:

- [`examples/review-order`](examples/review-order): a review, a two-sided inspection, an approvals accumulator, and a count of pending reviews through an MCP tool.
- [`examples/machine-line`](examples/machine-line): units moving station to station as handoff rows, machine commands such as a changeover, and a watch that sleeps until a machine finishes.

Start a review, resolve it in the dashboard, and the workflow finishes:

```bash
docker compose exec worker npx tsx examples/review-order/start-workflow.ts order-1
```

The Long Tail image reads `TEMPORAL_ADDRESS`, `TEMPORAL_NAMESPACE`, `TEMPORAL_UI_URL`, `DATABASE_URL` (or `POSTGRES_*`), `JWT_SECRET`, `LT_ADMIN_USER`, `LT_ADMIN_PASSWORD` and `LT_START_CONFIG`: JSON files, comma separated, that register workflows and declare roles.

## Deploy it

Long Tail runs in the worker's process, on its own Postgres database; Temporal keeps its state in the Temporal service. The worker starts Long Tail, then passes its SDK client to the activities. They call Long Tail's functions directly, with the same validation and role checks as the HTTP API.

```ts
import { start, createClient } from '@hotmeshio/long-tail';
import { temporalProvider } from '@hotmeshio/long-tail-temporal/provider';

await start({
  database: { connectionString: process.env.DATABASE_URL },
  server: { enabled: false },
  durable: { provider: temporalProvider({ address, namespace, apiKey }) },
});

const lt = { client: createClient({ auth: { userId: workflowBotId } }) };
activities: { ...activities, ...longTailActivities(lt), ...longTailTools(lt) }
```

`workflowBotId` is a Long Tail bot account with write access to the roles your workflows use. The process that serves the dashboard and API calls the same `start()` on the same database with `server: { port }`; it can be the worker's process or a second service.

## Learn more

- [hotmesh.io](https://hotmesh.io)
- [Temporal](https://hotmesh.io/docs/engines/temporal): setup, workers, invoke and schedules
- [conditional()](https://hotmesh.io/docs/build/conditional): options, return values and signal keys
- [Batches and accumulators](https://hotmesh.io/docs/build/batches-and-accumulators)
- [Forms](https://hotmesh.io/docs/build/forms), [MCP](https://hotmesh.io/docs/build/mcp) and [Machines](https://hotmesh.io/docs/build/machines)
- [Durable providers](https://hotmesh.io/docs/engines/providers): the contract between Long Tail and an engine

## Development

```bash
npm install
npm test                    # unit tests, with the Temporal test server
npm run test:integration    # Long Tail and Temporal in process, by SDK and over HTTP; uses the compose Postgres on port 5426
npm run test:e2e            # the compose stack over HTTP: machine line, MCP tools and schedules
./scripts/smoke.sh          # two reviews on the compose stack
npm run build
```

To release, bump `version` in `package.json` and merge to `main`. CI publishes it to npm, tags it and creates a GitHub release.

## License

See [LICENSE](LICENSE).
