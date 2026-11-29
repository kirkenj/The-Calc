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
import type { EvaluationStep } from "./models/EvaluationStep"

/** Stable colors shared by the Step 0 map, breakdown list, and step badges. */
const ALIAS_COLORS = [
  '#7dd3fc', '#c4b5fd', '#86efac', '#fbbf24',
  '#fda4af', '#5eead4', '#fcd34d', '#a5b4fc',
  '#f9a8d4', '#a3e635', '#fdba74', '#67e8f9',
  '#d8b4fe', '#fed7aa', '#bef264', '#93c5fd'
] as const
const ROOT_COLOR = '#94a3b8'

/** Raw bracket content captured before evaluateNode mutates any token list. */
export interface TreeSnapshotEntry {
  /** Beginner-friendly title, e.g. "Main (@A)" or "Brackets (@B)". */
  readonly label: string
  readonly name: string
  readonly expression: string
  readonly children: readonly string[]
  readonly result: number
  /** Original-string index of the opening bracket (0 for the root). */
  readonly startIndex: number
  /** Original-string index of the matching closing bracket. */
  readonly endIndex: number
  /** 0 for the root, 1 for direct children, 2 for nested brackets. */
  readonly depth: number
  /** Accent color shared across the whole explanation panel. */
  readonly color: string
}

export interface DetailedEvaluationResult {
  readonly value: number
  readonly source: string
  readonly treeSnapshot: readonly TreeSnapshotEntry[]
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
 * Public entry point: equation string -> token list -> bracket tree -> number.
 * All expected failures are returned as Result.Fail, never thrown.
 */
export const evaluateExpression = (equation: string): Result<number> => {
  const parseTreeResult = parseExpressionTree(equation)
  if (!parseTreeResult.Success) {
    return parseTreeResult
  }

  const evaluationResult = evaluateNode(
    parseTreeResult.Result.eqMap,
    parseTreeResult.Result.entryPointName,
    calculateBracketNode
  )
  if (!evaluationResult.Success) {
    return evaluationResult
  }

  return Result.Success(evaluationResult.Result.result.value)
}

/**
 * Same evaluation, plus the raw bracket tree and every operator/alias collapse.
 * The snapshot is taken before evaluation because calculateBracketNode mutates
 * each BracketInfo.content list in place via spliceByIterator.
 */
export const evaluateExpressionWithSteps = (equation: string): Result<DetailedEvaluationResult> => {
  const parseTreeResult = parseExpressionTree(equation)
  if (!parseTreeResult.Success) {
    return parseTreeResult
  }

  const { eqMap, entryPointName } = parseTreeResult.Result

  // Capture raw text and bracket bounds first: evaluation mutates token lists.
  const rawSnapshots: Pick<
    TreeSnapshotEntry,
    'name' | 'expression' | 'children' | 'startIndex' | 'endIndex' | 'depth'
  >[] = []
  for (const bracket of eqMap.values()) {
    rawSnapshots.push({
      name: bracket.name,
      expression: readExpression(bracket.content),
      children: bracket.children.toJSON(),
      startIndex: bracket.startIndex,
      endIndex: bracket.endIndex,
      depth: bracket.depth
    })
  }

  const steps: EvaluationStep[] = []
  const nodeResults = new Map<string, number>()
  const evaluationResult = evaluateNode(
    eqMap,
    entryPointName,
    (bracket, context) => calculateBracketNode(bracket, context, step => steps.push(step)),
    node => { nodeResults.set(node.name, node.result.value) }
  )
  if (!evaluationResult.Success) {
    return evaluationResult
  }

  const treeSnapshot: TreeSnapshotEntry[] = rawSnapshots.map((entry, index) => ({
    ...entry,
    label: entry.name === entryPointName
      ? `Main (${entry.name})`
      : `Brackets (${entry.name})`,
    result: nodeResults.get(entry.name) ?? 0,
    color: entry.name === entryPointName
      ? ROOT_COLOR
      : ALIAS_COLORS[(index - 1) % ALIAS_COLORS.length]
  }))

  return Result.Success({
    value: evaluationResult.Result.result.value,
    source: equation,
    treeSnapshot,
    steps
  })
}
