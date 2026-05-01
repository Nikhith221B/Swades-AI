import Link from "next/link";

async function getRuns() {
  const res = await fetch("http://localhost:3000/api/v1/runs", {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Failed to fetch runs");
  }

  return res.json();
}

export default async function Dashboard() {
  const data = await getRuns();

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Runs</h2>

      <div>
  <Link href="/dashboard/compare" className="rounded border px-3 py-2 inline-block">
    Open Compare View
  </Link>
</div>

      <div className="space-y-2">
        {data.runs.map((run: any) => (
          <Link
            key={run.id}
            href={`/dashboard/runs/${run.id}`}
            className="block rounded border p-3 hover:bg-gray-50"
          >
            <div><strong>ID:</strong> {run.id}</div>
            <div><strong>Strategy:</strong> {run.strategy}</div>
            <div><strong>Model:</strong> {run.model}</div>
            <div><strong>Status:</strong> {run.status}</div>
            <div><strong>Avg Score:</strong> {run.averageOverallScore}</div>
            <div><strong>Completed:</strong> {run.completedCases} / {run.totalCases}</div>
            <div><strong>Hallucinations:</strong> {run.hallucinationCount}</div>
            <div><strong>Input tokens:</strong> {run.inputTokens}</div>
            <div><strong>Output tokens:</strong> {run.outputTokens}</div>
            <div><strong>Cache read tokens:</strong> {run.cacheReadInputTokens}</div>
            <div><strong>Cache creation tokens:</strong> {run.cacheCreationInputTokens}</div>
            <div><strong>Cost USD:</strong> {run.totalCostUsd}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}