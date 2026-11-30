import { tokenTypes, tokenTypesAsArr } from "../parsing/tokenTypes/TokenTypes"
import { evaluateNode } from "./evaluateTreeUtils"
import { readExpression } from "./iteratorUtils"
import { getTokenStringAtIndex } from "../parsing/tokenStringBuilder"
import { parseTokens } from "../parsing/tokenParser"
import { createAlphaCounter } from "../tree/alphaCounter"
import { parseTree } from "../tree/treeBuilder"
import { calculateBracketNode } from "./calculateBracketNode"
import { Result } from "../core/Result"
import type { ParseTreeResult } from "../tree/models/ParseTreeResult"
import type { BracketInfo } from "../tree/models/BracketInfo"
import type { EvaluationStep } from "./models/EvaluationStep"

export interface DetailedEvaluationResult {
  readonly value: number
  readonly source: string
  readonly brackets: readonly BracketInfo[]
  /** Pre-mutation token text, keyed by bracket name; only filled with `withSteps`. */
  readonly rawExpressions: Readonly<Record<string, string>>
  readonly steps: readonly EvaluationStep[]
}

const parseExpressionTree = (equation: string): Result<ParseTreeResult> => parseTree(
  equation,
  createAlphaCounter(),
  {
    OpenBracket: tokenTypes.OpenBracketTokenType,
    ClosedBracket: tokenTypes.ClosedBracketTokenType,
    TypeUsedForAliases: tokenTypes.WordTokenType
  },
  tokenTypesAsArr,
  parseTokens,
  getTokenStringAtIndex
)

/**
 * The single public entry point: tokenize, build the bracket tree, and evaluate.
 * Pass `withSteps` to record collapses and capture each bracket's untouched text
 * before calculateBracketNode mutates the token lists in place.
 */
export const evaluateExpression = (
  equation: string,
  withSteps = false
): Result<DetailedEvaluationResult> => {
  const parseTreeResult = parseExpressionTree(equation)
  if (!parseTreeResult.Success) {
    return parseTreeResult
  }

  const { eqMap, entryPointName } = parseTreeResult.Result
  const brackets = Array.from(eqMap.values())

  const rawExpressions: Record<string, string> = {}
  if (withSteps) {
    for (const bracket of brackets) {
      rawExpressions[bracket.name] = readExpression(bracket.content, equation)
    }
  }

  const steps: EvaluationStep[] = []
  const evaluationResult = evaluateNode(
    eqMap,
    entryPointName,
    (bracket, context) => calculateBracketNode(
      bracket,
      context,
      withSteps ? step => { steps.push(step) } : undefined,
      equation
    )
  )
  if (!evaluationResult.Success) {
    return evaluationResult
  }

  return Result.Success({
    value: evaluationResult.Result.result.value,
    source: equation,
    brackets,
    rawExpressions,
    steps
  })
}
