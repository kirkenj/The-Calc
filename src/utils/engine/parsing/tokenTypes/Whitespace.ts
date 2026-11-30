import { getIndexOfFirst } from "../../core/arrayUtils"
import { Result } from "../../core/Result"
import type { Token } from "../../core/Token"
import type { TokenType } from "../../core/TokenType"
import type { TokenTypeRestriction } from "../../core/TokenTypeRestrictions"
import type { TokenStringCollectionResult } from "../models/TokenStringCollectionResult"
import { DefaultTokenIsInstance } from "./DefaultTokenTypeCheck"


const whiteSpaceAllowedSymbols = new Set([' '])
Object.freeze(whiteSpaceAllowedSymbols)

const whiteSpaceRestrictions: TokenTypeRestriction = {
  allowedSymbols: whiteSpaceAllowedSymbols,
  symbolMembershipCheckCallback: (symbol) => whiteSpaceAllowedSymbols.has(symbol),
  maxLength: null
}
Object.freeze(whiteSpaceRestrictions)


export const whiteSpaceTokenType: TokenType<Token> = {
  name: "whiteSpace",
  tokenStringRestriction: whiteSpaceRestrictions,
  tokenParser: (
    stringCollectionResult: TokenStringCollectionResult
  ): Result<Token> => {
    if (stringCollectionResult.tokenString.length === 0) {
      return Result.Fail("ArgumentException: length of tokenString can not be 0")
    }

    if (whiteSpaceRestrictions.maxLength
      && stringCollectionResult.tokenString.length > whiteSpaceRestrictions.maxLength) {
      return Result.Fail(`ArgumentException: length of tokenString can not be more than ${whiteSpaceRestrictions.maxLength}`)
    }

    const invalidSymbolIndex = getIndexOfFirst(
      stringCollectionResult.tokenString,
      (s: string) => !whiteSpaceRestrictions.symbolMembershipCheckCallback(s))

    if (invalidSymbolIndex !== null) {
      return Result.Fail(`ArgumentException: invalid symbol '${stringCollectionResult.tokenString[invalidSymbolIndex]}' at index: ${invalidSymbolIndex}`)
    }


    return Result.Success({
      type: whiteSpaceTokenType,
      span: {
        start: stringCollectionResult.absoluteStartIndex,
        length: stringCollectionResult.tokenString.length
      },
    })
  },

  isInstance: (arg) => DefaultTokenIsInstance(arg, whiteSpaceTokenType)
}

Object.freeze(whiteSpaceTokenType)
