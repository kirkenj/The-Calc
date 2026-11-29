import type { Result } from "../../core/Result";
import type { TokenStringCollectionResult } from "./TokenStringCollectionResult";

export type StringCollectionDelegate = (equation: string, index: number, symbolMembershipCheckCallback: (arg: string) => boolean, maxLength?: number | null) => Result<TokenStringCollectionResult>
