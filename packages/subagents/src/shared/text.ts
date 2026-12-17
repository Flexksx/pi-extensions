const RESULT_LIMIT = 50_000;

export const limitReport = (text: string): string => {
  return text.length > RESULT_LIMIT
    ? `${text.slice(0, RESULT_LIMIT)}\n… truncated. The full report is in /subagents.`
    : text;
};

export const errorText = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};
