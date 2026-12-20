import { runSolverJob } from "./solver-job";
import type { SolverRequest } from "./solver-protocol";

// The worker global scope has postMessage(data), unlike Window.postMessage(message, targetOrigin).
const workerScope = self as unknown as { postMessage(message: unknown): void };

self.addEventListener("message", (event) => {
  const request = (event as MessageEvent<SolverRequest>).data;
  const result = runSolverJob(request, (progress) => workerScope.postMessage(progress));
  workerScope.postMessage(result);
});
