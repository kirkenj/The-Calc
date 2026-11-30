import { tokenTypes } from '../parsing/tokenTypes/TokenTypes';
import { Result } from '../core/Result';
import type { Token, ValueToken } from '../core/Token';
import type { Bidirectionalterator, DoubleLinkedListClass } from '../collections/DoubleLinkedListClass';
import type { OperatorsForPriorityConfiguration } from './models/OperatorsForPriorityConfiguration';
import { collectRangeString, isNotIgnoredToken, readExpression } from './iteratorUtils';
import { getDefaultOperatorsAccordingToPriorities } from '../constants/operatorsAccordingToPriorities';
import { getOperatorValue } from './operationHandlersUtils';
import { ALIAS_OPERATOR_PRIORITY, type BracketInfo } from '../tree/models/BracketInfo';
import { getOperatorsForVariables, type CalculationContext } from './variableResolver';
import { createMathConstantToken, getMathConstantNames } from '../constants/MathConstants';
import type { EvaluationStepRecorder, ExpressionSlices, HighlightRange } from './models/EvaluationStep';
import type { PrevalidationResult } from './models/PrevalidationResult';
import { friendlyErrors, spanAt, tokenLabel, renderToken } from '../errors/FriendlyErrors';

/** Aliases resolve at priority -1; all division symbols are shown as "/" in the trace. */
const getTraceOperation = (operatorValue: string, priority: number): string => {
  if (priority === ALIAS_OPERATOR_PRIORITY) {
    return 'alias'
  }
  return operatorValue === ':' || operatorValue === '\\' ? '/' : operatorValue
}

/** Walks left from a span's first token without touching the pre-indexed operator iterators. */
const getStartOffset = (
  startIterator: Bidirectionalterator<Token>,
  source: string
): number => {
  const walker = startIterator.Clone()
  let offset = 0
  while (walker.MovePrev()) {
    offset += renderToken(walker.GetValue(), source).length
  }
  return offset
}

const sliceExpression = (expression: string, start: number, length: number): ExpressionSlices => ({
  prefix: expression.slice(0, start),
  target: expression.slice(start, start + length),
  suffix: expression.slice(start + length)
})

const getArgumentValues = (prevalidation: PrevalidationResult): number[] =>
  prevalidation.argumentIterators.flatMap(iterator => {
    if (iterator.IsDeleted()) {
      return []
    }
    const check = tokenTypes.NumberTokenType.isInstance(iterator.GetValue())
    return check.success ? [check.result.value] : []
  })

const formatTraceNumber = (value: number): string =>
  Number.isFinite(value) ? String(Number(value.toPrecision(10))) : String(value)

/** Plain English for every operation; no parser jargon reaches the UI. */
const getDescription = (
  operation: string,
  operatorValue: string,
  args: number[],
  replacement: number
): string => {
  switch (operation) {
    case 'alias':
      if (operatorValue === 'pi' || operatorValue === 'e') {
        return `Use the constant ${operatorValue} (${formatTraceNumber(replacement)})`
      }
      return `Substitute result of brackets ${operatorValue} (${replacement})`
    case 'sin':
    case 'cos':
    case 'tan':
    case 'cot':
    case 'sqrt':
    case 'exp':
    case 'ln':
    case 'log':
    case 'abs':
      return `Calculate ${operation}(${args[0]})`
    case '^':
      return `Raise ${args[0]} to the power of ${args[1]}`
    case 'unary-':
      return `Apply unary minus to ${args[0]}`
    case '*':
      return `Multiply ${args[0]} * ${args[1]}`
    case '/':
      return `Divide ${args[0]} / ${args[1]}`
    case '+':
      return `Add ${args[0]} + ${args[1]}`
    case '-':
      return `Subtract ${args[0]} - ${args[1]}`
    default:
      return `Calculate ${operatorValue}`
  }
}

const getCalculationResult = (
  list: DoubleLinkedListClass<Token>,
  source: string
): Result<ValueToken<number>> => {
  const iterator = list.GetIteratorAtIndex(0)
  if (!iterator) {
    return Result.Fail(friendlyErrors.emptyEquation(), spanAt(0, 0))
  }

  const remainingTokens: Token[] = []

  const current: Bidirectionalterator<Token> = iterator
  do {
    if (current.IsDeleted()) {
      continue
    }

    const token = current.GetValue()
    if (isNotIgnoredToken(token)) {
      remainingTokens.push(token)
    }
  } while (current.MoveNext())

  if (remainingTokens.length === 0) {
    return Result.Fail(friendlyErrors.emptyEquation(), spanAt(0, 0))
  }

  if (remainingTokens.length > 1) {
    const [leftToken, rightToken] = remainingTokens
    return Result.Fail(
      friendlyErrors.missingOperator(tokenLabel(leftToken, source), tokenLabel(rightToken, source)),
      rightToken.span
    )
  }

  const remainingToken = remainingTokens[0]
  const numberCheck = tokenTypes.NumberTokenType.isInstance(remainingToken)
  if (!numberCheck.success) {
    const symbol = getOperatorValue(remainingToken) ?? tokenLabel(remainingToken, source)
    return Result.Fail(friendlyErrors.unknownSymbol(symbol), remainingToken.span)
  }

  return Result.Success(numberCheck.result)
}

const getConfigForPriority = (
  priority: number,
  defaultConfigs: OperatorsForPriorityConfiguration[],
  variableConfig: OperatorsForPriorityConfiguration | null
): OperatorsForPriorityConfiguration | null =>
  priority === ALIAS_OPERATOR_PRIORITY
    ? variableConfig
    : defaultConfigs[priority] ?? null

/**
 * Collapses one bracket in place. Every priority level walks the iterators
 * pre-indexed by the tree builder and replaces each operation with a single
 * number token via spliceByIterator - no token arrays, no index fixups.
 */
export const calculateBracketNode = (
  bracket: BracketInfo,
  context: CalculationContext = new Map<string, ValueToken<number>>(),
  onStep?: EvaluationStepRecorder,
  source = ''
): Result<ValueToken<number>> => {
  const list = bracket.content
  const defaultConfigs = getDefaultOperatorsAccordingToPriorities()

  // Constants travel through the same alias pipeline as child brackets.
  const evaluationContext: CalculationContext = new Map(context)
  for (const name of getMathConstantNames()) {
    if (!evaluationContext.has(name)) {
      evaluationContext.set(name, createMathConstantToken(name))
    }
  }
  const variableConfig = getOperatorsForVariables(evaluationContext, source)

  const priorities = [...bracket.operators.keys()].sort((a, b) => a - b)

  for (const priority of priorities) {
    const config = getConfigForPriority(priority, defaultConfigs, variableConfig)
    if (!config) {
      continue
    }

    const operatorIterators = bracket.operators.get(priority) ?? []
    const iteratorsToProcess = config.rightAssociative
      ? [...operatorIterators].reverse()
      : operatorIterators
    const maxPasses = list.length + operatorIterators.length + 1
    let madeProgress = true
    let passes = 0

    // A second pass is needed for chains such as "--5", where the outer
    // unary minus only becomes valid after the inner one is collapsed.
    while (madeProgress && passes <= maxPasses) {
      madeProgress = false
      passes++

      for (const operatorIterator of iteratorsToProcess) {
        if (operatorIterator.IsDeleted()) {
          continue
        }

        const operatorValue = getOperatorValue(operatorIterator.GetValue())
        if (operatorValue === null) {
          continue
        }

        const handler = config.operators.get(operatorValue)
        if (!handler) {
          continue
        }

        const validationResult = config.syntaxValidator(
          list, operatorIterator, isNotIgnoredToken, source
        )
        if (!validationResult.Success) {
          if (config.fallIfSyntaxValidationFailed) {
            return Result.Fail(validationResult.Message, validationResult.errorSpan)
          }
          continue
        }

        const replacedFragment = collectRangeString(
          validationResult.Result.operationStartIterator,
          validationResult.Result.operationLength,
          source
        )
        const expressionBefore = readExpression(list, source)
        const beforeStartOffset = getStartOffset(
          validationResult.Result.operationStartIterator, source
        )
        const beforeLength = replacedFragment.length
        const argumentValues = getArgumentValues(validationResult.Result)
        const operation = getTraceOperation(operatorValue, priority)

        const operationResult = handler(list, validationResult.Result, source)
        if (!operationResult.Success) {
          return operationResult
        }

        const replacement = String(operationResult.Result.value)
        const expressionAfter = readExpression(list, source)
        const afterHighlightRange: HighlightRange = {
          start: beforeStartOffset,
          length: replacement.length
        }

        onStep?.({
          nodeName: bracket.name,
          operation,
          description: getDescription(operation, operatorValue, argumentValues, operationResult.Result.value),
          expressionBefore,
          beforeStartOffset,
          beforeLength,
          beforeSlices: sliceExpression(expressionBefore, beforeStartOffset, beforeLength),
          replacedFragment,
          replacement,
          expressionAfter,
          afterHighlightRange,
          afterSlices: sliceExpression(expressionAfter, afterHighlightRange.start, afterHighlightRange.length)
        })

        madeProgress = true
      }
    }
  }

  return getCalculationResult(list, source)
}
