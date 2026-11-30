import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import './App.css'
import {
  evaluateExpression,
  type BracketInfo,
  type DetailedEvaluationResult,
  type SourceSpan
} from './utils'

interface CalculatorButton {
  readonly label: string
  readonly insert?: string
  readonly action?: 'clear' | 'backspace' | 'evaluate'
  readonly variant?: 'function' | 'operator' | 'constant' | 'equals'
}

interface HistoryEntry {
  readonly id: number
  readonly expression: string
  readonly result: number
}

const functionButtons: readonly CalculatorButton[] = [
  { label: 'sin(', insert: 'sin(', variant: 'function' },
  { label: 'cos(', insert: 'cos(', variant: 'function' },
  { label: 'tan(', insert: 'tan(', variant: 'function' },
  { label: 'ln(', insert: 'ln(', variant: 'function' },
  { label: 'log(', insert: 'log(', variant: 'function' },
  { label: '√', insert: 'sqrt(', variant: 'function' },
  { label: 'eˣ', insert: 'exp(', variant: 'function' },
  { label: 'abs(', insert: 'abs(', variant: 'function' },
  { label: 'cot(', insert: 'cot(', variant: 'function' },
  { label: 'π', insert: 'pi', variant: 'constant' },
  { label: 'e', insert: 'e', variant: 'constant' }
]

const buttons: readonly CalculatorButton[] = [
  { label: 'AC', action: 'clear', variant: 'function' },
  { label: '⌫', action: 'backspace', variant: 'function' },
  { label: '(', insert: '(', variant: 'function' },
  { label: ')', insert: ')', variant: 'function' },
  { label: '7', insert: '7' },
  { label: '8', insert: '8' },
  { label: '9', insert: '9' },
  { label: '÷', insert: '/', variant: 'operator' },
  { label: '4', insert: '4' },
  { label: '5', insert: '5' },
  { label: '6', insert: '6' },
  { label: '×', insert: '*', variant: 'operator' },
  { label: '1', insert: '1' },
  { label: '2', insert: '2' },
  { label: '3', insert: '3' },
  { label: '−', insert: '-', variant: 'operator' },
  { label: '0', insert: '0' },
  { label: '.', insert: '.' },
  { label: '^', insert: '^', variant: 'operator' },
  { label: '+', insert: '+', variant: 'operator' },
  { label: '=', action: 'evaluate', variant: 'equals' }
]

const formatResult = (value: number): string => {
  if (!Number.isFinite(value)) {
    return String(value)
  }

  return String(Number(value.toPrecision(12)))
}

/** UI-only palette: the engine returns bracket data, never presentation colors. */
const ROOT_COLOR = '#94a3b8'
const ALIAS_COLORS = [
  '#7dd3fc', '#c4b5fd', '#86efac', '#fbbf24',
  '#fda4af', '#5eead4', '#fcd34d', '#a5b4fc',
  '#f9a8d4', '#a3e635', '#fdba74', '#67e8f9',
  '#d8b4fe', '#fed7aa', '#bef264', '#93c5fd'
] as const

const colorForBrackets = (brackets: readonly BracketInfo[]): Map<string, string> => {
  const rootName = brackets.find(bracket => bracket.depth === 0)?.name
  return new Map(brackets.map((bracket, index) => [
    bracket.name,
    bracket.name === rootName
      ? ROOT_COLOR
      : ALIAS_COLORS[(index - 1) % ALIAS_COLORS.length]
  ]))
}

function App() {
  const [expression, setExpression] = useState('')
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [errorSpan, setErrorSpan] = useState<SourceSpan | null>(null)
  const [history, setHistory] = useState<readonly HistoryEntry[]>([])
  const [trace, setTrace] = useState<DetailedEvaluationResult | null>(null)
  const [showSteps, setShowSteps] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const highlightBackdropRef = useRef<HTMLDivElement>(null)
  const pendingSelection = useRef<number | null>(null)
  const nextHistoryId = useRef(0)

  useEffect(() => {
    const selection = pendingSelection.current
    if (selection !== null && inputRef.current) {
      inputRef.current.setSelectionRange(selection, selection)
      pendingSelection.current = null
    }
  }, [expression])

  // History is a true overlay layer: Escape always dismisses it first.
  useEffect(() => {
    if (!showHistory) {
      return
    }

    const closeOnEscape = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setShowHistory(false)
        inputRef.current?.focus()
      }
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [showHistory])

  const clearTrace = (): void => {
    setTrace(null)
    setShowSteps(false)
  }

  const clearAll = (): void => {
    setExpression('')
    setResult(null)
    setError(null)
    setErrorSpan(null)
    clearTrace()
    pendingSelection.current = 0
    inputRef.current?.focus()
  }

  const insertText = (text: string): void => {
    const input = inputRef.current
    const start = input?.selectionStart ?? expression.length
    const end = input?.selectionEnd ?? expression.length

    setExpression(expression.slice(0, start) + text + expression.slice(end))
    pendingSelection.current = start + text.length
    setError(null)
    setErrorSpan(null)
    input?.focus()
  }

  const backspace = (): void => {
    const input = inputRef.current
    const start = input?.selectionStart ?? expression.length
    const end = input?.selectionEnd ?? expression.length
    if (start === 0 && end === 0) {
      return
    }

    const deleteStart = start === end ? start - 1 : start
    setExpression(expression.slice(0, deleteStart) + expression.slice(end))
    pendingSelection.current = deleteStart
    setError(null)
    setErrorSpan(null)
    input?.focus()
  }

  const evaluate = (): void => {
    if (expression.trim().length === 0) {
      setResult(null)
      setError('Enter an expression to evaluate.')
      setErrorSpan(null)
      clearTrace()
      inputRef.current?.focus()
      return
    }

    const evaluation = evaluateExpression(expression, true)
    if (!evaluation.Success) {
      setResult(null)
      setError(evaluation.Message)
      setErrorSpan(evaluation.errorSpan ?? null)
      clearTrace()
      inputRef.current?.focus()
      return
    }

    const { value } = evaluation.Result
    setError(null)
    setErrorSpan(null)
    setResult(formatResult(value))

    const entry: HistoryEntry = {
      id: nextHistoryId.current,
      expression,
      result: value
    }
    nextHistoryId.current += 1
    setHistory(previous => [entry, ...previous].slice(0, 12))
    setTrace(evaluation.Result)

    inputRef.current?.focus()
  }

  const loadHistoryEntry = (entry: HistoryEntry): void => {
    setExpression(entry.expression)
    setResult(formatResult(entry.result))
    setError(null)
    setErrorSpan(null)
    clearTrace()
    setShowHistory(false)
    pendingSelection.current = entry.expression.length
    inputRef.current?.focus()
  }

  const handleButton = (button: CalculatorButton): void => {
    if (button.action === 'clear') {
      clearAll()
    } else if (button.action === 'backspace') {
      backspace()
    } else if (button.action === 'evaluate') {
      evaluate()
    } else if (button.insert !== undefined) {
      insertText(button.insert)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (showHistory) {
      return
    }

    if (event.key === 'Enter' || event.key === '=') {
      event.preventDefault()
      evaluate()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      clearAll()
    }
  }

  const rootName = trace?.brackets.find(bracket => bracket.depth === 0)?.name ?? ''
  const bracketColors = trace ? colorForBrackets(trace.brackets) : new Map<string, string>()
  const colorOf = (name: string): string => bracketColors.get(name) ?? ROOT_COLOR
  const bracketRows = trace
    ? trace.brackets
      .filter(bracket => bracket.depth > 0)
      .map(bracket => {
        const start = Math.max(0, Math.min(bracket.startIndex, trace.source.length))
        const end = Math.max(start, Math.min(bracket.endIndex + 1, trace.source.length))
        return {
          bracket,
          color: colorOf(bracket.name),
          prefix: trace.source.slice(0, start),
          fragment: trace.source.slice(start, end),
          suffix: trace.source.slice(end)
        }
      })
    : []

  const highlightStart = errorSpan
    ? Math.max(0, Math.min(errorSpan.start, expression.length))
    : 0
  const highlightEnd = errorSpan
    ? Math.max(highlightStart, Math.min(highlightStart + errorSpan.length, expression.length))
    : 0
  const showErrorHighlight = Boolean(error && errorSpan && highlightEnd > highlightStart)

  useEffect(() => {
    const input = inputRef.current
    const backdrop = highlightBackdropRef.current
    if (input && backdrop) {
      backdrop.scrollLeft = input.scrollLeft
    }
  }, [showErrorHighlight, highlightStart, highlightEnd])

  return (
    <div className="app-shell">
      <header className="app-header">
        <p className="app-eyebrow">Custom parser · linked-list engine</p>
        <h1 className="app-title">The Calc</h1>
        <p className="app-subtitle">Type an expression or tap the keypad.</p>
        <div className="header-actions">
          <button
            type="button"
            className="history-toggle"
            onClick={() => setShowHistory(true)}
            aria-haspopup="dialog"
            aria-expanded={showHistory}
          >
            <span aria-hidden="true">☰</span> History
            {history.length > 0 && <span className="history-badge">{history.length}</span>}
          </button>
        </div>
      </header>

      <main className="calculator-layout">
        <section className="card calculator-card" aria-label="Calculator">
          <div className="display">
            <div className={`input-overlay-wrapper${showErrorHighlight ? ' has-error' : ''}`}>
              <div
                ref={highlightBackdropRef}
                className="input-highlight-backdrop"
                aria-hidden="true"
              >
                {showErrorHighlight && (
                  <>
                    {expression.slice(0, highlightStart)}
                    <mark className="input-error-token">
                      {expression.slice(highlightStart, highlightEnd)}
                    </mark>
                    {expression.slice(highlightEnd)}
                  </>
                )}
              </div>
              <input
                ref={inputRef}
                className={`expression-input${showErrorHighlight ? ' has-highlight-backdrop' : ''}`}
                type="text"
                value={expression}
                onChange={event => {
                  setExpression(event.target.value)
                  setError(null)
                  setErrorSpan(null)
                }}
                onScroll={event => {
                  const backdrop = highlightBackdropRef.current
                  if (backdrop) {
                    backdrop.scrollLeft = event.currentTarget.scrollLeft
                  }
                }}
                onKeyDown={handleKeyDown}
                placeholder="2^3^2 · sqrt(16) · pi"
                aria-label="Expression"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
              />
            </div>
            <output className="result-value" aria-live="polite">{result ?? '—'}</output>
          </div>

          <div
            className={error ? 'status status-error error-banner' : 'status status-hint'}
            role={error ? 'alert' : undefined}
          >
            <span>{error ?? 'Enter = evaluate · Esc = clear'}</span>
          </div>

          <div className="function-strip" aria-label="Functions and constants">
            {functionButtons.map(button => (
              <button
                key={button.label}
                type="button"
                className={`key key-function${button.variant === 'constant' ? ' key-constant' : ''}`}
                onClick={() => handleButton(button)}
              >
                {button.label}
              </button>
            ))}
          </div>

          <div className="keypad">
            {buttons.map(button => (
              <button
                key={button.label}
                type="button"
                className={button.variant ? `key key-${button.variant}` : 'key'}
                onClick={() => handleButton(button)}
              >
                {button.label}
              </button>
            ))}
          </div>

          <div className="utility-row">
            <button
              type="button"
              className="explain-toggle"
              onClick={() => setShowSteps(current => !current)}
              disabled={trace === null}
              aria-expanded={showSteps}
              aria-controls="explain-drawer"
            >
              {showSteps ? 'Hide Steps' : 'Explain Steps'}
            </button>
            <span className="utility-hint">
              {trace
                ? `${trace.steps.length} small steps · ${trace.brackets.length} brackets`
                : 'Evaluate to see the steps'}
            </span>
          </div>
        </section>

        <aside
          id="explain-drawer"
          className={`card steps-drawer${showSteps ? ' is-open' : ''}`}
          aria-label="Explain Steps"
          aria-hidden={!showSteps}
        >
          {showSteps && trace && (
            <div className="drawer-content">
              <div className="drawer-header">
                <div>
                  <p className="drawer-eyebrow">Under the hood</p>
                  <h2>Explain Steps</h2>
                </div>
                <button
                  type="button"
                  className="drawer-close"
                  onClick={() => setShowSteps(false)}
                  tabIndex={showSteps ? 0 : -1}
                  aria-label="Close Explain Steps"
                >
                  ×
                </button>
              </div>
              <p className="drawer-intro">See how each small calculation turns into a number.</p>

              <section className="split-section">
                <h3>Step 0 · Splitting Brackets</h3>
                <p className="split-intro">
                  Each bracket pair gets its own colour, from this original expression into the
                  breakdown and the steps below.
                </p>
                <code className="split-source">{trace.source}</code>
                {bracketRows.length === 0 ? (
                  <p className="split-empty">No brackets to split in this expression.</p>
                ) : (
                  <ul className="split-list">
                    {bracketRows.map(({ bracket, color, prefix, fragment, suffix }) => (
                      <li className="split-row" key={bracket.name}>
                        <span className="split-alias" style={{ color }}>
                          {bracket.name} · depth {bracket.depth}
                        </span>
                        <code className="split-expression">
                          {prefix}
                          <mark
                            className="split-fragment"
                            style={{
                              backgroundColor: `${color}33`,
                              borderBottomColor: color,
                              color
                            }}
                          >
                            {fragment}
                          </mark>
                          {suffix}
                        </code>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="breakdown-section">
                <h3>Bracket breakdown</h3>
                <ul className="breakdown-list">
                  {trace.brackets.map(bracket => (
                    <li
                      className="breakdown-item"
                      key={bracket.name}
                      style={{ borderLeftColor: colorOf(bracket.name) }}
                    >
                      <span className="breakdown-label" style={{ color: colorOf(bracket.name) }}>
                        {bracket.depth === 0
                          ? `Main (${bracket.name})`
                          : `Brackets (${bracket.name})`}
                      </span>
                      <code className="breakdown-expression">
                        {trace.rawExpressions[bracket.name] ?? ''}
                      </code>
                      <span className="breakdown-equals">=</span>
                      <strong className="breakdown-result">
                        {formatResult(bracket.result ?? 0)}
                      </strong>
                      {bracket.children.length > 0 && (
                        <span className="breakdown-children">
                          splits into {bracket.children.toJSON().join(', ')}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="trace-section">
                <h3>Step by step</h3>
                <ol className="explain-steps">
                  {trace.steps.map((step, index) => {
                    const stepColor = colorOf(step.nodeName)
                    return (
                      <li
                        className="explain-step"
                        key={`${step.nodeName}-${index}`}
                        style={{ borderLeftColor: stepColor }}
                      >
                        <p className="step-heading">
                          <span
                            className="step-number"
                            style={{
                              backgroundColor: `${stepColor}33`,
                              borderColor: `${stepColor}66`,
                              color: stepColor
                            }}
                          >
                            {index + 1}
                          </span>
                          <span className="step-location" style={{ color: stepColor }}>
                            {step.nodeName === rootName ? 'Main' : `Inside ${step.nodeName}`}:
                          </span>{' '}
                          {step.description}
                        </p>
                        <div className="trace-lines">
                          <div className="trace-line">
                            <span className="trace-label trace-label-before">Before</span>
                            <code>
                              {step.beforeSlices.prefix}
                              <mark className="mark-amber">{step.beforeSlices.target}</mark>
                              {step.beforeSlices.suffix}
                            </code>
                          </div>
                          <div className="trace-line">
                            <span className="trace-label trace-label-after">After</span>
                            <code>
                              {step.afterSlices.prefix}
                              <mark className="mark-green">{step.afterSlices.target}</mark>
                              {step.afterSlices.suffix}
                            </code>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </section>
            </div>
          )}
        </aside>
      </main>

      {showHistory && (
        <div className="history-layer">
          <div
            className="history-backdrop"
            onClick={() => setShowHistory(false)}
            aria-hidden="true"
          />
          <aside className="history-overlay card" role="dialog" aria-modal="true" aria-label="Calculation history">
            <div className="history-header">
              <div>
                <p className="drawer-eyebrow">Recent work</p>
                <h2>History</h2>
              </div>
              <button
                type="button"
                className="drawer-close"
                onClick={() => setShowHistory(false)}
                aria-label="Close History"
              >
                ×
              </button>
            </div>
            <div className="history-overlay-actions">
              <span className="utility-hint">
                {history.length === 0
                  ? 'Nothing saved yet'
                  : `${history.length} saved calculation${history.length === 1 ? '' : 's'}`}
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  className="clear-history"
                  onClick={() => setHistory([])}
                >
                  Clear all
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="history-empty">
                Successful evaluations appear here. Click one to load it again.
              </p>
            ) : (
              <ul className="history-list">
                {history.map(entry => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="history-item"
                      onClick={() => loadHistoryEntry(entry)}
                    >
                      <span className="history-expression">{entry.expression}</span>
                      <span className="history-result">= {formatResult(entry.result)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}

export default App
