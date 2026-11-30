import { Result } from "../core/Result"
import type { SourceSpan } from "../core/Result"
import { type Token, type ValueToken } from "../core/Token"
import { type TokenType } from "../core/TokenType"
import { type StringCollectionDelegate } from "../parsing/models/StringCollectionDelegate"
import { type EquationTokenParserDelegate } from "../parsing/models/TokenParserDelegate"
import { ALIAS_OPERATOR_PRIORITY, BracketInfo, type BracketInfo as BracketInfoModel } from "./models/BracketInfo"
import { type ParseTreeResult } from "./models/ParseTreeResult"
import { type TreeBuilderTriggerTypes } from "./models/TreeBuilderTriggerTypes"
import { type TreeBuildingError } from "./models/TreeBuildingError"
import { tokenTypes } from "../parsing/tokenTypes/TokenTypes"
import { isMathConstant } from "../constants/MathConstants"
import { defaultDefinedNames, getDefaultOperatorsAccordingToPriorities } from "../constants/operatorsAccordingToPriorities"
import { findNotIgnoredOperandToLeft, isNotIgnoredToken } from "../evaluation/iteratorUtils"
import { friendlyErrors, spanAt, tokenLabel } from "../errors/FriendlyErrors"
import type { DoubleLinkedListClass } from "../collections/DoubleLinkedListClass"

const operatorsPriorityMap = new Map<string, number>();
const operatorsConfig = getDefaultOperatorsAccordingToPriorities();
operatorsConfig.forEach((config, priority) => {
  for (const op of config.operators.keys()) {
    operatorsPriorityMap.set(op, priority);
  }
});

const aliasNamePattern = /^@[A-Z]+$/

const isKnownWord = (value: string): boolean =>
  defaultDefinedNames.includes(value) || isMathConstant(value) || aliasNamePattern.test(value)

const previousNotIgnoredToken = (list: DoubleLinkedListClass<Token>): Token | null => {
  const tail = list.GetTailIterator()
  if (!tail) {
    return null
  }

  if (isNotIgnoredToken(tail.GetValue())) {
    return tail.GetValue()
  }

  const found = findNotIgnoredOperandToLeft(tail)
  return found ? found.iterator.GetValue() : null
}

const hasNotIgnoredToken = (list: DoubleLinkedListClass<Token>): boolean => {
  const iterator = list.GetIteratorAtIndex(0)
  if (!iterator) {
    return false
  }

  do {
    if (!iterator.IsDeleted() && isNotIgnoredToken(iterator.GetValue())) {
      return true
    }
  } while (iterator.MoveNext())

  return false
}

/** Numbers and bracket aliases are complete operands; another operand needs an operator. */
const isOperandToken = (token: Token): boolean => {
  if (tokenTypes.NumberTokenType.isInstance(token).success) {
    return true
  }

  const wordCheck = tokenTypes.WordTokenType.isInstance(token)
  return wordCheck.success && aliasNamePattern.test(wordCheck.result.value)
}

const addOperatorIterator = (bracket: BracketInfoModel, priority: number): void => {
  const iterator = bracket.content.GetTailIterator()
  if (!iterator) {
    return
  }

  const iterators = bracket.operators.get(priority) ?? []
  iterators.push(iterator)
  bracket.operators.set(priority, iterators)
}

export function parseTree(
  equation: string,
  nameGenerator: () => string,
  builderTriggers: TreeBuilderTriggerTypes,
  tokenTypesToParse: TokenType[],
  parseEquationCallback: EquationTokenParserDelegate,
  stringCollectionDelegate: StringCollectionDelegate
): Result<ParseTreeResult> {
  if (equation.length === 0) {
    return Result.Fail(friendlyErrors.emptyEquation(), spanAt(0, 0))
  }

  const triggerTypes = Object.values(builderTriggers)
  const uniqueTypes = new Set(triggerTypes);
  if (triggerTypes.length !== uniqueTypes.size) {
    return Result.Fail("Configuration error: Trigger types must be distinct (not the same object)");
  }

  const notFoundTokenType = triggerTypes.find(trigger => !tokenTypesToParse.includes(trigger))
  if (notFoundTokenType) {
    return Result.Fail("Configuration error: Trigger types must be in tokenTypesToParse");
  }

  const entryPointName = nameGenerator()
  const stack: BracketInfoModel[] = []
  const initialBracket = BracketInfo.createBracketInfo(entryPointName, 0, equation.length - 1, 0)
  stack.push(initialBracket)

  const eqMap = new Map<string, BracketInfoModel>()
  eqMap.set(entryPointName, initialBracket)

  const treeBuildingError: TreeBuildingError = { error: null }
  const onTokenParsed = createOnTokenParsedDelegate(
    stack, eqMap, nameGenerator, builderTriggers, treeBuildingError, equation
  )

  const parseTokensResult = parseEquationCallback(equation, onTokenParsed, tokenTypesToParse, stringCollectionDelegate)
  if (!parseTokensResult.Success) {
    return parseTokensResult
  }

  if (treeBuildingError.error){
    return Result.Fail(treeBuildingError.error, treeBuildingError.span)
  }

  // A missing ")" is forgiven: every open bracket is treated as ending at the
  // final character so nested expressions and Step 0 underlines stay valid.
  if (stack.length > 1) {
    for (let index = stack.length - 1; index > 0; index--) {
      stack[index].endIndex = equation.length - 1
    }
    stack.splice(1)
  }

  return Result.Success({ eqMap, entryPointName })
}

function createOnTokenParsedDelegate(
  stack: BracketInfoModel[],
  eqMap: Map<string, BracketInfoModel>,
  nameGenerationCallback: () => string,
  builderTriggers: TreeBuilderTriggerTypes,
  errorContainer: TreeBuildingError,
  source: string
): (arg: Token) => void {

  const fail = (message: string, span?: SourceSpan): void => {
    errorContainer.error = message
    errorContainer.span = span
  }

  return (token: Token) => {
    if (errorContainer.error) return

    const topBracket = stack[stack.length - 1]
    if (!topBracket) {
      fail(friendlyErrors.unusableOperation())
      return
    }

    const wordCheck = tokenTypes.WordTokenType.isInstance(token)
    if (wordCheck.success && !isKnownWord(wordCheck.result.value)) {
      fail(friendlyErrors.unknownWord(wordCheck.result.value), wordCheck.result.span)
      return
    }

    const isOpenBracket = builderTriggers.OpenBracket.isInstance(token).success
    const isClosedBracket = builderTriggers.ClosedBracket.isInstance(token).success

    if (isOpenBracket) {
      const previousToken = previousNotIgnoredToken(topBracket.content)
      if (previousToken && isOperandToken(previousToken)) {
        fail(
          friendlyErrors.missingOperator(tokenLabel(previousToken, source), tokenLabel(token, source)),
          token.span
        )
        return
      }

      const newStackName = nameGenerationCallback()
      const newBracket = BracketInfo.createBracketInfo(
        newStackName,
        token.span.start,
        token.span.start,
        stack.length
      )

      eqMap.set(newStackName, newBracket)

      const aliasToken: ValueToken<string> = {
        type: builderTriggers.TypeUsedForAliases,
        // Keep the span on the opening "(" so errors highlight the original bracket.
        span: { start: token.span.start, length: token.span.length },
        value: newStackName
      }

      topBracket.content.push(aliasToken)
      topBracket.children.push(newStackName)

      // Aliases are resolved before any mathematical operator runs.
      addOperatorIterator(topBracket, ALIAS_OPERATOR_PRIORITY)

      stack.push(newBracket)
      return
    }

    if (isClosedBracket) {
      if (stack.length <= 1) {
        fail(friendlyErrors.extraClosingBracket(), token.span)
        return
      }

      const closedBracket = stack.pop()
      if (closedBracket) {
        if (!hasNotIgnoredToken(topBracket.content)) {
          fail(
            friendlyErrors.emptyBrackets(),
            spanAt(
              closedBracket.startIndex,
              token.span.start + token.span.length - closedBracket.startIndex
            )
          )
          return
        }
        closedBracket.endIndex = token.span.start
      }
      return
    }

    let tokenToPush = token

    const specSymbolCheck = tokenTypes.SpecSymbolTokenType.isInstance(token)
    if (specSymbolCheck.success && specSymbolCheck.result.value === "-") {
      // Look past whitespace: "2 * -3" and "sin -5" are unary, not subtraction.
      const tailIterator = topBracket.content.GetTailIterator()
      let previousToken: Token | null = null
      if (tailIterator) {
        if (isNotIgnoredToken(tailIterator.GetValue())) {
          previousToken = tailIterator.GetValue()
        } else {
          const previous = findNotIgnoredOperandToLeft(tailIterator)
          if (previous) {
            previousToken = previous.iterator.GetValue()
          }
        }
      }

      let previousTokenValue: string | null = null
      if (previousToken) {
        for (const opType of [tokenTypes.WordTokenType, tokenTypes.SpecSymbolTokenType]) {
          const check = opType.isInstance(previousToken)
          if (check.success) {
            previousTokenValue = check.result.value
            break
          }
        }
      }

      const isUnary = !tailIterator ||
                      (previousToken !== null && builderTriggers.OpenBracket.isInstance(previousToken).success) ||
                      (previousTokenValue !== null && operatorsPriorityMap.has(previousTokenValue))

      if (isUnary) {
        const unaryToken: ValueToken<string> = {
          type: tokenTypes.WordTokenType,
          span: { start: token.span.start, length: token.span.length },
          value: "unary-"
        }
        tokenToPush = unaryToken
      }
    }

    const previousToken = previousNotIgnoredToken(topBracket.content)
    if (previousToken && isOperandToken(previousToken)) {
      const numberCheck = tokenTypes.NumberTokenType.isInstance(tokenToPush)
      const currentWordCheck = tokenTypes.WordTokenType.isInstance(tokenToPush)
      const needsOperator = numberCheck.success ||
        (currentWordCheck.success && (isMathConstant(currentWordCheck.result.value) ||
          defaultDefinedNames.includes(currentWordCheck.result.value)))

      if (needsOperator) {
        fail(
          friendlyErrors.missingOperator(
            tokenLabel(previousToken, source), tokenLabel(tokenToPush, source)
          ),
          tokenToPush.span
        )
        return
      }
    }

    topBracket.content.push(tokenToPush)

    let tokenToPushValue: string | null = null
    for (const opType of [tokenTypes.WordTokenType, tokenTypes.SpecSymbolTokenType]) {
      const check = opType.isInstance(tokenToPush)
      if (check.success) {
        tokenToPushValue = check.result.value
        break
      }
    }

    const priority = tokenToPushValue !== null ? operatorsPriorityMap.get(tokenToPushValue) : undefined
    if (priority !== undefined) {
      addOperatorIterator(topBracket, priority)
    } else if (tokenToPushValue !== null && isMathConstant(tokenToPushValue)) {
      // Constants use the alias pipeline so they resolve before operators.
      addOperatorIterator(topBracket, ALIAS_OPERATOR_PRIORITY)
    }
  }
}
