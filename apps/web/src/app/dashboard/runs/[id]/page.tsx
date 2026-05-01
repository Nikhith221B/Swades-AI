type PageProps = {
    params: Promise<{ id: string }>;
  };
  
  async function getRunDetail(id: string) {
    const res = await fetch(`http://localhost:3000/api/v1/runs/${id}`, {
      cache: "no-store",
    });
  
    if (!res.ok) {
      throw new Error("Failed to fetch run detail");
    }
  
    return res.json();
  }
  
  export default async function RunDetailPage({ params }: PageProps) {
    const { id } = await params;
    const data = await getRunDetail(id);
  
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Run Detail</h1>
          <p>{data.run.id}</p>
        </div>
  
        <div className="rounded border p-4">
          <div><strong>Strategy:</strong> {data.run.strategy}</div>
          <div><strong>Model:</strong> {data.run.model}</div>
          <div><strong>Status:</strong> {data.run.status}</div>
          <div><strong>Average Score:</strong> {data.run.averageOverallScore}</div>
          <div><strong>Hallucinations:</strong> {data.run.hallucinationCount}</div>
          <div><strong>Input tokens:</strong> {data.run.inputTokens}</div>
          <div><strong>Output tokens:</strong> {data.run.outputTokens}</div>
          <div><strong>Cache read tokens:</strong> {data.run.cacheReadInputTokens}</div>
          <div><strong>Cache creation tokens:</strong> {data.run.cacheCreationInputTokens}</div>
          <div><strong>Cost USD:</strong> {data.run.totalCostUsd}</div>
        </div>
  
        <div>
          <h2 className="text-xl font-semibold">Cases</h2>
          <div className="space-y-3">
            {data.cases.map((item: any) => (
              <div key={item.id} className="rounded border p-3">
                <div><strong>Transcript:</strong> {item.transcriptId}</div>
                <div><strong>Success:</strong> {String(item.success)}</div>
                <div><strong>Schema Invalid:</strong> {String(item.schemaInvalid)}</div>
                <div><strong>Attempts:</strong> {item.attemptCount}</div>
                <div><strong>Overall Score:</strong> {item.overallScore}</div>
                <div><strong>Hallucinations:</strong> {item.hallucinationCount}</div>
                <div><strong>Input tokens:</strong> {item.inputTokens}</div>
                <div><strong>Output tokens:</strong> {item.outputTokens}</div>
                <div><strong>Cache read tokens:</strong> {item.cacheReadInputTokens}</div>
                <div><strong>Cache creation tokens:</strong> {item.cacheCreationInputTokens}</div>
              </div>
            ))}
          </div>
        </div>
  
        <div>
          <h2 className="text-xl font-semibold">Attempts</h2>
          <div className="space-y-3">
            {data.attempts.map((attempt: any) => (
              <div key={attempt.id} className="rounded border p-3">
                <div><strong>Transcript:</strong> {attempt.transcriptId}</div>
                <div><strong>Attempt:</strong> {attempt.attemptNumber}</div>
                <div><strong>Input tokens:</strong> {attempt.inputTokens}</div>
                <div><strong>Output tokens:</strong> {attempt.outputTokens}</div>
                <div><strong>Validation errors:</strong> {JSON.stringify(attempt.validationErrors)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }