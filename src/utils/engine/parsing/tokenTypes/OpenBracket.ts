import { getIndexOfFirst } from "../../core/arrayUtils"
import { Result } from "../../core/Result"
import type { Token } from "../../core/Token"
import type { TokenType } from "../../core/TokenType"
import type { TokenTypeRestriction } from "../../core/TokenTypeRestrictions"
import type { TokenStringCollectionResult } from "../models/TokenStringCollectionResult"
import { DefaultTokenIsInstance } from "./DefaultTokenTypeCheck"


const openBracketAllowedSymbols = new Set(['('])
Object.freeze(openBracketAllowedSymbols)


const openBracketRestrictions: TokenTypeRestriction = {
  allowedSymbols: openBracketAllowedSymbols,
  symbolMembershipCheckCallback: (symbol) => openBracketAllowedSymbols.has(symbol),
  maxLength: 1
}
Object.freeze(openBracketRestrictions)

export const openBracketTokenType: TokenType<Token> = {
  name: "openBracket",
  tokenStringRestriction: openBracketRestrictions,
  tokenParser: (
    stringCollectionResult: TokenStringCollectionResult
  ): Result<Token> => {
    if (stringCollectionResult.tokenString.length === 0) {
      return Result.Fail("ArgumentException: length of tokenString can not be 0")
    }

    if (openBracketRestrictions.maxLength
      && stringCollectionResult.tokenString.length > openBracketRestrictions.maxLength) {
      return Result.Fail(`ArgumentException: length of tokenString can not be more than ${openBracketRestrictions.maxLength}`)
    }

    const invalidSymbolIndex = getIndexOfFirst(
      stringCollectionResult.tokenString,
      (s: string) => !openBracketRestrictions.symbolMembershipCheckCallback(s))

    if (invalidSymbolIndex !== null) {
      return Result.Fail(`ArgumentException: invalid symbol '${stringCollectionResult.tokenString[invalidSymbolIndex]}' at index: ${invalidSymbolIndex}`)
    }

    return Result.Success({
      type: openBracketTokenType,
      span: {
        start: stringCollectionResult.absoluteStartIndex,
        length: stringCollectionResult.tokenString.length
      },
    })
  },

  isInstance: (arg) => DefaultTokenIsInstance(arg, openBracketTokenType)
}

Object.freeze(openBracketTokenType)