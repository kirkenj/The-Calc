import { tokenTypes } from "../parsing/tokenTypes/TokenTypes"
import type { Bidirectionalterator, DoubleLinkedListClass } from "../collections/DoubleLinkedListClass"
import type { Token } from "../core/Token"
import { renderToken } from "../errors/FriendlyErrors"

/** Brackets are removed by the tree builder; whitespace is never an operand. */
const isIgnoredToken = (token: Token): boolean =>
  tokenTypes.WhiteSpaceTokenType.isInstance(token).success ||
  tokenTypes.OpenBracketTokenType.isInstance(token).success ||
  tokenTypes.ClosedBracketTokenType.isInstance(token).success

export const isNotIgnoredToken = (token: Token): boolean => !isIgnoredToken(token)

interface OperandSearchResult {
  readonly iterator: Bidirectionalterator<Token>
  /** Number of raw list nodes crossed, including ignored ones. */
  readonly steps: number
}

const walk = (
  start: Bidirectionalterator<Token>,
  direction: "right" | "left",
  check: (token: Token) => boolean
): OperandSearchResult | null => {
  if (start.IsDeleted()) {
    return null
  }

  const walker = start.Clone()
  let steps = 0
  const move = direction === "right" ? walker.MoveNext : walker.MovePrev

  while (move.call(walker)) {
    steps++
    if (walker.IsDeleted()) {
      return null
    }
    if (check(walker.GetValue())) {
      return { iterator: walker, steps }
    }
  }

  return null
}

/** Walks a copy of the iterator, so the pre-indexed operator iterator is preserved. */
export const findNotIgnoredOperandToRight = (
  operatorIterator: Bidirectionalterator<Token>,
  check: (token: Token) => boolean = isNotIgnoredToken
): OperandSearchResult | null => walk(operatorIterator, "right", check)

/** Walks a copy of the iterator, so the pre-indexed operator iterator is preserved. */
export const findNotIgnoredOperandToLeft = (
  operatorIterator: Bidirectionalterator<Token>,
  check: (token: Token) => boolean = isNotIgnoredToken
): OperandSearchResult | null => walk(operatorIterator, "left", check)

/** Reads the rendered text of a local operation span before it is collapsed. */
export const collectRangeString = (
  startIterator: Bidirectionalterator<Token>,
  operationLength: number,
  source: string
): string => {
  if (startIterator.IsDeleted()) {
    return ""
  }

  const walker = startIterator.Clone()
  const parts: string[] = []

  for (let i = 0; i < operationLength; i++) {
    if (walker.IsDeleted()) {
      break
    }
    parts.push(renderToken(walker.GetValue(), source))
    if (i < operationLength - 1) {
      walker.MoveNext()
    }
  }

  return parts.join("")
}

/** Joins the rendered text of every live node, i.e. the bracket's current expression. */
export const readExpression = (list: DoubleLinkedListClass<Token>, source: string): string => {
  const iterator = list.GetIteratorAtIndex(0)
  if (!iterator) {
    return ""
  }

  const parts: string[] = []
  do {
    if (!iterator.IsDeleted()) {
      parts.push(renderToken(iterator.GetValue(), source))
    }
  } while (iterator.MoveNext())

  return parts.join("")
}
