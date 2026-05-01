function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  
  export async function withRetry<T>(
    fn: () => Promise<T>,
    options?: {
      retries?: number;
      baseDelayMs?: number;
    },
  ): Promise<T> {
    const retries = options?.retries ?? 3;
    const baseDelayMs = options?.baseDelayMs ?? 1000;
  
    let lastError: unknown;
  
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await fn();
      } catch (error: any) {
        lastError = error;
  
        const status = error?.status ?? error?.response?.status ?? error?.cause?.status;
  
        if (status !== 429 || attempt === retries) {
          throw error;
        }
  
        const delayMs = baseDelayMs * Math.pow(2, attempt);
        console.warn(`429 received, retrying in ${delayMs}ms (attempt ${attempt + 1}/${retries + 1})`);
        await sleep(delayMs);
      }
    }
  
    throw lastError;
  }