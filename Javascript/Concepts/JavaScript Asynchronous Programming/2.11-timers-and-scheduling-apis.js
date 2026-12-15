/**
 * ============================================================================
 * 2.11 Timers and Scheduling APIs — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand JavaScript's timing and scheduling primitives across Browser
 * and Node.js — how timers actually behave under clamping, drift, and async
 * overlap, plus how to implement debounce, throttle, and `timers/promises`.
 *
 * We will break this topic into 7 core concepts:
 *   1. Scheduling Spectrum Across Browser & Node.js (Sync -> Micro -> Macro)
 *   2. `setTimeout` Internals: Minimum Delay, Clamping (1ms/4ms), Throttling & Drift
 *   3. `setInterval` Overlap Danger vs Recursive `setTimeout` Polling
 *   4. Drift-Compensating Timers (Self-Correcting Wall-Clock Scheduling)
 *   5. `queueMicrotask` vs `process.nextTick` vs `setImmediate` (Starvation Risks)
 *   6. `debounce` vs `throttle` (Controlling High-Frequency Events)
 *   7. Node.js Timer Power Tools: `timer.unref()`, `clearTimeout` & `timers/promises`
 *
 * Followed by:
 *   8. Putting Everything Together
 *   9. Connected Concepts — What to Study Next
 *  10. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.11-timers-and-scheduling-apis.js
 */

const { setTimeout: delayPromise } = require("node:timers/promises");

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

// ============================================================================
// CONCEPT 1: Scheduling Spectrum Across Browser & Node.js
// ============================================================================
//   +-------------------------+--------------+-----------------------------------+
//   | API                     | Environment  | When It Runs                      |
//   +-------------------------+--------------+-----------------------------------+
//   | `process.nextTick(fn)`  | Node.js      | Immediately after current op,     |
//   |                         |              | BEFORE Promise microtasks!        |
//   | `queueMicrotask(fn)` /  | Browser/Node | Microtask queue; drains completely|
//   | `Promise.then(fn)`      |              | before next macrotask / paint     |
//   | `requestAnimationFrame` | Browser      | Right before next repaint (~60Hz) |
//   | `setImmediate(fn)`      | Node.js      | Check phase right after I/O poll  |
//   | `setTimeout(fn, ms)`    | Browser/Node | Macrotask after >= `ms` delay     |
//   | `setInterval(fn, ms)`   | Browser/Node | Repeats macrotask every `ms`      |
//   +-------------------------+--------------+-----------------------------------+

async function section1() {
  console.log("=== CONCEPT 1: Scheduling Priority Inside an Async Callback ===");
  const order = [];

  await new Promise((resolve) => {
    setTimeout(() => {
      setTimeout(() => order.push("setTimeout(0)"), 0);
      setImmediate(() => order.push("setImmediate"));
      queueMicrotask(() => order.push("queueMicrotask"));
      process.nextTick(() => order.push("process.nextTick"));
      order.push("sync");
      setTimeout(resolve, 25);
    }, 5);
  });

  console.log("  Execution order:", order.join(" -> "));
}

// ============================================================================
// CONCEPT 2: Why `setTimeout(fn, 0)` Is NEVER Truly 0ms
// ============================================================================
// Two independent reasons why `setTimeout(fn, 0)` does not fire at 0.00ms:
//   1. Spec & Runtime Clamping:
//      - Node.js clamps delays `< 1` ms (or `> 2147483647` ms) to `1` ms!
//      - Browsers clamp nested `setTimeout` chains (> 5 levels deep) to `>= 4` ms
//        per the HTML Living Standard, and throttle background tabs to `>= 1000` ms!
//   2. Event Loop Contention:
//      `delay` is a MINIMUM wait time, never an exact alarm! Synchronous CPU
//      work, drained microtasks, and earlier macrotasks all push it later.

async function section2() {
  console.log("\n=== CONCEPT 2: Minimum Delay & Nested Timer Clamping ===");
  const start = performance.now();

  await new Promise((resolve) => {
    let depth = 0;
    function step() {
      depth += 1;
      if (depth === 6) {
        console.log(
          `  6 nested setTimeout(0) calls took ~${Math.round(
            performance.now() - start
          )}ms (clamped >= 1ms each in Node)`
        );
        resolve();
        return;
      }
      setTimeout(step, 0);
    }
    setTimeout(step, 0);
  });
}

// ============================================================================
// CONCEPT 3: `setInterval` Overlap Danger vs Recursive `setTimeout`
// ============================================================================
// Why `setInterval(asyncPoll, 20)` is dangerous for async polling:
//   - `setInterval` blindly schedules on a fixed 20ms heartbeat regardless of
//     whether the previous `asyncPoll()` has finished!
//   - If a slow network request takes 45ms, multiple `asyncPoll()` calls overlap
//     and pile up in flight (out-of-order updates + server overload!).
//
// Fix: Recursive `setTimeout`!
//   Await completion of poll #1 FIRST, and ONLY THEN schedule `setTimeout(poll, 20)`.
//   This guarantees a minimum gap of `delay` ms between end of N and start of N+1.

async function section3() {
  console.log("\n=== CONCEPT 3: Recursive setTimeout Prevents Async Overlap ===");
  let active = true;
  let runs = 0;

  await new Promise((resolve) => {
    async function poll() {
      if (!active) return;
      runs += 1;
      await delayPromise(15); // Simulated async poll duration
      if (runs >= 3) {
        active = false;
        console.log(`  Completed ${runs} non-overlapping polls cleanly`);
        resolve();
        return;
      }
      setTimeout(poll, 10);
    }
    setTimeout(poll, 10);
  });
}

// ============================================================================
// CONCEPT 4: Drift-Compensating Timers (Self-Correcting Wall-Clock Schedule)
// ============================================================================
// Problem:
//   If you want a tick every 20ms (`20, 40, 60, 80`), naive `setTimeout(next, 20)`
//   gradually drifts forward (`22, 45, 69, 94...`) because callback runtime +
//   OS timer jitter accumulate on every single tick!
//
// Fix:
//   Anchor each tick against `startTime`:
//     `nextTarget = startTime + (tick + 1) * intervalMs`
//     `adjustedDelay = Math.max(0, nextTarget - performance.now())`

async function section4() {
  console.log("\n=== CONCEPT 4: Drift-Compensating Interval Timer ===");
  const intervalMs = 20;
  const maxTicks = 4;
  const timestamps = [];

  await new Promise((resolve) => {
    const start = performance.now();
    let tick = 0;

    function nextTick() {
      tick += 1;
      timestamps.push(Math.round(performance.now() - start));
      if (tick >= maxTicks) {
        console.log("  Target ~[20, 40, 60, 80]ms | Actual:", timestamps);
        resolve();
        return;
      }
      const nextTarget = start + (tick + 1) * intervalMs;
      const adjustedDelay = Math.max(0, nextTarget - performance.now());
      setTimeout(nextTick, adjustedDelay);
    }

    setTimeout(nextTick, intervalMs);
  });
}

// ============================================================================
// CONCEPT 5: `queueMicrotask` vs `process.nextTick` vs `setImmediate`
// ============================================================================
// Subtle Starvation & Use-Case Rules:
//   - `process.nextTick(fn)` (Node): Highest async priority; runs BEFORE
//     Promise microtasks. Recursive `nextTick` starves the entire I/O loop!
//     (Node docs now recommend `queueMicrotask` for most portable deferrals.)
//   - `queueMicrotask(fn)`: Standard across Browser + Node; ideal for deferring
//     callbacks consistently (avoiding Zalgo) or batching state flushes.
//   - `setImmediate(fn)` (Node): Runs in the `check` phase AFTER I/O polling —
//     safe for yielding between CPU chunks without starving I/O!

async function section5() {
  console.log("\n=== CONCEPT 5: queueMicrotask vs setImmediate Yielding ===");
  const trace = [];

  await new Promise((resolve) => {
    setImmediate(() => {
      trace.push("setImmediate (I/O check phase)");
      resolve();
    });
    queueMicrotask(() => trace.push("queueMicrotask (before I/O check)"));
    trace.push("sync");
  });

  console.log("  Order:", trace.join(" -> "));
}

// ============================================================================
// CONCEPT 6: `debounce` vs `throttle`
// ============================================================================
// Both limit how often high-frequency events (keystrokes, scroll, resize) fire:
//
//   - `debounce(fn, delayMs)`:
//     Waits until `delayMs` has passed WITHOUT any new calls. Every new call
//     resets the timer! (Use case: search box autocomplete, auto-save draft.)
//
//   - `throttle(fn, limitMs)`:
//     Executes AT MOST ONCE every `limitMs` window while events keep arriving.
//     (Use case: scroll position tracking, mousemove, resize analytics.)

function debounce(fn, delayMs) {
  let timerId = null;
  return function (...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn.apply(this, args), delayMs);
  };
}

function throttle(fn, limitMs) {
  let inCooldown = false;
  return function (...args) {
    if (inCooldown) return;
    fn.apply(this, args);
    inCooldown = true;
    setTimeout(() => {
      inCooldown = false;
    }, limitMs);
  };
}

async function section6() {
  console.log("\n=== CONCEPT 6: Debounce vs Throttle ===");
  const debounced = [];
  const throttled = [];

  const onInput = debounce((v) => debounced.push(v), 20);
  const onScroll = throttle((v) => throttled.push(v), 25);

  for (const val of [1, 2, 3]) {
    onInput(val);
    onScroll(val);
    await delayPromise(5);
  }
  await delayPromise(30);
  onScroll(4);

  console.log("  Debounced (trailing 3 only):", debounced);
  console.log("  Throttled (leading 1, then 4 after cooldown):", throttled);
}

// ============================================================================
// CONCEPT 7: `timer.unref()`, `clearTimeout` & `node:timers/promises`
// ============================================================================
// Node.js Power Features:
//   1. `timer.unref()` / `timer.ref()`:
//      By default, an active `setTimeout` keeps the Node.js process alive until
//      it fires. Calling `timer.unref()` tells Node: "Do NOT keep the Event Loop
//      alive solely for this timer" (perfect for background cache cleanup!).
//   2. `node:timers/promises`:
//      Provides native Promise-based `setTimeout(ms, value, { signal })` and
//      `setInterval(ms, value, { signal })` with first-class `AbortController`!

async function section7() {
  console.log("\n=== CONCEPT 7: timer.unref() & node:timers/promises ===");

  const bgTimer = setTimeout(() => {
    console.log("  Background heartbeat");
  }, 60000);
  bgTimer.unref(); // Would allow Node to exit immediately even without clearTimeout
  clearTimeout(bgTimer);

  const ac = new AbortController();
  const value = await delayPromise(10, "Resolved cleanly via timers/promises", {
    signal: ac.signal,
  });
  console.log(" ", value);
}

// ============================================================================
// SECTION 8: Putting Everything Together
// ============================================================================
// Cancellable Async Poller + Debounced Status Reporter:
//   - Polls sequentially via `node:timers/promises` (`delayPromise`) so polls
//     never overlap.
//   - Supports instant cancellation mid-sleep via `AbortController`.
//   - Emits progress through a debounced reporter.

async function section8() {
  console.log("\n=== SECTION 8: Putting Everything Together ===");
  const ac = new AbortController();
  const statuses = [];
  const report = debounce((s) => statuses.push(s), 15);

  let ticks = 0;
  try {
    while (ticks < 3) {
      ticks += 1;
      report(`tick-${ticks}`);
      await delayPromise(10, null, { signal: ac.signal });
      if (ticks === 2) ac.abort(new DOMException("Job finished early", "AbortError"));
    }
  } catch (err) {
    if (err.name !== "AbortError") throw err;
    console.log("  Poller stopped mid-wait cleanly:", err.message);
  }

  await delayPromise(25);
  console.log("  Debounced final status:", statuses);
}

// ============================================================================
// SECTION 9: Connected Concepts — What to Study Next
// ============================================================================
//   1. Synchronous vs Asynchronous Basics   (See 2.01)
//   2. Runtime Model & Event Loop Phases    (See 2.02)
//   3. AbortController & Cancellation       (See 2.09)
//   4. Async Iterators & Timers Streams     (See 2.10)

// ============================================================================
// SECTION 10: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is `setTimeout(fn, 0)` clamped in Node.js and Browsers?
//     -> Node clamps < 1ms to 1ms; Browsers clamp > 5 nested timers to >= 4ms
//        and throttle background tabs to >= 1000ms.
//
// Q2: Why prefer recursive `setTimeout` over `setInterval` for async API polling?
//     -> `setInterval` can stack overlapping requests if an API call takes
//        longer than the interval; recursive `setTimeout` waits for completion.
//
// Q3: What happens if you call `process.nextTick(loop)` recursively forever?
//     -> It starves Promise microtasks, I/O callbacks, and timers indefinitely.
//
// Q4: What does `timer.unref()` do in Node.js?
//     -> Allows the Node process to exit when no other active work remains,
//        even if the timer hasn't fired yet.
//
// Q5: What is the core behavioral difference between `debounce` and `throttle`?
//     -> Debounce fires after a quiet period with no calls; throttle fires at
//        most once per fixed time interval during continuous calls.
//
// Q6 (Coding): Verify `delayPromise(100, "x", { signal })` rejects immediately
//     with `AbortError` when aborted at 10ms (without waiting 100ms!).

async function section10() {
  console.log("\n=== SECTION 10: Quiz Verification ===");
  const t0 = performance.now();
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 10);

  try {
    await delayPromise(200, "never", { signal: ac.signal });
  } catch (err) {
    console.log(
      `Q6 Aborted timers/promises in ~${Math.round(performance.now() - t0)}ms:`,
      err.name
    );
  }
}

runSections([
  section1,
  section2,
  section3,
  section4,
  section5,
  section6,
  section7,
  section8,
  section10,
]);
