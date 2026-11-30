/** Source range of a token or problem, measured in characters of the original expression. */
export interface SourceSpan {
    readonly start: number
    readonly length: number
}

export type Result<T> =
    | { readonly Success: true; readonly Result: T;  }
    | { readonly Success: false; readonly Message: string; readonly errorSpan?: SourceSpan };


/** Static constructors for success and failure results. */
export const Result = {
  Success: <T>(value: T): Result<T> => ({
    Success: true,
    Result: value,
  }),

  /** The span is optional so every existing Result.Fail(message) call keeps working. */
  Fail: (message: string, errorSpan?: SourceSpan): Result<never> => ({
    Success: false,
    Message: message,
    ...(errorSpan ? { errorSpan } : {})
  })
};