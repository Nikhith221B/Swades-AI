# HEALOSBENCH Notes

## How to run

### Environment files

Create `apps/server/.env`:

```env
ANTHROPIC_API_KEY=your_key_here
DATABASE_URL=YOUR_DB_URL
BETTER_AUTH_SECRET=dev-secret-123456789-dev-secret-123456789
BETTER_AUTH_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3001
NODE_ENV=development
```

Create `apps/web/.env.local`:

```env
NEXT_PUBLIC_SERVER_URL=http://localhost:3000
```

Notes:

- The server runs on `http://localhost:3000`
- The web app runs on `http://localhost:3001`
- The Anthropic API key must stay server-side only

Install + run:

```bash
bun install
bun run db:push
bun run dev
bun run eval -- --strategy=zero_shot --limit=50 --force=true
```

### Start services

```bash
bun run dev
```

This starts:

- server on `http://localhost:3000`
- web app on `http://localhost:3001`

---

## Tests

Run tests with:

```bash
bun test apps/server/src/services/__tests__
```

---

## Architecture Overview

This evaluation harness consists of:

### Extraction

- Anthropic Haiku 4.5 (tool-use structured output)
- JSON Schema validation (AJV)
- Retry loop with validation feedback

### Evaluation

- Field-specific metrics (fuzzy, exact, set-F1)
- Hallucination detection via grounding check

### Runner

- Concurrency limit = 5
- Exponential backoff for 429
- Idempotent caching
- Resumable runs

### Persistence

- Postgres + Drizzle ORM
- Stores runs, cases, attempts

### Dashboard

- Runs list
- Run detail
- Compare view

---

## Results (50 cases)

| Strategy  | Avg Score | Hallucinations | Tokens (in/out) | Cost USD |
|----------|----------:|---------------:|----------------:|---------:|
| zero_shot | 0.6143 | 115 | 86k / 20k | 0.1865 |
| few_shot  | 0.5842 | 100 | 100k / 19k | 0.1998 |
| cot       | 0.6024 | 117 | 87k / 19k | 0.1873 |

All three full runs completed with:

- 0 schema-invalid final outputs
- 100% successful case completions

---

## Key Findings

- Zero-shot achieved the best overall score
- Few-shot reduced hallucinations but hurt accuracy
- CoT improved reasoning slightly but increased hallucinations

---

## Compare Insights

- Zero-shot beats CoT on most fields
- Few-shot is strongest for hallucination control
- CoT slightly better for plan generation

---

## Hallucination Detection

- Based on normalized substring + token overlap
- ICD codes excluded
- Simple but effective heuristic

---

## Idempotency

- Cache key: strategy + model + prompt hash + transcript
- Avoids repeated API calls
- Force flag bypasses cache

---

## Resumability

- Runs can resume from partial state
- Completed transcripts are skipped
- No duplicate work

---

## Concurrency & Backoff

- Max 5 concurrent requests
- 429 handled with exponential backoff

---

## Prompt Caching

- System prompt marked cacheable
- Cache metrics exposed
- No cache hits observed in forced runs

---

## Tests

10 tests covering:

- retry logic
- fuzzy matching
- F1 correctness
- hallucination detection
- idempotency
- rate limit backoff

---

## What I Cut

- UI polish
- semantic grounding model
- perfect cost accounting for cached runs

---

## What I’d Build Next

- stronger hallucination detection
- better diff UI
- improved run progress UX
- better cost tracking

---

## Final Recommendation

Ship **zero-shot** — best balance of accuracy, cost, and simplicity.
