import { type TokenType } from "./TokenType"

export interface Token {
  readonly type: TokenType,
  readonly initStringIndex: number,
  readonly fromString: string,
  /** Original source characters for rewritten tokens (aliases use "(" not "@B"). */
  readonly sourceSymbol?: string
}

export interface ValueToken<T> extends Token {
  value: T
}
