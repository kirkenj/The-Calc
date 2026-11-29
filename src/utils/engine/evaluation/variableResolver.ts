import { tokenTypes } from "../parsing/tokenTypes/TokenTypes"
import { Result } from "../core/Result"
import type { ValueToken } from "../core/Token"
import type { HandlerDelegate } from "./models/HandlerDelegate"
import type { FunctionValidatorDelegate } from "./models/FunctionValidatorDelegate"
import type { OperatorsForPriorityConfiguration } from "./models/OperatorsForPriorityConfiguration"
import { friendlyErrors, spanAt, spanForToken, tokenLabel } from "../errors/FriendlyErrors"

export type CalculationContext = Map<string, ValueToken<number>>

/**
 * Children of a bracket are evaluated first and exposed as aliases (@A, @B...).
 * The tree builder pre-indexes those alias tokens at priority -1, so resolving
 * them is a single spliceByIterator per alias instead of an array scan.
 */
export const getOperatorsForVariables = (
  context: CalculationContext
): OperatorsForPriorityConfiguration | null => {
  if (context.size === 0) {
    return null
  }

  const preHandleVariable: FunctionValidatorDelegate = (_list, operatorIterator) => {
    if (operatorIterator.IsDeleted()) {
      return Result.Fail(friendlyErrors.unusableOperation(), spanAt(0, 0))
    }

    const token = operatorIterator.GetValue()
    const wordCheck = tokenTypes.WordTokenType.isInstance(token)
    if (!wordCheck.success) {
      return Result.Fail(friendlyErrors.expectedNumber(), spanForToken(token))
    }

    if (!context.has(wordCheck.result.value)) {
      return Result.Fail(friendlyErrors.unknownSymbol(tokenLabel(token)), spanForToken(token))
    }

    return Result.Success({
      argumentIterators: [operatorIterator.Clone()],
      operationStartIterator: operatorIterator.Clone(),
      operationLength: 1
    })
  }

  const resolveVariable: HandlerDelegate = (list, prevalidationResult) => {
    const argumentIterator = prevalidationResult.argumentIterators[0]
    if (!argumentIterator || argumentIterator.IsDeleted()) {
      return Result.Fail(friendlyErrors.missingArgument(), spanAt(0, 0))
    }

    const token = argumentIterator.GetValue()
    const wordCheck = tokenTypes.WordTokenType.isInstance(token)
    const value = wordCheck.success ? context.get(wordCheck.result.value) : undefined
    if (!wordCheck.success || !value) {
      return Result.Fail(friendlyErrors.unknownSymbol(tokenLabel(token)), spanForToken(token))
    }

    const resultToken: ValueToken<number> = { ...value, fromString: String(value.value) }
    list.spliceByIterator(
      prevalidationResult.operationStartIterator,
      prevalidationResult.operationLength,
      resultToken
    )

    return Result.Success(resultToken)
  }

  const operators = new Map<string, HandlerDelegate>()
  for (const variableName of context.keys()) {
    operators.set(variableName, resolveVariable)
  }

  return {
    operators,
    syntaxValidator: preHandleVariable,
    fallIfSyntaxValidationFailed: true
  }
}
