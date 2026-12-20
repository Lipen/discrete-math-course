import { type CheckerRequest, runCheck } from "./checker";

// The worker global scope has postMessage(data), unlike Window.postMessage(message, targetOrigin).
const workerScope = self as unknown as { postMessage(message: unknown): void };

function post(message: unknown): void {
  workerScope.postMessage(message);
}

self.addEventListener("message", (event) => {
  const request = (event as MessageEvent<CheckerRequest>).data;
  const result = runCheck(request, (progress) => post(progress));
  post(result);
});
