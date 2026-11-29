import type { Bidirectionalterator } from "../../collections/DoubleLinkedListClass";
import type { Token } from "../../core/Token";

/**
 * Describes the tokens an operation consumes without copying any tokens out of
 * the underlying list. All iterators are clones, so the pre-indexed operator
 * iterators stay untouched until the operation is collapsed.
 */
export interface PrevalidationResult {
  readonly argumentIterators: Bidirectionalterator<Token>[]
  readonly operationStartIterator: Bidirectionalterator<Token>,
  readonly operationLength: number,
}
