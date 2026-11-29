/** Character position of a highlighted span inside a trace expression. */
export interface HighlightRange {
  readonly start: number
  readonly length: number
}

/** Exact slices around the text a step highlights, so the UI never re-parses strings. */
export interface ExpressionSlices {
  readonly prefix: string
  readonly target: string
  readonly suffix: string
}

/** A single in-place operator/alias collapse recorded during evaluation. */
export interface EvaluationStep {
  readonly nodeName: string
  readonly operation: string
  readonly description: string
  readonly expressionBefore: string
  readonly beforeStartOffset: number
  readonly beforeLength: number
  readonly beforeSlices: ExpressionSlices
  readonly replacedFragment: string
  readonly replacement: string
  readonly expressionAfter: string
  readonly afterHighlightRange: HighlightRange
  readonly afterSlices: ExpressionSlices
}

export type EvaluationStepRecorder = (step: EvaluationStep) => void
