import type { ErrorSpan } from "../../core/Result";

export interface TreeBuildingError {
    error: string | null
    span?: ErrorSpan
}
