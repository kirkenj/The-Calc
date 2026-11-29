import { validateBinarOperation, validateUnarFunction, validateUnarMinus } from '../evaluation/syntaxValidators'
import { Result } from '../core/Result'
import type { HandlerDelegate } from '../evaluation/models/HandlerDelegate'
import type { OperationHandlerDelegate } from '../evaluation/models/OperationHandlerDelegate'
import {
  handleBinarOperation,
  handleDivisionOperation,
  handleUnarOperation,
  handleValidatedUnarOperation
} from '../evaluation/operationHandlersUtils'
import type { OperatorsForPriorityConfiguration } from '../evaluation/models/OperatorsForPriorityConfiguration'
import { friendlyErrors } from '../errors/FriendlyErrors'


const handleMultiplication: OperationHandlerDelegate = (equation, prevalidationResult) => handleBinarOperation(equation, prevalidationResult, (a, b) => a * b)
const handleSum: OperationHandlerDelegate = (equation, prevalidationResult) => handleBinarOperation(equation, prevalidationResult, (a, b) => a + b)
const handleDiff: OperationHandlerDelegate = (equation, prevalidationResult) => handleBinarOperation(equation, prevalidationResult, (a, b) => a - b)
const handlePower: OperationHandlerDelegate = (equation, prevalidationResult) => handleBinarOperation(equation, prevalidationResult, (a, b) => Math.pow(a, b))

const makeFunction = (
  handler: (arg: number) => Result<number>
): OperationHandlerDelegate => (equation, prevalidationResult) =>
  handleValidatedUnarOperation(equation, prevalidationResult, handler)

const handleSin = makeFunction(arg => Result.Success(Math.sin(arg)))
const handleCos = makeFunction(arg => Result.Success(Math.cos(arg)))
const handleTan = makeFunction(arg => Result.Success(Math.tan(arg)))
const handleExp = makeFunction(arg => Result.Success(Math.exp(arg)))
const handleAbs = makeFunction(arg => Result.Success(Math.abs(arg)))

const handleSqrt = makeFunction(arg => arg < 0
  ? Result.Fail(friendlyErrors.sqrtNegative())
  : Result.Success(Math.sqrt(arg)))

const handleLn = makeFunction(arg => arg <= 0
  ? Result.Fail(friendlyErrors.logNonPositive())
  : Result.Success(Math.log(arg)))

const handleLog = makeFunction(arg => arg <= 0
  ? Result.Fail(friendlyErrors.logNonPositive())
  : Result.Success(Math.log10(arg)))

const handleCot = makeFunction(arg => {
  const tangent = Math.tan(arg)
  if (Math.abs(tangent) < Number.EPSILON) {
    return Result.Fail(friendlyErrors.cotZero())
  }
  return Result.Success(1 / tangent)
})

const handleUnaryMinus: OperationHandlerDelegate = (equation, prevalidationResult) =>
  handleUnarOperation(equation, prevalidationResult, (a) => -a)


export const getDefaultOperatorsAccordingToPriorities: () => OperatorsForPriorityConfiguration[] = () => [
  {
    operators: new Map<string, HandlerDelegate>([
      ["sin", handleSin],
      ["cos", handleCos],
      ["tan", handleTan],
      ["cot", handleCot],
      ["sqrt", handleSqrt],
      ["exp", handleExp],
      ["ln", handleLn],
      ["log", handleLog],
      ["abs", handleAbs]
    ]),
    syntaxValidator: validateUnarFunction,
    fallIfSyntaxValidationFailed: true
  },
  {
    operators: new Map<string, HandlerDelegate>([
      ["^", handlePower]
    ]),
    syntaxValidator: validateBinarOperation,
    fallIfSyntaxValidationFailed: true,
    rightAssociative: true
  },
  {
    operators: new Map<string, HandlerDelegate>([
      // Must not be "-" here: binary subtraction overrides that key in the
      // tree builder's priority map and would leave unary minus unindexed.
      ["unary-", handleUnaryMinus]
    ]),
    syntaxValidator: validateUnarMinus,
    fallIfSyntaxValidationFailed: false
  },
  {
    operators: new Map<string, HandlerDelegate>([
      ["*", handleMultiplication],
      [":", handleDivisionOperation],
      ["/", handleDivisionOperation],
      ["\\", handleDivisionOperation]
    ]),
    syntaxValidator: validateBinarOperation,
    fallIfSyntaxValidationFailed: true
  },
  {
    operators: new Map<string, HandlerDelegate>([
      ["+", handleSum],
      ["-", handleDiff]
    ]),
    syntaxValidator: validateBinarOperation,
    fallIfSyntaxValidationFailed: true
  }
]

export const defaultDefinedNames = [...new Set(
  getDefaultOperatorsAccordingToPriorities().flatMap(item => Array.from(item.operators.keys()))
)]
