/**
 * ============================================================================
 * 2.9 AbortController, Request Cancellation & Race Conditions
 *     — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand cooperative cancellation in JavaScript — how `AbortController`
 * separates cancellation authority from observation, prevents memory leaks, and
 * eliminates stale-response race conditions in interactive UIs and servers.
 *
 * We will break this topic into 6 core concepts:
 *   1. Why Cancellation Matters (Bandwidth, Stale UI State, Component Unmounts)
 *   2. `AbortController` & `AbortSignal` Architecture (Authority vs Read-Only View)
 *   3. Building Abort-Aware Async APIs Without Memory Leaks (Listener Cleanup)
 *   4. Async Race Conditions (Search-as-You-Type Out-of-Order Responses)
 *   5. Composing Signals: `AbortSignal.timeout()`, `AbortSignal.any()` & `.abort()`
 *   6. Debouncing + Auto-Cancelling Latest-Only Helper & `requestId` Fallback
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.09-abortcontroller-request-cancellation-and-race-conditions.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

// ============================================================================
// CONCEPT 1: Why Cancellation Matters in Async Systems
// ============================================================================
// JavaScript Promises themselves do NOT have a `.cancel()` method!
// Why? Because multiple consumers might hold references to the same Promise;
// letting one consumer cancel it could break another.
//
// Instead, the Web & Node.js standard uses `AbortController` + `AbortSignal`:
//   - Stops wasted network/CPU/DB work when a user navigates away or types again.
//   - Prevents updating state on an unmounted React/UI component.
//   - Eliminates race conditions where a slow earlier request overwrites a
//     faster newer request!

async function section1() {
  console.log("=== CONCEPT 1: Cooperative Cancellation Model ===");
  const controller = new AbortController();
  console.log("Initial signal.aborted:", controller.signal.aborted);
  controller.abort("Route changed");
  console.log("After abort():", controller.signal.aborted, "| reason:", controller.signal.reason);
}

// ============================================================================
// CONCEPT 2: `AbortController` & `AbortSignal` Internal Mechanics
// ============================================================================
// Why two objects instead of one? Separation of Capabilities!
//
//   +-------------------------+            +---------------------------------+
//   | AbortController         |  exposes   | AbortSignal (Read-Only View)    |
//   | - controller.abort(why) | ---------> | - signal.aborted (boolean)      |
//   |   (ONLY caller can call)|            | - signal.reason (any value)     |
//   +-------------------------+            | - signal.throwIfAborted()       |
//                                          | - "abort" EventTarget event     |
//                                          +---------------------------------+
//
// Important Idempotency Rule:
//   Calling `controller.abort("first")` locks `signal.aborted = true` and
//   `signal.reason = "first"`. A second `controller.abort("second")` is a NO-OP!
//   If `abort()` is called with NO arguments, `signal.reason` defaults to a
//   `DOMException("This operation was aborted", "AbortError")`.

async function section2() {
  console.log("\n=== CONCEPT 2: Signal Events & Idempotent abort() ===");
  const controller = new AbortController();
  const { signal } = controller;

  let eventCount = 0;
  signal.addEventListener(
    "abort",
    () => {
      eventCount += 1;
      console.log("  'abort' event fired! reason:", signal.reason);
    },
    { once: true }
  );

  controller.abort("first-reason");
  controller.abort("second-reason-ignored");
  console.log("  signal.reason stayed:", signal.reason, "| events fired:", eventCount);
}

// ============================================================================
// CONCEPT 3: Building Abort-Aware Async APIs Without Memory Leaks
// ============================================================================
// How do you write your own cancellable async function?
//   Checklist:
//     1. Fast-fail at the top: `if (signal?.aborted) return reject(signal.reason);`
//        (Because an already-aborted signal will NEVER fire a new `"abort"` event!)
//     2. Attach `"abort"` listener (`{ once: true }`) that clears timers/resources
//        and rejects immediately.
//     3. CRITICAL MEMORY LEAK FIX: On normal completion, call
//        `signal?.removeEventListener("abort", onAbort)`! Otherwise, a long-lived
//        `AbortSignal` keeps every completed Promise closure alive in RAM!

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

async function section3() {
  console.log("\n=== CONCEPT 3: Abort-Aware Async Function & Cleanup ===");
  const controller = new AbortController();

  const req = mockCancellableFetch("/api/report", {
    delayMs: 80,
    signal: controller.signal,
  });

  setTimeout(
    () => controller.abort(new DOMException("Cancelled by user", "AbortError")),
    15
  );

  try {
    await req;
  } catch (err) {
    console.log("  Caught cancellation:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 4: Asynchronous Race Conditions (Search-as-You-Type)
// ============================================================================
// Timeline of a Classic UI Race Condition Bug:
//
//   t=0ms   User types "re"    -> Request #1 starts (takes 60ms)
//   t=10ms  User types "react" -> Request #2 starts (takes 15ms)
//   t=25ms  Request #2 finishes -> UI shows results for "react" (GOOD!)
//   t=60ms  Request #1 finishes -> UI OVERWRITES "react" with stale "re" (BUG!)
//
// Fix 1 (Preferred when API supports signals):
//   Keep `activeController`; before starting Request #2, call
//   `activeController?.abort(...)` to cancel Request #1 completely!
//
// Fix 2 (Fallback for non-abortable APIs):
//   Track a monotonic `latestRequestId += 1`. When a response returns, only
//   apply it to state `if (myId === latestRequestId)`.

async function section4() {
  console.log("\n=== CONCEPT 4: Solving Search-as-You-Type Race Conditions ===");
  let activeController = null;
  let uiState = "";

  async function searchWithAbort(query, delayMs) {
    activeController?.abort(new DOMException("Superseded by newer query", "AbortError"));
    activeController = new AbortController();
    try {
      const res = await mockCancellableFetch(`/search?q=${query}`, {
        delayMs,
        signal: activeController.signal,
      });
      uiState = res.data;
    } catch (err) {
      if (err.name === "AbortError") {
        console.log(`  Aborted stale query "${query}"`);
        return;
      }
      throw err;
    }
  }

  const p1 = searchWithAbort("re", 60); // Slow first request
  await new Promise((r) => setTimeout(r, 10));
  const p2 = searchWithAbort("react", 15); // Fast newer request

  await Promise.all([p1, p2]);
  console.log("  Final UI state (must be 'react'):", uiState);
}

// ============================================================================
// CONCEPT 5: Modern Signal Combinators (`timeout`, `any`, `abort`)
// ============================================================================
// Modern runtimes (Node 20+ and all modern browsers) include static helpers:
//   - `AbortSignal.timeout(ms)`: Auto-aborts after `ms` with a `TimeoutError`.
//   - `AbortSignal.any([sig1, sig2, ...])`: Returns a composite signal that
//     aborts as soon as ANY input signal aborts (great for combining user cancel
//     + request timeout + component unmount!).
//   - `AbortSignal.abort(reason)`: Creates an already-aborted signal.

async function section5() {
  console.log("\n=== CONCEPT 5: AbortSignal.timeout & AbortSignal.any ===");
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
    console.log("  Combined signal triggered:", err.name);
  }

  const preAborted = AbortSignal.abort("already-cancelled");
  console.log("  Pre-aborted signal:", preAborted.aborted, "| reason:", preAborted.reason);
}

// ============================================================================
// CONCEPT 6: Debounced + Auto-Cancelling Latest-Only Runner
// ============================================================================
// Combining debouncing (Concept: wait for typing pause) + `AbortController`
// (Concept: cancel even if already in flight) gives rock-solid search UX:
//   - Rapid bursts inside `debounceMs` never hit the network at all.
//   - If a new keystroke arrives AFTER the previous request fired, it aborts
//     the in-flight request cleanly.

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

async function section6() {
  console.log("\n=== CONCEPT 6: Debounced + Auto-Cancelling Helper ===");
  let networkCalls = 0;

  const search = createLatestRunner(async (q, signal) => {
    networkCalls += 1;
    return mockCancellableFetch(`/q=${q}`, { delayMs: 15, signal });
  }, 20);

  search("j");
  search("ja");
  const final = await search("javascript");
  console.log("  Final result:", final, "| Actual network calls:", networkCalls);
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Summary Table:
//   +---------------------------+-------------------------------------------+
//   | Scenario                  | Tool / Pattern                            |
//   +---------------------------+-------------------------------------------+
//   | Cancel on unmount/leave   | `controller.abort()` + `fetch({ signal })`|
//   | Timeout + manual cancel   | `AbortSignal.any([userSig, timeout(ms)])` |
//   | Fast-fail in async loop   | `signal?.throwIfAborted()`                |
//   | Non-abortable legacy API  | Monotonic `latestId` response check       |
//   | Search input burst        | `createLatestRunner` (debounce + abort)   |
//   +---------------------------+-------------------------------------------+

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");

  // Example using signal.throwIfAborted() inside a multi-step async workflow
  const ac = new AbortController();
  async function multiStepJob(signal) {
    await mockCancellableFetch("/step-1", { delayMs: 10, signal });
    ac.abort(new DOMException("Stopped between steps", "AbortError"));
    signal.throwIfAborted(); // Throws synchronously if aborted between steps!
    return "Never reached";
  }

  try {
    await multiStepJob(ac.signal);
  } catch (err) {
    console.log("  throwIfAborted() halted step 2:", err.name, "-", err.message);
  }
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Fetch API & Timeout Wrappers        (See 2.08)
//   2. Async Iterators & Cleanup           (See 2.10)
//   3. Timers, Debounce & timers/promises  (See 2.11)
//   4. Promise Combinators                 (See 2.05)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is `AbortController` split into a controller and a `signal`?
//     -> So the caller retains `.abort()` authority while the callee only
//        observes `.aborted`, `.reason`, and `"abort"` events.
//
// Q2: What happens if you call `controller.abort("A")` then `controller.abort("B")`?
//     -> Only `"A"` takes effect; subsequent `.abort()` calls are ignored.
//
// Q3: Why must `mockCancellableFetch` check `if (signal?.aborted)` upfront?
//     -> An already-aborted signal will not emit another `"abort"` event.
//
// Q4: Why call `signal?.removeEventListener("abort", onAbort)` when work finishes?
//     -> To avoid leaking closures attached to a shared long-lived `AbortSignal`.
//
// Q5: How do you race a user-cancellable signal against a 25ms timeout cleanly?
//     -> `AbortSignal.any([userSignal, AbortSignal.timeout(25)])`.
//
// Q6 (Coding): Implement a monotonic `requestId` guard for a non-abortable API
//     and verify stale slow responses are discarded.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");
  let latestId = 0;
  let display = "";

  async function nonAbortableSearch(q, delayMs) {
    const myId = ++latestId;
    const res = await new Promise((r) => setTimeout(() => r(q), delayMs));
    if (myId !== latestId) {
      return `discarded(${res})`;
    }
    display = res;
    return `applied(${res})`;
  }

  const p1 = nonAbortableSearch("old", 40);
  const p2 = nonAbortableSearch("new", 10);
  const outcomes = await Promise.all([p1, p2]);
  console.log("Q6 Monotonic requestId outcomes:", outcomes, "| display:", display);
}

runSections([
  section1,
  section2,
  section3,
  section4,
  section5,
  section6,
  section7,
  section9,
]);
