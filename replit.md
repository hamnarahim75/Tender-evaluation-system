# K-TenderEval

AI-Based Tender Evaluation & Eligibility Analysis Platform for Government of Karnataka procurement systems.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (port 8080, served at `/api`)
- Frontend: React + Vite (port 20009, served at `/`)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- **OpenAPI spec**: `lib/api-spec/openapi.yaml` — source of truth for all API contracts
- **DB schema**: `lib/db/src/schema/` — tenders, criteria, bidders, evaluations tables
- **API routes**: `artifacts/api-server/src/routes/` — dashboard, tenders, criteria, bidders, reports
- **AI evaluator**: `artifacts/api-server/src/lib/ai-evaluator.ts` — NLP-based criteria extraction + bidder evaluation engine
- **Frontend pages**: `artifacts/tender-platform/src/pages/`
- **Generated hooks**: `lib/api-client-react/src/generated/` (do not edit manually)
- **Generated Zod schemas**: `lib/api-zod/src/generated/` (do not edit manually)

## Architecture decisions

- **Contract-first API**: OpenAPI spec → Orval codegen → React Query hooks + Zod validators. All routes validated with generated Zod schemas, all frontend queries use generated hooks.
- **Async evaluation**: Criteria extraction and bidder evaluation are triggered synchronously (HTTP 200 immediately) then run in `setImmediate` to avoid blocking the request. Frontend should poll or re-fetch after a few seconds.
- **Rule-based NLP evaluation**: The AI evaluator uses regex pattern matching + keyword analysis to extract criteria from tender text and evaluate bidders. Designed to be swapped with an LLM (OpenAI) — same interface, same response shape.
- **Mandatory criteria logic**: A bidder is `not_eligible` if any mandatory criterion fails, `needs_review` if any criterion needs review, `eligible` only if all criteria pass.
- **Audit trail**: All criterion-level evaluation results (outcome, reasoning, confidence score, extracted value, expected value, source) are persisted in the `evaluations` table for full explainability.

## Product

- **Dashboard**: Live stats (total tenders, eligible/ineligible/review counts), recent tenders list, evaluation outcome pie chart.
- **Tenders list**: All tenders with status badges, search and filter by status.
- **Create tender**: Upload tender title, reference number, department, and paste document text for AI criteria extraction.
- **Tender detail**: View extracted eligibility criteria (financial/technical/compliance with mandatory flags), bidders list with status and scores, one-click "Evaluate All" button.
- **Add bidder**: Register a company and paste their submission document for AI evaluation.
- **Bidder detail**: Per-criterion evaluation cards showing required vs provided values, reasoning, confidence scores.
- **Evaluation report**: Full report with criteria list + bidder-wise breakdown, exportable as text file.

## User preferences

- No emojis in the UI
- Authoritative, government-procurement tone
- Information-dense layout, not generic blue — uses emerald green primary

## Gotchas

- Run `pnpm run typecheck:libs` before typechecking the api-server — the api-server depends on `@workspace/db` declarations built by `tsc --build`.
- Evaluation runs async after the API returns — the frontend should show "processing" state and re-fetch after a delay.
- `ListTendersStatus` type is defined inline in `tenders.tsx` (not imported from generated code) to avoid a deep import path issue.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
