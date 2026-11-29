export type TokenUsage = {
  input: number;
  cacheRead: number;
  output: number; // Includes thinking.
};

export type Rate = TokenUsage;

export type StudyRun = {
  source: 'pi' | 'agy';
  estimatedCostUsd: number;
  usage: TokenUsage;
};

export const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export function totalTokens(usage: TokenUsage) {
  return usage.input + usage.cacheRead + usage.output;
}

export function geminiRun(
  rate: Rate,
  raw: Omit<TokenUsage, 'output'> & { response: number; thinking: number },
): StudyRun {
  const { input, cacheRead, response, thinking } = raw;
  const output = response + thinking;
  return {
    source: 'agy',
    estimatedCostUsd:
      (input * rate.input + cacheRead * rate.cacheRead + output * rate.output) /
      1_000_000,
    usage: { input, cacheRead, output },
  };
}
