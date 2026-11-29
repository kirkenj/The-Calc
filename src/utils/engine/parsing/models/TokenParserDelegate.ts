import type { DoubleLinkedListClass } from "../../collections/DoubleLinkedListClass";
import type { Result } from "../../core/Result";
import type { Token } from "../../core/Token";
import type { TokenType } from "../../core/TokenType";
import type { StringCollectionDelegate } from "./StringCollectionDelegate";

export type EquationTokenParserDelegate = (
  equation: string,
  onTokenParsedCallback: ((token: Token) => void) | null,
  tokenTypes: TokenType[],
  tokenStringCollectionDelegate: StringCollectionDelegate
) => Result<DoubleLinkedListClass<Token>>
