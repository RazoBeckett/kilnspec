import { Result, TaggedError } from "better-result";

const DEFAULT_TIMEOUT_MS = 30_000;

class TimeoutError extends TaggedError("TimeoutError")<{
  timeoutMs: number;
  operation: string;
}>() {}

export type TimeoutErrorType = TimeoutError;

export interface TimeoutOptions {
  timeoutMs?: number;
  operationName?: string;
}

export async function withTimeout<T>(
  operation: () => Promise<T>,
  options: TimeoutOptions = {},
): Promise<Result<T, TimeoutError>> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const operationName = options.operationName ?? "Operation";

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(
        new TimeoutError({
          timeoutMs,
          operation: operationName,
        }),
      );
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([operation(), timeoutPromise]);
    return Result.ok(result as T);
  } catch (error) {
    if (TimeoutError.is(error)) {
      return Result.err(error);
    }
    return Result.err(
      new TimeoutError({
        timeoutMs,
        operation: operationName,
      }),
    );
  }
}

export function isTimeoutError(error: unknown): boolean {
  return TimeoutError.is(error);
}

export function buildTimeoutErrorMessage(error: TimeoutError) {
  return `${error.operation} timed out after ${error.timeoutMs / 1000} seconds. Please retry.`;
}
