import { tokenTypes } from "../parsing/tokenTypes/TokenTypes"
import { Result } from "../core/Result"
import type { Token } from "../core/Token"
import type { Bidirectionalterator } from "../collections/DoubleLinkedListClass"
import type { FunctionValidatorDelegate } from "./models/FunctionValidatorDelegate"
import {
  findNotIgnoredOperandToLeft,
  findNotIgnoredOperandToRight
} from "./iteratorUtils"
import { friendlyErrors, tokenLabel } from "../errors/FriendlyErrors"

const isNumberTokenAt = (iterator: Bidirectionalterator<Token>): boolean =>
  !iterator.IsDeleted() && tokenTypes.NumberTokenType.isInstance(iterator.GetValue()).success

const getOperatorSymbol = (token: Token, source: string): string => {
  for (const operatorType of [tokenTypes.WordTokenType, tokenTypes.SpecSymbolTokenType]) {
    const check = operatorType.isInstance(token)
    if (check.success) {
      return check.result.value
    }
  }

  return tokenLabel(token, source)
}

export const validateUnarFunction: FunctionValidatorDelegate = (
  _equation, operatorIterator, notIgnoredTokenCheckCallback, source
) => {
  if (operatorIterator.IsDeleted()) {
    return Result.Fail(friendlyErrors.unusableOperation())
  }

  const operator = operatorIterator.GetValue()
  const symbol = getOperatorSymbol(operator, source)

  const rightOperand = findNotIgnoredOperandToRight(operatorIterator, notIgnoredTokenCheckCallback)
  if (!rightOperand) {
    return Result.Fail(friendlyErrors.missingRightArgument(symbol, true), operator.span)
  }

  if (!isNumberTokenAt(rightOperand.iterator)) {
    const rightToken = rightOperand.iterator.GetValue()
    return Result.Fail(
      friendlyErrors.expectedNumberAfter(symbol, tokenLabel(rightToken, source)),
      rightToken.span
    )
  }

  return Result.Success({
    argumentIterators: [rightOperand.iterator],
    operationStartIterator: operatorIterator.Clone(),
    operationLength: rightOperand.steps + 1
  })
}

export const validateUnarMinus: FunctionValidatorDelegate = (
  equation, operatorIterator, notIgnoredTokenCheckCallback, source
) => {
  const rightArgumentValidationResult = validateUnarFunction(
    equation, operatorIterator, notIgnoredTokenCheckCallback, source
  )
  if (!rightArgumentValidationResult.Success) {
    return rightArgumentValidationResult
  }

  const leftOperand = findNotIgnoredOperandToLeft(operatorIterator, notIgnoredTokenCheckCallback)
  if (leftOperand && isNumberTokenAt(leftOperand.iterator)) {
    return Result.Fail(
      friendlyErrors.unusableMinus(),
      leftOperand.iterator.GetValue().span
    )
  }

  return Result.Success({
    argumentIterators: rightArgumentValidationResult.Result.argumentIterators,
    operationStartIterator: rightArgumentValidationResult.Result.operationStartIterator,
    operationLength: rightArgumentValidationResult.Result.operationLength
  })
}

export const validateBinarOperation: FunctionValidatorDelegate = (
  _equation, operatorIterator, notIgnoredTokenCheckCallback, source
) => {
  if (operatorIterator.IsDeleted()) {
    return Result.Fail(friendlyErrors.unusableOperation())
  }

  const operator = operatorIterator.GetValue()
  const symbol = getOperatorSymbol(operator, source)

  const rightOperand = findNotIgnoredOperandToRight(operatorIterator, notIgnoredTokenCheckCallback)
  if (!rightOperand) {
    return Result.Fail(friendlyErrors.missingRightArgument(symbol), operator.span)
  }

  const leftOperand = findNotIgnoredOperandToLeft(operatorIterator, notIgnoredTokenCheckCallback)
  if (!leftOperand) {
    return Result.Fail(friendlyErrors.missingLeftArgument(symbol), operator.span)
  }

  const leftToken = leftOperand.iterator.GetValue()
  if (!isNumberTokenAt(leftOperand.iterator)) {
    return Result.Fail(
      friendlyErrors.expectedNumberBefore(symbol, tokenLabel(leftToken, source)),
      leftToken.span
    )
  }

  const rightToken = rightOperand.iterator.GetValue()
  if (!isNumberTokenAt(rightOperand.iterator)) {
    return Result.Fail(
      friendlyErrors.expectedNumberAfter(symbol, tokenLabel(rightToken, source)),
      rightToken.span
    )
  }

  return Result.Success({
    argumentIterators: [leftOperand.iterator, rightOperand.iterator],
    operationStartIterator: leftOperand.iterator.Clone(),
    operationLength: leftOperand.steps + 1 + rightOperand.steps
  })
}
