import type { SourceSpan } from "../../core/Result";

export interface TreeBuildingError {
    error: string | null
    span?: SourceSpan
}