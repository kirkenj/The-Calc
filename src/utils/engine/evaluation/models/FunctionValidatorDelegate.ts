import type { Bidirectionalterator, DoubleLinkedListClass } from "../../collections/DoubleLinkedListClass";
import type { Token } from "../../core/Token";
import type { PrevalidationResult } from "./PrevalidationResult";
import type { Result } from "../../core/Result";

export type FunctionValidatorDelegate = (
  equation: DoubleLinkedListClass<Token>,
  operatorIterator: Bidirectionalterator<Token>,
  notIgnoredTokenCheckCallback: (token: Token) => boolean,
  source: string
) => Result<PrevalidationResult>
