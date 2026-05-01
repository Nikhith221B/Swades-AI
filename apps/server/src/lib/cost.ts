export function estimateHaikuCostUsd(args: {
    inputTokens: number;
    outputTokens: number;
  }): number {
    const inputCostPerMillion = 1.0;
    const outputCostPerMillion = 5.0;
  
    return (
      (args.inputTokens / 1_000_000) * inputCostPerMillion +
      (args.outputTokens / 1_000_000) * outputCostPerMillion
    );
  }