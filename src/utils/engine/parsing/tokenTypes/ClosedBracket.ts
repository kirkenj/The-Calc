import { getIndexOfFirst } from "../../core/arrayUtils"
import { Result } from "../../core/Result"
import type { Token } from "../../core/Token"
import type { TokenType } from "../../core/TokenType"
import type { TokenTypeRestriction } from "../../core/TokenTypeRestrictions"
import type { TokenStringCollectionResult } from "../models/TokenStringCollectionResult"
import { DefaultTokenIsInstance } from "./DefaultTokenTypeCheck"


const closedBracketAllowedSymbols = new Set([')'])
Object.freeze(closedBracketAllowedSymbols)

const closedBracketRestrictions: TokenTypeRestriction = {
  allowedSymbols: closedBracketAllowedSymbols,
  symbolMembershipCheckCallback: (symbol) => closedBracketAllowedSymbols.has(symbol),
  maxLength: 1
}
Object.freeze(closedBracketRestrictions)

export const closedBracketTokenType: TokenType<Token> = {
  name: "closedBracket",
  tokenStringRestriction: closedBracketRestrictions,
  tokenParser: (
    stringCollectionResult: TokenStringCollectionResult
  ): Result<Token> => {
    if (stringCollectionResult.tokenString.length === 0) {
      return Result.Fail("ArgumentException: length of tokenString can not be 0")
    }

    if (closedBracketRestrictions.maxLength
      && stringCollectionResult.tokenString.length > closedBracketRestrictions.maxLength) {
      return Result.Fail(`ArgumentException: length of tokenString can not be more than ${closedBracketRestrictions.maxLength}`)
    }

    const invalidSymbolIndex = getIndexOfFirst(
      stringCollectionResult.tokenString,
      (s: string) => !closedBracketRestrictions.symbolMembershipCheckCallback(s))

    if (invalidSymbolIndex !== null) {
      return Result.Fail(`ArgumentException: invalid symbol '${stringCollectionResult.tokenString[invalidSymbolIndex]}' at index: ${invalidSymbolIndex}`)
    }

    return Result.Success<Token>({
      type: closedBracketTokenType,
      span: {
        start: stringCollectionResult.absoluteStartIndex,
        length: stringCollectionResult.tokenString.length
      },
    })
  },

  isInstance: (arg) => DefaultTokenIsInstance(arg, closedBracketTokenType)
}

Object.freeze(closedBracketTokenType)