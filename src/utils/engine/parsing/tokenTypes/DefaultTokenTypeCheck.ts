import type { IsInstanceResult } from "../../core/IsInstanceResult";
import type { Token } from "../../core/Token";
import type { TokenType } from "../../core/TokenType";

export function DefaultTokenIsInstance<TToken extends Token>(
    token: TToken,
    tokenType: TokenType<TToken>,
): IsInstanceResult<TToken> {
    const typeRestriction = tokenType.tokenStringRestriction
    if (token.type !== tokenType
        || (typeRestriction.maxLength !== null && token.span.length > typeRestriction.maxLength)
    ) {
        return { success: false };
    }

    return { success: true, result: token as TToken }
}
