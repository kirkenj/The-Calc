import type { DoubleLinkedListClass } from "../../collections/DoubleLinkedListClass";
import { type Token, type ValueToken } from "../../core/Token";

export interface NodeCalculationResult {
    name: string,
    content: DoubleLinkedListClass<Token>,
    map: Map<string, ValueToken<number>>,
    result: ValueToken<number>
}
