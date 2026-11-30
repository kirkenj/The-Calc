import { DoubleLinkedListClass, type Bidirectionalterator } from "../../collections/DoubleLinkedListClass";
import type { Token } from "../../core/Token";

/** Aliases (e.g. @A) are resolved before every mathematical operator. */
export const ALIAS_OPERATOR_PRIORITY = -1

export interface BracketInfo {
  /** Original-string index of the opening "(" (0 for the synthetic root). */
  readonly startIndex: number,
  /** Original-string index of the matching ")"; root uses the final character. */
  endIndex: number,
  /** 0 for the root, 1 for direct children, 2 for nested brackets, etc. */
  readonly depth: number,
  readonly name: string,
  readonly children: DoubleLinkedListClass<string>,
  readonly content: DoubleLinkedListClass<Token>,
  readonly operators: Map<number, Bidirectionalterator<Token>[]>, // Priority -> Iterators
  /** Computed value, assigned when this bracket is evaluated. */
  result?: number,
}


export const BracketInfo = {
  createBracketInfo: (
    name: string,
    startIndex: number,
    endIndex: number = startIndex,
    depth: number = 0
  ): BracketInfo => {
    return {
      startIndex: startIndex,
      endIndex: endIndex,
      depth: depth,
      name: name,
      children: new DoubleLinkedListClass<string>(),
      content: new DoubleLinkedListClass<Token>(),
      operators: new Map<number, Bidirectionalterator<Token>[]>()
    }
  }
}