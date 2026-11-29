import { tokenTypes } from "../parsing/tokenTypes/TokenTypes"
import { Result } from "../core/Result"
import type { Token, ValueToken } from "../core/Token"
import type { PrevalidationResult } from "./models/PrevalidationResult"
import type { OperationHandlerDelegate } from "./models/OperationHandlerDelegate"
import type { DoubleLinkedListClass } from "../collections/DoubleLinkedListClass"
import { friendlyErrors, spanForToken } from "../errors/FriendlyErrors"

const operatorsTokenTypes = [tokenTypes.WordTokenType, tokenTypes.SpecSymbolTokenType]

export const getOperatorValue = (token: Token): string | null => {
  for (const operatorType of operatorsTokenTypes) {
    const check = operatorType.isInstance(token)
    if (check.success) {
      return check.result.value
    }
  }

  return null
}

const getArgumentValue = (
  tokens: PrevalidationResult["argumentIterators"],
  index: number
): Result<number> => {
  const argumentIterator = tokens[index]
  if (!argumentIterator || argumentIterator.IsDeleted()) {
    return Result.Fail(friendlyErrors.missingArgument())
  }

  const argumentToken = argumentIterator.GetValue()
  const numberCheck = tokenTypes.NumberTokenType.isInstance(argumentToken)
  if (!numberCheck.success) {
    return Result.Fail(friendlyErrors.expectedNumber(), spanForToken(argumentToken))
  }

  return Result.Success(numberCheck.result.value)
}

const collapse = (
  list: DoubleLinkedListClass<Token>,
  prevalidationResult: PrevalidationResult,
  calculationResult: number
): Result<ValueToken<number>> => {
  const startIterator = prevalidationResult.operationStartIterator
  if (startIterator.IsDeleted()) {
    return Result.Fail(friendlyErrors.unusableOperation())
  }

  if (!Number.isFinite(calculationResult)) {
    return Result.Fail(friendlyErrors.nonFinite(), spanForToken(startIterator.GetValue()))
  }

  const resultToken: ValueToken<number> = {
    type: tokenTypes.NumberTokenType,
    value: calculationResult,
    initStringIndex: startIterator.GetValue().initStringIndex,
    fromString: String(calculationResult)
  }

  list.spliceByIterator(
    startIterator,
    prevalidationResult.operationLength,
    resultToken
  )

  return Result.Success(resultToken)
}

export const handleUnarOperation = (
  list: DoubleLinkedListClass<Token>,
  prevalidationResult: PrevalidationResult,
  handler: (arg: number) => number
): Result<ValueToken<number>> => {
  if (prevalidationResult.argumentIterators.length !== 1) {
    return Result.Fail(friendlyErrors.missingArgument())
  }

  const argumentResult = getArgumentValue(prevalidationResult.argumentIterators, 0)
  if (!argumentResult.Success) {
    return argumentResult
  }

  return collapse(list, prevalidationResult, handler(argumentResult.Result))
}

export const handleBinarOperation = (
  list: DoubleLinkedListClass<Token>,
  prevalidationResult: PrevalidationResult,
  handler: (arg1: number, arg2: number) => number
): Result<ValueToken<number>> => {
  if (handler.length !== 2 || prevalidationResult.argumentIterators.length !== 2) {
    return Result.Fail(friendlyErrors.unusableOperation())
  }

  const leftResult = getArgumentValue(prevalidationResult.argumentIterators, 0)
  if (!leftResult.Success) {
    return leftResult
  }

  const rightResult = getArgumentValue(prevalidationResult.argumentIterators, 1)
  if (!rightResult.Success) {
    return rightResult
  }

  return collapse(list, prevalidationResult, handler(leftResult.Result, rightResult.Result))
}

/** Unary math that can reject its own domain before any list mutation happens. */
export const handleValidatedUnarOperation = (
  list: DoubleLinkedListClass<Token>,
  prevalidationResult: PrevalidationResult,
  handler: (arg: number) => Result<number>
): Result<ValueToken<number>> => {
  if (prevalidationResult.argumentIterators.length !== 1) {
    return Result.Fail(friendlyErrors.missingArgument())
  }

  const argumentResult = getArgumentValue(prevalidationResult.argumentIterators, 0)
  if (!argumentResult.Success) {
    return argumentResult
  }

  const valueResult = handler(argumentResult.Result)
  if (!valueResult.Success) {
    const argumentIterator = prevalidationResult.argumentIterators[0]
    const span = argumentIterator && !argumentIterator.IsDeleted()
      ? spanForToken(argumentIterator.GetValue())
      : undefined
    return Result.Fail(valueResult.Message, valueResult.errorSpan ?? span)
  }

  return collapse(list, prevalidationResult, valueResult.Result)
}

/** Division keeps the Result pattern: a zero divisor is a validation error, not a throw. */
export const handleDivisionOperation: OperationHandlerDelegate = (list, prevalidationResult) => {
  const divisorResult = getArgumentValue(prevalidationResult.argumentIterators, 1)
  if (!divisorResult.Success) {
    return divisorResult
  }

  if (divisorResult.Result === 0) {
    const divisorIterator = prevalidationResult.argumentIterators[1]
    const span = divisorIterator && !divisorIterator.IsDeleted()
      ? spanForToken(divisorIterator.GetValue())
      : undefined
    return Result.Fail(friendlyErrors.divideByZero(), span)
  }

  return handleBinarOperation(list, prevalidationResult, (a, b) => a / b)
}
