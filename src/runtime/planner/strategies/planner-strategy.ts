import {
  ExecutionPlan,
  PlannerContext,
} from '../planner.js';

export interface PlannerStrategyRequest {
  goal: string;
  /** Host supervision signal for cooperative planning cancellation. */
  signal?: AbortSignal;

  planner?: string;

  context?: PlannerContext;
}

export interface PlannerStrategy {
  readonly id: string;
  readonly type: string;

  execute(
    request: PlannerStrategyRequest
  ): Promise<ExecutionPlan>;
}
