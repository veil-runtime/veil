'use strict';

/**
 * The only dependency-facing seam for hosted execution.  This adapter accepts
 * an OperatorRuntime-like object and forwards work to its public methods; it
 * has no access to registries, stores, validators, providers, or capabilities.
 */
function createRuntimeAdapter(runtime) {
  if (!runtime || typeof runtime !== 'object' ||
      typeof runtime.executePlan !== 'function' ||
      typeof runtime.getJob !== 'function' ||
      typeof runtime.listJobs !== 'function') {
    throw new Error('An OperatorRuntime public boundary is required');
  }

  return Object.freeze({
    submit(plan, options) {
      return runtime.executePlan(plan, options);
    },
    run(goal, options) {
      if (typeof runtime.run !== 'function') throw new Error('Runtime planning boundary is unavailable');
      return runtime.run(goal, options);
    },
    getJob(id) {
      return runtime.getJob(id);
    },
    listJobs(filter) {
      return runtime.listJobs(filter);
    },
    listCapabilities() {
      if (typeof runtime.listCapabilities !== 'function') throw new Error('Runtime capability boundary is unavailable');
      return runtime.listCapabilities();
    },
    listPlanners() {
      if (typeof runtime.listPlanners !== 'function') throw new Error('Runtime planner boundary is unavailable');
      return runtime.listPlanners();
    },
  });
}

module.exports = { createRuntimeAdapter };
