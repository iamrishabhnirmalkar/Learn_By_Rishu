/**
 * @Topic 2.9 AbortController, Request Cancellation and Race Conditions
 * @Summary Covers AbortController/AbortSignal mechanics, building abort-aware
 * async functions without memory leaks, preventing search-as-you-type race
 * conditions, AbortSignal.timeout & AbortSignal.any, and debounced cancellation.
 */

async function runDemos(demos) {
  for (const demo of demos) {
    await demo();
  }
}

// ============================================================================
// Q1 (Conceptual): How do AbortController and AbortSignal work?
// ============================================================================
/*
 * Answer:
 * - `const controller = new AbortController()` creates a controller/signal pair.
 * - Pass `controller.signal` (read-only view) to async APIs (`fetch`, streams,
 *   timers, custom functions).
 * - Calling `controller.abort(reason)` flips `signal.aborted = true`, sets
 *   `signal.reason`, and fires an `"abort"` event on `signal`.
 * - Why it matters: stops wasted network/CPU work, prevents memory leaks on
 *   unmounted UI components, and eliminates stale-response race conditions.
 */

function demoQ1() {
  console.log("--- Q1: AbortController & AbortSignal basics ---");
  const controller = new AbortController();
  const { signal } = controller;

  signal.addEventListener(
    "abort",
    () => console.log("Abort event fired! Reason:", signal.reason),
    { once: true }
  );

  console.log("Before abort -> signal.aborted:", signal.aborted);
  controller.abort("User navigated away");
  console.log("After abort  -> signal.aborted:", signal.aborted);
}

// ============================================================================
// Q2 (Coding): Build an abort-aware mock async API with proper cleanup
// ============================================================================
/*
 * Question: Implement `mockCancellableFetch(url, { delayMs, signal })` that:
 * 1. Rejects immediately if `signal?.aborted` is already `true`.
 * 2. Clears its internal `setTimeout` and removes its `"abort"` listener when
 *    resolved OR aborted (preventing memory leaks!).
 */

function mockCancellableFetch(url, { delayMs = 30, signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      return reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    }

    const onAbort = () => {
      clearTimeout(timerId);
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    };

    const timerId = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve({ url, data: `Result for ${url}` });
    }, delayMs);

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function demoQ2() {
  console.log("\n--- Q2: Abort-aware async function with listener cleanup ---");
  const controller = new AbortController();
  const req = mockCancellableFetch("/api/report", {
    delayMs: 80,
    signal: controller.signal,
  });

  setTimeout(() => controller.abort(new DOMException("Cancelled by user", "AbortError")), 15);

  try {
    await req;
  } catch (err) {
    console.log("Caught cancellation:", err.name, "-", err.message);
  }
}

// ============================================================================
// Q3 (Race Condition Puzzle): Out-of-order responses in search-as-you-type
// ============================================================================
/*
 * Question: User types "re" (takes 60ms) then "react" (takes 15ms).
 * Without cancellation or sequence tracking, "react" resolves first and then
 * stale "re" overwrites the UI! Demonstrate both fixes:
 *   1. AbortController cancelling the previous in-flight request.
 *   2. Monotonic `requestId` guard (useful when an API isn't abortable).
 */

async function demoQ3() {
  console.log("\n--- Q3: Solving search-as-you-type race conditions ---");
  let activeController = null;
  let uiState = "";

  async function searchWithAbort(query, delayMs) {
    activeController?.abort(new DOMException("Superseded", "AbortError"));
    activeController = new AbortController();
    try {
      const res = await mockCancellableFetch(`/search?q=${query}`, {
        delayMs,
        signal: activeController.signal,
      });
      uiState = res.data;
    } catch (err) {
      if (err.name === "AbortError") {
        console.log(`Aborted stale query "${query}"`);
        return;
      }
      throw err;
    }
  }

  const p1 = searchWithAbort("re", 60); // Slower first request
  await new Promise((r) => setTimeout(r, 10));
  const p2 = searchWithAbort("react", 15); // Faster newer request

  await Promise.all([p1, p2]);
  console.log("Final UI state (must be 'react'):", uiState);
}

// ============================================================================
// Q4 (Coding): Combining signals with `AbortSignal.timeout` & `AbortSignal.any`
// ============================================================================
/*
 * Question: How do you abort a request if EITHER the user cancels OR a 25ms
 * timeout expires?
 *
 * Answer: Use `AbortSignal.any([userController.signal, AbortSignal.timeout(25)])`
 * (available in Node 20+ and modern browsers).
 */

async function demoQ4() {
  console.log("\n--- Q4: AbortSignal.timeout & AbortSignal.any ---");
  const userController = new AbortController();
  const combinedSignal = AbortSignal.any([
    userController.signal,
    AbortSignal.timeout(20),
  ]);

  try {
    await mockCancellableFetch("/api/heavy", {
      delayMs: 80,
      signal: combinedSignal,
    });
  } catch (err) {
    console.log("Combined signal triggered:", err.name);
  }
}

// ============================================================================
// Q5 (Coding): Debounced + auto-cancelling latest-only search helper
// ============================================================================
/*
 * Question: Build `createLatestRunner(fn, debounceMs)` that debounces rapid
 * calls AND aborts any previously started in-flight operation.
 */

function createLatestRunner(asyncFn, debounceMs = 20) {
  let timer = null;
  let controller = null;

  return function run(...args) {
    clearTimeout(timer);
    controller?.abort(new DOMException("Debounced/replaced", "AbortError"));

    return new Promise((resolve, reject) => {
      timer = setTimeout(async () => {
        controller = new AbortController();
        try {
          const result = await asyncFn(...args, controller.signal);
          resolve({ status: "ok", result });
        } catch (err) {
          if (err.name === "AbortError") {
            resolve({ status: "aborted" });
          } else {
            reject(err);
          }
        }
      }, debounceMs);
    });
  };
}

async function demoQ5() {
  console.log("\n--- Q5: Debounced + AbortController search helper ---");
  let executedCount = 0;
  const search = createLatestRunner(async (q, signal) => {
    executedCount += 1;
    return mockCancellableFetch(`/q=${q}`, { delayMs: 15, signal });
  }, 20);

  // Rapid burst of keystrokes: only the final one fires
  search("j");
  search("ja");
  const final = await search("javascript");
  console.log("Final result:", final, "| Actual network calls:", executedCount);
}

// ============================================================================
// Q6 (Tricky Edge Cases): Repeated `abort()` calls & already-aborted signals
// ============================================================================
/*
 * Question: What happens if `controller.abort("first")` is called and then
 * `controller.abort("second")` is called?
 *
 * Answer:
 * - Only the FIRST `abort()` takes effect! Subsequent `abort()` calls are no-ops
 *   and `signal.reason` remains `"first"`.
 * - Passing an already-aborted signal (`AbortSignal.abort("pre-aborted")`)
 *   still works cleanly and never fires a new `"abort"` event.
 */

function demoQ6() {
  console.log("\n--- Q6: Idempotent abort() & AbortSignal.abort() ---");
  const c = new AbortController();
  c.abort("first-reason");
  c.abort("second-reason");
  console.log("signal.reason stays first:", c.signal.reason);

  const preAborted = AbortSignal.abort("already-cancelled");
  console.log("Pre-aborted:", preAborted.aborted, "| reason:", preAborted.reason);
}

runDemos([demoQ1, demoQ2, demoQ3, demoQ4, demoQ5, demoQ6]);
