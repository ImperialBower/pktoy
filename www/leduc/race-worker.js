// Runs the methods to a budget away from the page, so the page never freezes.
//
// The page sends { runs: [{ method, seed, explore }], budgets }. Each run sends
// back { run, points } when it ends. To stop, the page throws this worker away.

import init, { LeducWalker } from './pkg/pktoy_leduc.js';

onmessage = async ({ data: { runs, budgets } }) => {
  try {
    await init();
    for (const run of runs) {
      const walker = new LeducWalker(run.method, run.seed, run.explore);
      const points = budgets.map(states => JSON.parse(walker.run_to(states)));
      walker.free();
      const refused = points.find(point => point.error);
      if (refused) throw new Error(refused.error);
      postMessage({ type: 'run', run, points });
    }
    postMessage({ type: 'done' });
  } catch (error) {
    postMessage({ type: 'error', message: String(error) });
  }
};
