import type { FunctionValidatorDelegate } from "./FunctionValidatorDelegate";
import type { HandlerDelegate } from "./HandlerDelegate";

export interface OperatorsForPriorityConfiguration {
  operators: Map<string, HandlerDelegate>,
  syntaxValidator: FunctionValidatorDelegate,
  fallIfSyntaxValidationFailed: boolean,
  /** Right-to-left iterator walk, needed for exponentiation towers. */
  rightAssociative?: boolean
}
