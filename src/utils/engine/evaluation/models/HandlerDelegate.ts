import type { DoubleLinkedListClass } from "../../collections/DoubleLinkedListClass";
import type { Result } from "../../core/Result";
import type { Token, ValueToken } from "../../core/Token";
import type { PrevalidationResult } from "./PrevalidationResult";

export type HandlerDelegate = (
  equation: DoubleLinkedListClass<Token>,
  prevalidationResult: PrevalidationResult,
  source: string
) => Result<ValueToken<number>>
