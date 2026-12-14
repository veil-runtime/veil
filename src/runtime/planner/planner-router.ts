import {
  PlannerContext,
} from './planner.js';

export interface PlannerRoutingRequest {
  goal: string;
  /** Host supervision signal; routing cannot grant execution authority. */
  signal?: AbortSignal;

  strategy?: string;

  planner?: string;

  context?: PlannerContext;
}

export interface PlannerSelection {
  strategy: string;

  reason?: string;
}

export interface PlannerRouter {
  select(
    request: PlannerRoutingRequest
  ): Promise<PlannerSelection>;
}
