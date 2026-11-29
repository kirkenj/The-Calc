import type { ValueToken } from "../../core/Token";
import type { TokenType } from "../../core/TokenType";

export interface TreeBuilderTriggerTypes {
  OpenBracket: TokenType,
  ClosedBracket: TokenType,
  TypeUsedForAliases: TokenType<ValueToken<string>>,
}