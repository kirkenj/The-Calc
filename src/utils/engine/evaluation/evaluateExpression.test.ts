import { describe, expect, it } from 'vitest'
import { evaluateExpression } from '../../index'
import { DoubleLinkedListClass } from '../collections/DoubleLinkedListClass'

const expectSuccess = (equation: string, expected: number): void => {
  const result = evaluateExpression(equation)
  expect(result.Success, result.Success ? '' : result.Message).toBe(true)
  if (result.Success) {
    expect(result.Result.value).toBeCloseTo(expected, 10)
  }
}

const expectFailure = (equation: string, messagePart?: string): void => {
  const result = evaluateExpression(equation)
  expect(result.Success).toBe(false)
  if (!result.Success && messagePart) {
    expect(result.Message.toLowerCase()).toContain(messagePart.toLowerCase())
  }
}

const expectFailureWithSpan = (
  equation: string,
  messagePart: string,
  span: { readonly start: number; readonly length: number }
): void => {
  const result = evaluateExpression(equation)
  expect(result.Success).toBe(false)
  if (!result.Success) {
    expect(result.Message).toContain(messagePart)
    expect(result.errorSpan).toEqual(span)
  }
}

describe('evaluateExpression', () => {
  describe('basic arithmetic and priorities', () => {
    it('returns only the value by default', () => {
      const result = evaluateExpression('2 + 2 * 2')
      expect(result.Success, result.Success ? '' : result.Message).toBe(true)
      if (!result.Success) return

      expect(result.Result.value).toBeCloseTo(6, 10)
      expect(result.Result.source).toBe('2 + 2 * 2')
      expect(result.Result.brackets.map(bracket => bracket.name)).toEqual(['@A'])
      expect(result.Result.rawExpressions).toEqual({})
      expect(result.Result.steps).toEqual([])
    })

    it('multiplies before adding', () => {
      expectSuccess('2 + 2 * 2', 6)
    })

    it('evaluates nested parentheses', () => {
      expectSuccess('((1 + 2) * (3 + 4))', 21)
    })

    it('evaluates a single parenthesized expression', () => {
      expectSuccess('(1 + 2) * 3', 9)
    })

    it('keeps binary subtraction and division left-associative', () => {
      expectSuccess('10 - 4 - 3', 3)
      expectSuccess('12 / 4 / 3', 1)
    })

    it('supports all configured division symbols', () => {
      expectSuccess('12 : 4', 3)
      expectSuccess('12 / 4', 3)
      expectSuccess('12 \\ 4', 3)
    })

    it('ignores whitespace around tokens', () => {
      expectSuccess('  2   +   3  ', 5)
      expectSuccess('  ( 1 + 2 )  *  4 ', 12)
    })
  })

  describe('unary minus', () => {
    it('handles a leading minus', () => {
      expectSuccess('-5', -5)
    })

    it('handles a minus before a bracket', () => {
      expectSuccess('-(2 + 3)', -5)
    })

    it('handles a minus after another operator, even across whitespace', () => {
      expectSuccess('2 * -3', -6)
      expectSuccess('8 - -3', 11)
    })

    it('handles a minus inside parentheses', () => {
      expectSuccess('2 * (-3)', -6)
    })

    it('collapses consecutive unary minuses', () => {
      expectSuccess('--5', 5)
    })

    it('still treats a minus between numbers as subtraction', () => {
      expectSuccess('2 - 3', -1)
    })
  })

  describe('functions', () => {
    it('calls sin with a plain argument', () => {
      expectSuccess('sin 0', 0)
    })

    it('calls sin with a bracketed argument', () => {
      expectSuccess('sin(1 + 2)', Math.sin(3))
    })

    it('handles whitespace around a function call', () => {
      expectSuccess('  sin   ( 1 + 2 )  ', Math.sin(3))
    })

    it('uses function results as operands', () => {
      expectSuccess('1 + sin 0', 1)
      expectSuccess('sin (1 + 2) * 2', Math.sin(3) * 2)
    })
  })

  describe('exponentiation', () => {
    it('evaluates right-associative exponent towers', () => {
      expectSuccess('2^3^2', 512)
    })

    it('gives exponentiation priority over unary minus', () => {
      expectSuccess('-2^2', -4)
      expectSuccess('(-2)^2', 4)
    })

    it('handles a plain power and fractional result', () => {
      expectSuccess('2 ^ 3', 8)
      expectSuccess('4 ^ 0.5', 2)
    })
  })

  describe('extended functions and constants', () => {
    it('calculates the new unary functions', () => {
      expectSuccess('sqrt(16)', 4)
      expectSuccess('exp(0)', 1)
      expectSuccess('ln(1)', 0)
      expectSuccess('log(100)', 2)
      expectSuccess('cos(0)', 1)
      expectSuccess('tan(0)', 0)
      expectSuccess('cot(1)', 1 / Math.tan(1))
      expectSuccess('abs(-7)', 7)
    })

    it('resolves built-in constants before operators', () => {
      expectSuccess('pi', Math.PI)
      expectSuccess('e', Math.E)
      expectSuccess('2 * pi', 2 * Math.PI)
      expectSuccess('e^0', 1)
    })

    it('explains constant substitution in plain English', () => {
      const result = evaluateExpression('pi + 1', true)
      expect(result.Success, result.Success ? '' : result.Message).toBe(true)
      if (!result.Success) return

      expect(result.Result.steps[0]?.description).toContain('Use the constant pi')
    })
  })

  describe('math domain errors', () => {
    it('fails cleanly for impossible real-number operations', () => {
      expectFailure('sqrt(-1)', 'negative')
      expectFailure('ln(0)', 'positive')
      expectFailure('log(-5)', 'positive')
      expectFailure('(-2)^0.5', 'finite')
      expectFailure('exp(1000)', 'finite')
      expectFailure('cot(0)', 'zero')
    })
  })

  describe('decimals', () => {
    it('adds decimal numbers', () => {
      expectSuccess('1.5 + 2.25', 3.75)
    })

    it('multiplies decimal numbers', () => {
      expectSuccess('2 * 0.5', 1)
    })

    it('applies unary minus to decimals', () => {
      expectSuccess('-1.25', -1.25)
    })
  })

  describe('validation errors', () => {
    it('fails on division by zero', () => {
      expectFailure('1 / 0', 'zero')
      expectFailure('1 : (2 - 2)', 'zero')
    })

    it('auto-closes unclosed opening brackets', () => {
      expectSuccess('(1 + 2', 3)
      expectSuccess('((1 + 2) * 3', 9)
      expectSuccess('2 * (3 + (4 + 5', 24)
      expectSuccess('sin(0', 0)
    })

    it('fails on extra closing brackets', () => {
      expectFailure('1 + 2)', 'mismatch')
      expectFailure(')(1 + 2)', 'mismatch')
    })

    it('fails on empty brackets', () => {
      expectFailure('2 + ()', 'empty brackets')
      expectFailure('( )', 'empty brackets')
    })

    it('fails on unknown symbols', () => {
      expectFailure('foo', 'unknown symbol')
      expectFailure('2 + foo')
    })

    it('fails on empty or incomplete expressions', () => {
      expectFailure('', 'empty')
      expectFailure('()', 'empty')
      expectFailure('1 +', 'right argument')
      expectFailure('* 2', 'left argument')
    })
  })

  describe('friendly errors with source spans', () => {
    it('blames an unknown function or constant directly', () => {
      expectFailureWithSpan(
        '32*pipipi(52+(321*31))',
        'Unknown function or constant "pipipi"',
        { start: 3, length: 6 }
      )
    })

    it('explains a missing operand after an operator', () => {
      expectFailureWithSpan(
        '5 * + 2',
        'Expected a number after "*", but found "+"',
        { start: 4, length: 1 }
      )
    })

    it('explains a missing operator between two values', () => {
      expectFailureWithSpan(
        '2 (3 + 4)',
        'Missing an operator between "2" and "("',
        { start: 2, length: 1 }
      )
    })

    it('points at the zero divisor', () => {
      expectFailureWithSpan('1 / 0', 'Cannot divide by zero', { start: 4, length: 1 })
    })

    it('uses plain English for impossible math', () => {
      expectFailure('sqrt(-1)', 'Cannot take square root of a negative number')
      expectFailure('ln(0)', 'greater than zero')
    })
  })
})

describe('evaluateExpression with steps', () => {
  it('exposes the evaluated brackets with raw expressions and results', () => {
    const result = evaluateExpression('2 + (3 * 4 - sin(0))', true)

    expect(result.Success, result.Success ? '' : result.Message).toBe(true)
    if (!result.Success) return

    expect(result.Result.value).toBeCloseTo(14, 10)
    expect(result.Result.source).toBe('2 + (3 * 4 - sin(0))')
    expect(result.Result.brackets.map(bracket => ({
      name: bracket.name,
      result: bracket.result,
      children: bracket.children.toJSON(),
      startIndex: bracket.startIndex,
      endIndex: bracket.endIndex,
      depth: bracket.depth
    }))).toEqual([
      {
        name: '@A', result: 14, children: ['@B'],
        startIndex: 0, endIndex: 19, depth: 0
      },
      {
        name: '@B', result: 12, children: ['@C'],
        startIndex: 4, endIndex: 19, depth: 1
      },
      {
        name: '@C', result: 0, children: [],
        startIndex: 16, endIndex: 18, depth: 2
      }
    ])
    expect(result.Result.rawExpressions).toEqual({
      '@A': '2 + @B',
      '@B': '3 * 4 - sin@C',
      '@C': '0'
    })
  })

  it('captures accurate bracket slicing indices and depths for nested brackets', () => {
    const equation = '12 * (124 * 32 + sin(0)) + 225'
    const result = evaluateExpression(equation, true)

    expect(result.Success, result.Success ? '' : result.Message).toBe(true)
    if (!result.Success) return

    expect(result.Result.value).toBeCloseTo(47841, 10)
    expect(result.Result.source).toBe(equation)
    expect(result.Result.brackets.map(bracket => ({
      name: bracket.name,
      startIndex: bracket.startIndex,
      endIndex: bracket.endIndex,
      depth: bracket.depth
    }))).toEqual([
      { name: '@A', startIndex: 0, endIndex: 29, depth: 0 },
      { name: '@B', startIndex: 5, endIndex: 23, depth: 1 },
      { name: '@C', startIndex: 20, endIndex: 22, depth: 2 }
    ])
  })

  it('clamps auto-closed bracket bounds to the final character', () => {
    const result = evaluateExpression('2 * (3 + 4', true)

    expect(result.Success, result.Success ? '' : result.Message).toBe(true)
    if (!result.Success) return

    expect(result.Result.value).toBeCloseTo(14, 10)
    expect(result.Result.brackets.map(bracket => ({
      name: bracket.name,
      startIndex: bracket.startIndex,
      endIndex: bracket.endIndex,
      depth: bracket.depth
    }))).toEqual([
      { name: '@A', startIndex: 0, endIndex: 9, depth: 0 },
      { name: '@B', startIndex: 4, endIndex: 9, depth: 1 }
    ])
  })

  it('traces every collapse from child brackets up to the entry node with highlight data', () => {
    const result = evaluateExpression('2 + (3 * 4 - sin(0))', true)

    expect(result.Success, result.Success ? '' : result.Message).toBe(true)
    if (!result.Success) return

    expect(result.Result.steps).toEqual([
      {
        nodeName: '@B',
        operation: 'alias',
        description: 'Substitute result of brackets @C (0)',
        expressionBefore: '3 * 4 - sin@C',
        beforeStartOffset: 11,
        beforeLength: 2,
        beforeSlices: { prefix: '3 * 4 - sin', target: '@C', suffix: '' },
        replacedFragment: '@C',
        replacement: '0',
        expressionAfter: '3 * 4 - sin0',
        afterHighlightRange: { start: 11, length: 1 },
        afterSlices: { prefix: '3 * 4 - sin', target: '0', suffix: '' }
      },
      {
        nodeName: '@B',
        operation: 'sin',
        description: 'Calculate sin(0)',
        expressionBefore: '3 * 4 - sin0',
        beforeStartOffset: 8,
        beforeLength: 4,
        beforeSlices: { prefix: '3 * 4 - ', target: 'sin0', suffix: '' },
        replacedFragment: 'sin0',
        replacement: '0',
        expressionAfter: '3 * 4 - 0',
        afterHighlightRange: { start: 8, length: 1 },
        afterSlices: { prefix: '3 * 4 - ', target: '0', suffix: '' }
      },
      {
        nodeName: '@B',
        operation: '*',
        description: 'Multiply 3 * 4',
        expressionBefore: '3 * 4 - 0',
        beforeStartOffset: 0,
        beforeLength: 5,
        beforeSlices: { prefix: '', target: '3 * 4', suffix: ' - 0' },
        replacedFragment: '3 * 4',
        replacement: '12',
        expressionAfter: '12 - 0',
        afterHighlightRange: { start: 0, length: 2 },
        afterSlices: { prefix: '', target: '12', suffix: ' - 0' }
      },
      {
        nodeName: '@B',
        operation: '-',
        description: 'Subtract 12 - 0',
        expressionBefore: '12 - 0',
        beforeStartOffset: 0,
        beforeLength: 6,
        beforeSlices: { prefix: '', target: '12 - 0', suffix: '' },
        replacedFragment: '12 - 0',
        replacement: '12',
        expressionAfter: '12',
        afterHighlightRange: { start: 0, length: 2 },
        afterSlices: { prefix: '', target: '12', suffix: '' }
      },
      {
        nodeName: '@A',
        operation: 'alias',
        description: 'Substitute result of brackets @B (12)',
        expressionBefore: '2 + @B',
        beforeStartOffset: 4,
        beforeLength: 2,
        beforeSlices: { prefix: '2 + ', target: '@B', suffix: '' },
        replacedFragment: '@B',
        replacement: '12',
        expressionAfter: '2 + 12',
        afterHighlightRange: { start: 4, length: 2 },
        afterSlices: { prefix: '2 + ', target: '12', suffix: '' }
      },
      {
        nodeName: '@A',
        operation: '+',
        description: 'Add 2 + 12',
        expressionBefore: '2 + 12',
        beforeStartOffset: 0,
        beforeLength: 6,
        beforeSlices: { prefix: '', target: '2 + 12', suffix: '' },
        replacedFragment: '2 + 12',
        replacement: '14',
        expressionAfter: '14',
        afterHighlightRange: { start: 0, length: 2 },
        afterSlices: { prefix: '', target: '14', suffix: '' }
      }
    ])
  })

  it('traces unary minus in plain English before the surrounding multiplication', () => {
    const result = evaluateExpression('2 * -3', true)

    expect(result.Success, result.Success ? '' : result.Message).toBe(true)
    if (!result.Success) return

    expect(result.Result.value).toBeCloseTo(-6, 10)
    expect(result.Result.brackets.map(bracket => ({
      name: bracket.name,
      result: bracket.result,
      children: bracket.children.toJSON(),
      startIndex: bracket.startIndex,
      endIndex: bracket.endIndex,
      depth: bracket.depth
    }))).toEqual([
      {
        name: '@A', result: -6, children: [],
        startIndex: 0, endIndex: 5, depth: 0
      }
    ])
    expect(result.Result.rawExpressions).toEqual({ '@A': '2 * -3' })
    expect(result.Result.steps).toEqual([
      {
        nodeName: '@A',
        operation: 'unary-',
        description: 'Apply unary minus to 3',
        expressionBefore: '2 * -3',
        beforeStartOffset: 4,
        beforeLength: 2,
        beforeSlices: { prefix: '2 * ', target: '-3', suffix: '' },
        replacedFragment: '-3',
        replacement: '-3',
        expressionAfter: '2 * -3',
        afterHighlightRange: { start: 4, length: 2 },
        afterSlices: { prefix: '2 * ', target: '-3', suffix: '' }
      },
      {
        nodeName: '@A',
        operation: '*',
        description: 'Multiply 2 * -3',
        expressionBefore: '2 * -3',
        beforeStartOffset: 0,
        beforeLength: 6,
        beforeSlices: { prefix: '', target: '2 * -3', suffix: '' },
        replacedFragment: '2 * -3',
        replacement: '-6',
        expressionAfter: '-6',
        afterHighlightRange: { start: 0, length: 2 },
        afterSlices: { prefix: '', target: '-6', suffix: '' }
      }
    ])
  })

  it('provides exact before/after slices for straightforward arithmetic', () => {
    const result = evaluateExpression('12 * 32 + 225', true)

    expect(result.Success, result.Success ? '' : result.Message).toBe(true)
    if (!result.Success) return

    const [firstStep, secondStep] = result.Result.steps
    expect(firstStep.description).toBe('Multiply 12 * 32')
    expect(firstStep.expressionBefore).toBe('12 * 32 + 225')
    expect(firstStep.beforeStartOffset).toBe(0)
    expect(firstStep.beforeLength).toBe(7)
    expect(firstStep.beforeSlices).toEqual({ prefix: '', target: '12 * 32', suffix: ' + 225' })
    expect(firstStep.afterHighlightRange).toEqual({ start: 0, length: 3 })
    expect(firstStep.expressionAfter).toBe('384 + 225')
    expect(firstStep.afterSlices).toEqual({ prefix: '', target: '384', suffix: ' + 225' })

    expect(secondStep.description).toBe('Add 384 + 225')
    expect(secondStep.beforeSlices).toEqual({ prefix: '', target: '384 + 225', suffix: '' })
    expect(secondStep.afterSlices).toEqual({ prefix: '', target: '609', suffix: '' })
  })

  it('returns Result.Fail for invalid expressions instead of throwing', () => {
    const result = evaluateExpression('1 / 0', true)

    expect(result.Success).toBe(false)
    if (!result.Success) {
      expect(result.Message.toLowerCase()).toContain('zero')
    }
  })
})

describe('DoubleLinkedListClass iterator Clone', () => {
  it('walks a clone without moving the original iterator', () => {
    const list = new DoubleLinkedListClass<number>()
    ;[1, 2, 3].forEach(value => list.push(value))

    const original = list.GetIteratorAtIndex(1)
    expect(original).not.toBeNull()
    if (!original) return

    const clone = original.Clone()
    expect(clone.GetValue()).toBe(2)

    expect(clone.MoveNext()).toBe(true)
    expect(clone.GetValue()).toBe(3)
    expect(original.GetValue()).toBe(2)

    expect(clone.MovePrev()).toBe(true)
    expect(clone.GetValue()).toBe(2)
    expect(original.GetValue()).toBe(2)
  })
})
