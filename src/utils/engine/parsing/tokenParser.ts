import {  DoubleLinkedListClass } from "../collections/DoubleLinkedListClass"
import { Result } from "../core/Result"
import { type Token } from "../core/Token"
import { type EquationTokenParserDelegate } from "./models/TokenParserDelegate"
import { friendlyErrors, spanAt } from "../errors/FriendlyErrors"



export const parseTokens: EquationTokenParserDelegate = (
  equation, onTokenParsedCallback = null, tokenTypes, tokenStringCollectionDelegate
): Result<DoubleLinkedListClass<Token>> => {
  if (equation.length === 0) {
    return Result.Fail(friendlyErrors.emptyEquation(), spanAt(0, 0))
  }

  if (tokenTypes.length === 0) {
    return Result.Fail(friendlyErrors.unusableOperation(), spanAt(0, 0))
  }

  let i = 0;
  const tokens = new DoubleLinkedListClass<Token>()
  while (i < equation.length) {
    const tokenTypeForSymbol = tokenTypes.find(tt => tt.tokenStringRestriction.symbolMembershipCheckCallback(equation[i]))
    if (!tokenTypeForSymbol) {
      return Result.Fail(friendlyErrors.unexpectedCharacter(equation[i]), spanAt(i, 1))
    }

    const tokenStringCollectionResult = tokenStringCollectionDelegate(
      equation,
      i,
      tokenTypeForSymbol.tokenStringRestriction.symbolMembershipCheckCallback,
      tokenTypeForSymbol.tokenStringRestriction.maxLength)

    if (!tokenStringCollectionResult.Success) {
      return Result.Fail(friendlyErrors.unexpectedCharacter(equation[i]), spanAt(i, 1))
    }

    const tokenParseResult = tokenTypeForSymbol.tokenParser(tokenStringCollectionResult.Result)
    if (!tokenParseResult.Success) {
      return Result.Fail(friendlyErrors.unexpectedCharacter(equation[i]), spanAt(i, 1))
    }

    const parsedToken = tokenParseResult.Result

    onTokenParsedCallback?.(parsedToken)

    tokens.push(parsedToken)

    i = parsedToken.span.start + parsedToken.span.length
  }

  return Result.Success(tokens)
}