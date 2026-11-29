import { type NodeCalculationResult } from "./models/NodeCalculationResult";
import { Result } from "../core/Result";
import type { ValueToken } from "../core/Token";
import type { BracketInfo } from "../tree/models/BracketInfo";
import type { CalculationContext } from "./variableResolver";


export const evaluateNode = (
    tree: Map<string, BracketInfo>,
    nodeName: string,
    calculateBracketCallback: (
      bracket: BracketInfo,
      context: CalculationContext
    ) => Result<ValueToken<number>>,
    onNodeEvaluated?: (result: NodeCalculationResult) => void
): Result<NodeCalculationResult> => {
    const node = tree.get(nodeName)
    if (!node) {
        return Result.Fail(`Node '${nodeName}' not found`)
    }

    const context: CalculationContext = new Map<string, ValueToken<number>>()
    const childIterator = node.children.GetIteratorAtIndex(0)
    if (childIterator) {
        do {
            const childName = childIterator.GetValue()
            const nodeCalculationResult = evaluateNode(
                tree, childName, calculateBracketCallback, onNodeEvaluated
            )
            if (!nodeCalculationResult.Success) {
                return nodeCalculationResult
            }

            context.set(childName, nodeCalculationResult.Result.result)
        } while (childIterator.MoveNext())
    }

    const calculationResult = calculateBracketCallback(node, context)
    if (!calculationResult.Success) {
        return calculationResult
    }

    const valueToReturn: NodeCalculationResult = {
        name: nodeName,
        content: node.content,
        map: context,
        result: calculationResult.Result
    }

    onNodeEvaluated?.(valueToReturn)

    return Result.Success(valueToReturn)
}
