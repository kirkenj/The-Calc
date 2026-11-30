import { type TokenType } from "./TokenType"
import { type SourceSpan } from "./Result"

export interface Token {
  readonly type: TokenType,
  /** Range of this token in the original expression (or the merged range of a collapse). */
  readonly span: SourceSpan
}

export interface ValueToken<T> extends Token {
  value: T
}