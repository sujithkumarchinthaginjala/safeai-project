# Service Pulse

A morning operations brief for eight services. In the latest week of the supplied October 2026 snapshot, Search handled 41,386 fewer requests yet logged **28,661 more failures**. Open **View Search** to inspect the seven daily reports behind that finding.

## Run locally

With **Node.js 20.19+** and npm installed, run this from the cloned repository:

```sh
npm run demo
```

Open **http://127.0.0.1:3000**. The command installs the locked dependencies, type-checks the project, builds the interface and starts one local server. The first run requires internet access for npm. The application reads the bundled dataset and requires no account or API key. Set `PORT` to choose a different port.

After installation, use `npm test` for the tests or `npm run dev` for development with live updates.

## Deploy to Netlify

The repository includes [netlify.toml](netlify.toml) and a Netlify Functions v2 endpoint at `netlify/functions/api.ts` for `/api/*`:

- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Functions directory:** `netlify/functions` (bundled with `esbuild`)

Connect this repository in Netlify (or deploy with `netlify deploy --prod` after building) with no extra environment variables or API keys required.

![Service Pulse morning brief showing the Search regression, fleet totals and service ranking](docs/morning-brief.png)

## A 30-second walkthrough

1. Read **Weekly focus**. Search rose from 13,495 failures out of 1,605,568 requests (17–23 Oct) to 42,156 out of 1,564,182 (24–30 Oct). Its error rate increased by 1.85 percentage points.
2. Open **Search & reporting** in the service directory to see Search and Reports together. Open **Search** for the service brief. Its header identifies the category, raw ID and observed region. On a phone, **Browse services** opens the same directory.
3. Select **All 30 days**. Search spend has 29 usable daily values. Open **Data notes** to see why. Page through the daily evidence in newest-first order. The URL keeps the service, period and page, and the cards keep their full-period totals.

[View an example service brief with paginated daily evidence](docs/service-brief.png).

## How the numbers work

- **Failed requests** sums the reported error counts. **Error rate** is total errors divided by total requests on rows with a valid pair. Zero traffic yields an unavailable rate.
- **Reported spend** sums integer cents. The UI marks partial totals and shows a dash when every value is unavailable.
- **Weekly focus** ranks services by absolute percentage-point increase in error rate. A service needs complete traffic reports in both seven-day windows and a nonzero denominator in each. The periods end on the last date in the file. A positive change is a reason to investigate, not a diagnosis.
- **Daily p95 latency** comes directly from a service-region report. The file lacks the request distribution needed to calculate a fleet-wide or multi-day p95.

## Data decisions

The original [challenge dataset](https://hiring.safeai.global/datasets/service-usage.json) is bundled unchanged in `data/service-usage.json`. The API uses 238 of 241 raw records. For this daily snapshot, an observed service-region pair is expected to report once per calendar day.

| Observation | Handling |
| --- | --- |
| Identical payments report on 12 Oct | Count one copy. |
| `Payments-API` collides with a different `payments-api` report on 19 Oct after normalizing case | Exclude both conflicting versions. Source order cannot resolve ownership. |
| No web-gateway report on 19 Oct | Preserve the gap. Exclude this service and payments from the affected week-over-week comparison. |
| Search cost is −$130.28 on 9 Oct | Treat as unavailable pending confirmation of a credit. Keep that day's requests, errors and latency. |
| Missing daily p95 for media-resize on 5 Oct and auth-api on 15 Oct | Show a dash for latency. Keep other fields. |

## Code and checks

`server/services/usage.ts` cleans the input and computes the brief. `server/app.ts` validates HTTP filters and serves the result. React renders that response in `src/` (`src/components/`, `src/utils/`, `src/styles/`). The client uses the server response type without importing the raw dataset. Express serves the built page and the API from the same origin.

Try `GET /api/usage?service=search&period=week`. Omit `service` for the fleet. Use `period=all` for the entire snapshot. Responses include totals, coverage, service comparisons, chart points, service-level daily evidence and quality notes. Unsupported service or period values return HTTP 400.

`GET /api/catalog` returns functional groups, display names, service IDs and observed regions. The category labels and purpose descriptions are editorial interpretations of the IDs. New unmapped services appear under **Other services**. Use `?category=finance&page=1` on the usage endpoint for a category rollup, or `?service=search&period=all&page=2` for daily evidence. Choose either a category or a service. Paging returns up to five ranked services or seven daily records with the page count and row range. Out-of-range positive pages resolve to the last page. Omitting `page` preserves the original unpaged response and ordering.

`npm test` covers normalization, duplicates, conflicting reports in either order, regional identity, missing values, zero traffic, weighted aggregation, filtering and the actual Search comparison. The route tests call a real HTTP listener. `npm run build` performs strict TypeScript checks before creating the production bundle.

**AI collaboration.** Codex helped inspect the raw reports, revise the metrics, implement the app and validate the result. The initial plan proposed averaging daily p95s. Reviewing the available data led to displaying the original daily measurements instead.

**One change with more time.** Add a stable report ID and revision history at ingestion. That would let an operator trace both 19 Oct payment records to their source, resolve ownership and recover the missing coverage.
