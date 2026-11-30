import { tokenTypes } from '../parsing/tokenTypes/TokenTypes'
import type { ValueToken } from '../core/Token'

/** Built-in names stay lowercase because WordTokenType only accepts a-z. */
const mathConstants = {
  pi: Math.PI,
  e: Math.E
} as const

type MathConstantName = keyof typeof mathConstants

export const isMathConstant = (name: string): name is MathConstantName =>
  Object.prototype.hasOwnProperty.call(mathConstants, name)

export const getMathConstantNames = (): readonly MathConstantName[] =>
  Object.keys(mathConstants) as MathConstantName[]

export const createMathConstantToken = (name: MathConstantName): ValueToken<number> => ({
  type: tokenTypes.NumberTokenType,
  value: mathConstants[name],
  span: { start: 0, length: String(mathConstants[name]).length }
})
