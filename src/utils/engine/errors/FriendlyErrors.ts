import type { Token } from '../core/Token'
import type { ErrorSpan } from '../core/Result'

/** All user-facing failures use the same plain-English voice and source spans. */
export const spanForToken = (token: Token): ErrorSpan => ({
  start: token.initStringIndex,
  length: (token.sourceSymbol ?? token.fromString).length
})

export const spanAt = (start: number, length = 1): ErrorSpan => ({ start, length })

export const tokenLabel = (token: Token): string => token.sourceSymbol ?? token.fromString

const quote = (value: string): string => `"${value}"`

export const friendlyErrors = {
  emptyEquation: () => 'The expression is empty — type a calculation to get started',
  unexpectedCharacter: (character: string) => `Unexpected character ${quote(character)}`,
  unknownWord: (name: string) => `Unknown function or constant ${quote(name)} (unknown symbol)`,
  unknownSymbol: (symbol: string) => `Unknown function or constant ${quote(symbol)} (unknown symbol)`,
  extraClosingBracket: () => 'Extra closing bracket ")" with no matching "(" — bracket mismatch',
  emptyBrackets: () => 'Empty brackets "()" cannot be calculated',
  missingOperator: (left: string, right: string) =>
    `Missing an operator between ${quote(left)} and ${quote(right)}`,
  missingRightArgument: (operator: string, isFunction = false) => isFunction
    ? `Function ${quote(operator)} needs a value or "(" after it (right argument missing)`
    : `Operator ${quote(operator)} needs a number after it (right argument missing)`,
  missingLeftArgument: (operator: string) =>
    `Operator ${quote(operator)} needs a number before it (left argument missing)`,
  expectedNumberAfter: (operator: string, found: string) =>
    `Expected a number after ${quote(operator)}, but found ${quote(found)}`,
  expectedNumberBefore: (operator: string, found: string) =>
    `Expected a number before ${quote(operator)}, but found ${quote(found)}`,
  divideByZero: () => 'Cannot divide by zero',
  sqrtNegative: () => 'Cannot take square root of a negative number',
  logNonPositive: () => 'Logarithm input must be greater than zero — it needs a positive number',
  cotZero: () => 'Cannot divide by zero in cotangent',
  nonFinite: () => 'This calculation does not give a finite number',
  missingArgument: () => 'A number is missing for this operation',
  expectedNumber: () => 'Expected a number here',
  unusableOperation: () => 'This calculation could not be finished',
  unusableMinus: () => 'This minus sign has no number to work with'
} as const
