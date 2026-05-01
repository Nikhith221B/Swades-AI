type CompareResponse = {
    runA: {
      id: string;
      label: string;
      strategy: string;
      model: string;
    };
    runB: {
      id: string;
      label: string;
      strategy: string;
      model: string;
    };
    sharedCaseCount: number;
    perField: Record<
      string,
      {
        runA: number;
        runB: number;
        delta: number;
        winner: "runA" | "runB" | "tie";
      }
    >;
    perCase: Array<{
      transcriptId: string;
      runAOverall: number;
      runBOverall: number;
      delta: number;
      winner: "runA" | "runB" | "tie";
      runAHallucinations: number;
      runBHallucinations: number;
    }>;
  };
  
  type PageProps = {
    searchParams: Promise<{
      runA?: string;
      runB?: string;
    }>;
  };
  
  async function getRuns() {
    const res = await fetch("http://localhost:3000/api/v1/runs", {
      cache: "no-store",
    });
  
    if (!res.ok) throw new Error("Failed to fetch runs");
    return res.json();
  }
  
  async function getCompare(runA: string, runB: string): Promise<CompareResponse> {
    const res = await fetch(
      `http://localhost:3000/api/v1/compare?runA=${encodeURIComponent(runA)}&runB=${encodeURIComponent(runB)}`,
      { cache: "no-store" },
    );
  
    if (!res.ok) throw new Error("Failed to fetch compare data");
    return res.json();
  }
  
  function fmt(value: number) {
    return value.toFixed(4);
  }
  
  function winnerLabel(
    winner: "runA" | "runB" | "tie",
    runALabel: string,
    runBLabel: string,
  ) {
    if (winner === "runA") return runALabel;
    if (winner === "runB") return runBLabel;
    return "Tie";
  }
  
  export default async function ComparePage({ searchParams }: PageProps) {
    const params = await searchParams;
    const runsData = await getRuns();
    const runs = runsData.runs as any[];
  
    const runA = params.runA ?? runs[0]?.id;
    const runB = params.runB ?? runs[1]?.id;
  
    const compare =
      runA && runB && runA !== runB ? await getCompare(runA, runB) : null;
  
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Compare Runs</h1>
          <p>Pick two runs and compare which one wins by field.</p>
        </div>
  
        <form className="flex flex-wrap gap-4" action="/dashboard/compare" method="get">
          <div>
            <label className="mb-1 block font-medium">Run A</label>
            <select name="runA" defaultValue={runA} className="rounded border p-2">
              {runs.map((run) => (
                <option key={run.id} value={run.id}>
                  {run.id} | {run.strategy} | {run.model}
                </option>
              ))}
            </select>
          </div>
  
          <div>
            <label className="mb-1 block font-medium">Run B</label>
            <select name="runB" defaultValue={runB} className="rounded border p-2">
              {runs.map((run) => (
                <option key={run.id} value={run.id}>
                  {run.id} | {run.strategy} | {run.model}
                </option>
              ))}
            </select>
          </div>
  
          <div className="flex items-end">
            <button type="submit" className="rounded border px-4 py-2">
              Compare
            </button>
          </div>
        </form>
  
        {!compare ? (
          <div className="rounded border p-4">
            Select two different runs to compare.
          </div>
        ) : (
          <>
            <div className="rounded border p-4">
              <div><strong>Run A:</strong> {compare.runA.label}</div>
              <div><strong>Run B:</strong> {compare.runB.label}</div>
              <div><strong>Shared cases:</strong> {compare.sharedCaseCount}</div>
            </div>
  
            <div className="rounded border p-4">
              <h2 className="mb-3 text-xl font-semibold">Field Winners</h2>
              <div className="space-y-3">
                {Object.entries(compare.perField).map(([field, value]) => (
                  <div key={field} className="rounded border p-3">
                    <div><strong>{field}</strong></div>
                    <div>Run A: {fmt(value.runA)}</div>
                    <div>Run B: {fmt(value.runB)}</div>
                    <div>Delta (B - A): {fmt(value.delta)}</div>
                    <div>
                      <strong>Winner:</strong>{" "}
                      {winnerLabel(value.winner, compare.runA.label, compare.runB.label)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
  
            <div className="rounded border p-4">
              <h2 className="mb-3 text-xl font-semibold">Biggest Case Differences</h2>
              <div className="space-y-3">
                {compare.perCase.map((item) => (
                  <div key={item.transcriptId} className="rounded border p-3">
                    <div><strong>{item.transcriptId}</strong></div>
                    <div>Run A overall: {fmt(item.runAOverall)}</div>
                    <div>Run B overall: {fmt(item.runBOverall)}</div>
                    <div>Delta (B - A): {fmt(item.delta)}</div>
                    <div>
                      <strong>Winner:</strong>{" "}
                      {winnerLabel(item.winner, compare.runA.label, compare.runB.label)}
                    </div>
                    <div>
                      Hallucinations A/B: {item.runAHallucinations} / {item.runBHallucinations}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }