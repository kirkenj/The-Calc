# The Calc

An advanced math expression evaluator and calculator built with React + TypeScript, featuring a **custom doubly linked-list token engine**, **in-place iterator-driven evaluation**, and a **visual step-by-step execution trace**.

The project is not a wrapper around `eval()`. Every character is tokenized, organized into an AST-style bracket tree, and collapsed to a number by a small, purpose-built interpreter. The same interpreter can replay its own work, producing the color-coded **Explain Steps** drawer used in the UI.

---

## Architectural highlights

### Pipeline at a glance

```text
Equation string
  → tokenParser                 DoubleLinkedList<Token>
  → treeBuilder                 Map<string, BracketInfo>   (bracket tree + alias map)
  → evaluateNode                recursive child-first evaluation
  → calculateBracketNode        priority-indexed, in-place collapses
  → Result<DetailedEvaluationResult>   (value, plus trace when requested)
```

The public API lives in `src/utils/index.ts`; the engine is grouped under `src/utils/engine/` (`parsing/`, `tree/`, `evaluation/`, `collections/`). Tokens carry one `span: SourceSpan` (`{ start, length }`) pointing into the original expression; display text, error highlights, and trace slices are derived from that span plus the source string. The single `evaluateExpression(equation, withSteps?)` entry point performs one parse-and-evaluate pass; `withSteps: true` adds the bracket tree and collapse trace.

### Custom doubly linked list and iterators

`src/utils/engine/collections/DoubleLinkedListClass.ts` implements the token container from scratch:

- **Node-level linking.** Each node holds `next`, `prev`, `isDeleted`, and its value. The list maintains `head`, `tail`, `_length`, and a `lastAccess` cursor.
- **`BidirectionalIterator<T>`.** Iterators expose `GetValue()`, `MoveNext()`, `MovePrev()`, `IsDeleted()`, and `Clone()`. `Clone()` is used whenever an operation needs to look around an operator (for example, to find the left/right operand or to measure a source offset) *without* consuming the pre-indexed iterator itself. A moved or deleted node causes explicit failures rather than silent corruption.
- **`lastAccess` cursor caching.** `getNodeByIndex()` chooses the nearest traversal origin among the **head**, **tail**, and the cached `lastAccess` node, then walks only the required distance. Repeated localized lookups therefore stay cheap instead of restarting from index `0` every time.
- **Iterator-based splicing.** `spliceByIterator(iterator, deleteCount, ...items)` detaches a range of nodes by relinking its neighbors and marks removed nodes as deleted. There are no mass array shifts in the evaluation hot path and no stale numeric indices to fix up after every collapse.

The list is also used for bracket children and for trace snapshots, so the same collection primitives appear throughout the engine. `toJSON()` materializes an array only when a snapshot is explicitly requested.

### In-place, O(n)-oriented evaluation engine

`treeBuilder.ts` does more than detect parentheses: while tokens stream in from `parseTokens`, it **pre-indexes iterators** for every operator at its priority level in `BracketInfo.operators: Map<number, BidirectionalIterator<Token>[]>`. Constants and bracket aliases are indexed at the dedicated `ALIAS_OPERATOR_PRIORITY = -1` so they resolve before any arithmetic.

`calculateBracketNode.ts` then processes priorities from lowest numeric value to highest:

| Priority | Operations | Associativity / notes |
| --- | --- | --- |
| `-1` | `@A`, `@B`, … aliases and `pi`, `e` | resolved through the alias pipeline |
| `0` | `sin`, `cos`, `tan`, `cot`, `sqrt`, `exp`, `ln`, `log`, `abs` | unary functions |
| `1` | `^` | right-associative (`2^3^2 = 512`) |
| `2` | `unary-` | chained forms such as `--5` supported |
| `3` | `*`, `/`, `:`, `\` | left-associative |
| `4` | `+`, `-` | left-associative |

For each operation:

1. A syntax validator walks cloned iterators to locate the operands and the exact span to replace.
2. A handler computes the number (with explicit domain checks for `sqrt`, `ln`, `log`, `cot`, division by zero, and non-finite results).
3. `spliceByIterator(...)` replaces the whole span with one numeric token **in place**.

This is linear token visitation per priority pass rather than the repeated `O(n²)` array splicing a naive shunting-yard-style rewriter would incur. Normal expressions need a single pass per priority; a bounded second pass handles dependency chains such as `--5`, where an outer unary operator only becomes valid after an inner one collapses. Expected failures travel through `Result.Fail(message, errorSpan)` instead of exceptions.

### AST-style bracket tree and alias substitution

`treeBuilder.ts` maintains a stack of `BracketInfo` nodes and a `Map<string, BracketInfo>` keyed by generated names:

- `createAlphaCounter()` produces `@A`, `@B`, `@C`, … for the synthetic root and each nested bracket.
- Every node records its `depth`, parent-child relationships, original-string `startIndex`/`endIndex`, and its own token list.
- In the parent's token stream a bracket is replaced by an alias token such as `@B`; those aliases are pre-indexed at priority `-1`. Child nodes are evaluated first by `evaluateNode()`, and their results are passed down as a context map that is resolved by `variableResolver.ts`.
- Missing closing parentheses are forgiven and clamped to the final character; extra closing brackets, empty brackets, and missing operators are reported as friendly errors with source spans.

`evaluateExpression(equation, true)` records every alias/operator collapse as an `EvaluationStep` with `before`/`after` slices and captures `rawExpressions` — each bracket's token text before in-place mutation — keyed by bracket name. Without `withSteps`, both `rawExpressions` and `steps` are empty. The UI owns the color palette and renders this debug detail only while the Explain Steps drawer is open.

---

## Features

- **Operators:** `+`, `-`, `*`, `/`, `:`, `\`, `^` with conventional precedence, right-associative exponentiation, and unary minus.
- **Functions:** `sin`, `cos`, `tan`, `cot`, `sqrt`, `exp`, `ln`, `log` (base 10), `abs` — callable with or without parentheses. Angles use radians.
- **Constants:** `pi` and `e`, resolved through the alias pipeline before operators run.
- **Decimals and whitespace** are accepted anywhere between tokens.
- **Interactive UI:** mouse keypad plus keyboard input (`Enter`/`=` evaluates, `Esc` clears, `Esc` closes the history overlay first).
- **History overlay:** the last 12 successful evaluations, clickable to reload an expression; dismissable via backdrop, close button, or `Esc`.
- **Error highlighting:** friendly messages paired with a `ErrorSpan`, rendered as a red **wavy underline** on the offending token through a mirrored input backdrop that preserves the caret and scrolling.
- **Explain Steps drawer:** color-coded bracket map (Step 0), bracket breakdown with child aliases, results and depths, followed by numbered plain-English steps showing the highlighted fragment before and after every collapse.
- **Result formatting:** up to 12 significant digits in the display; non-finite results are reported as errors.

---

## Getting started

Requires Node.js with npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

Verify and build:

```bash
npx vitest run      # run the test suite once
npm run build       # tsc -b && vite build
```

Optional checks:

```bash
npm run lint        # eslint .
npm run preview     # serve the production build
```

### Library-style usage

```ts
import { evaluateExpression } from './src/utils'

const result = evaluateExpression('2^3^2 + sqrt(16)')
if (result.Success) {
  console.log(result.Result.value) // 528
  // brackets describe the evaluated tree; steps stays empty without withSteps.
} else {
  console.error(result.Message, result.errorSpan)
}

const traced = evaluateExpression('2 + (3 * 4 - sin(0))', true)
// traced.Result.brackets      -> BracketInfo nodes (@A, @B, @C) with results
// traced.Result.rawExpressions -> { '@A': '2 + @B', '@B': '3 * 4 - sin@C', '@C': '0' }
// traced.Result.steps         -> every alias and operator collapse
```

Tests covering arithmetic, precedence, unary minus, functions, constants, error spans, trace snapshots, and iterator cloning live alongside the engine in `src/utils/engine/` (`*.test.ts`).
