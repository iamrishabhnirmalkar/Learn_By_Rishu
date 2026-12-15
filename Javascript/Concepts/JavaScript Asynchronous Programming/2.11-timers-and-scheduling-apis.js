/**
 * @Topic 2.11 Timers and Scheduling APIs
 * @Summary Covers setTimeout, setInterval, setImmediate, queueMicrotask,
 * process.nextTick, timer clamping/drift, recursive setTimeout vs setInterval,
 * drift-compensated intervals, debounce/throttle, and timers/promises.
 */

const { setTimeout: delayPromise } = require("node:timers/promises");

async function runDemos(demos) {
  for (const demo of demos) {
    await demo();
  }
}

// ============================================================================
// Q1 (Conceptual): Compare JS Scheduling APIs across Browser & Node.js
// ============================================================================
/*
 * Answer:
 * - `process.nextTick` (Node): Runs before Promise microtasks, right after current
 *   JS operation completes (can starve I/O if called recursively).
 * - `queueMicrotask` / `Promise.then`: Microtask queue; drains completely after
 *   every macrotask / call stack unwind.
 * - `requestAnimationFrame` (Browser): Runs right before the next repaint (~60Hz/120Hz),
 *   throttled in background tabs. Ideal for smooth animations.
 * - `setTimeout(fn, ms)`: Macrotask; executes AFTER at least `ms` milliseconds.
 * - `setInterval(fn, ms)`: Repeats every `ms` (can drift or overlap async callbacks).
 * - `setImmediate(fn)` (Node): Macrotask in the `check` phase right after I/O poll.
 */

async function demoQ1() {
  console.log("--- Q1: Scheduling API priority inside an async step ---");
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
  console.log("Order:", order.join(" -> "));
}

// ============================================================================
// Q2 (Tricky Puzzle): Why is `setTimeout(fn, 0)` NEVER actually 0ms?
// ============================================================================
/*
 * Answer:
 * 1. Minimum delay / clamping:
 *    - Node.js clamps delays < 1ms to 1ms.
 *    - Browsers clamp nested `setTimeout` calls (> 5 levels deep) to >= 4ms
 *      per the HTML Living Standard, and throttle background tabs to >= 1000ms.
 * 2. Event Loop contention: `ms` is a MINIMUM wait time, not a guaranteed exact
 *    time; synchronous work or earlier queued callbacks delay execution further.
 */

async function demoQ2() {
  console.log("\n--- Q2: Nested timer clamping & minimum delay ---");
  const start = performance.now();
  await new Promise((resolve) => {
    let depth = 0;
    function step() {
      depth += 1;
      if (depth === 6) {
        console.log(`6 nested setTimeout(0) calls took ~${Math.round(performance.now() - start)}ms`);
        resolve();
        return;
      }
      setTimeout(step, 0);
    }
    setTimeout(step, 0);
  });
}

// ============================================================================
// Q3 (Conceptual + Coding): `setInterval` overlap problem vs recursive `setTimeout`
// ============================================================================
/*
 * Question: Why is recursive `setTimeout` preferred over `setInterval` for
 * periodic async polling (e.g., polling an API every 20ms)?
 *
 * Answer:
 * - `setInterval(asyncFn, 20)` fires every 20ms regardless of whether the
 *   previous `asyncFn` finished—causing overlapping/out-of-order requests if
 *   a request takes 35ms!
 * - Recursive `setTimeout` schedules the NEXT poll ONLY AFTER the current one
 *   settles (guaranteeing at least `delay` between completion and next start).
 */

async function demoQ3() {
  console.log("\n--- Q3: Recursive setTimeout prevents overlapping async polls ---");
  let active = true;
  let runs = 0;

  await new Promise((resolve) => {
    async function poll() {
      if (!active) return;
      runs += 1;
      await delayPromise(15); // Simulated async poll work
      if (runs >= 3) {
        active = false;
        console.log(`Completed ${runs} non-overlapping polls cleanly`);
        resolve();
        return;
      }
      setTimeout(poll, 10);
    }
    setTimeout(poll, 10);
  });
}

// ============================================================================
// Q4 (Coding): Drift-compensating interval timer
// ============================================================================
/*
 * Question: `setTimeout` / `setInterval` slowly drift forward when callbacks take
 * CPU time. Implement a self-correcting timer that adjusts the next delay
 * against an expected wall-clock schedule.
 */

async function demoQ4() {
  console.log("\n--- Q4: Drift-compensating interval scheduler ---");
  const intervalMs = 20;
  const maxTicks = 4;
  const timestamps = [];

  await new Promise((resolve) => {
    const start = performance.now();
    let tick = 0;

    function nextTick() {
      tick += 1;
      const elapsed = performance.now() - start;
      timestamps.push(Math.round(elapsed));
      if (tick >= maxTicks) {
        console.log("Expected ~[20, 40, 60, 80]ms | Actual:", timestamps);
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
// Q5 (Coding): Implement `debounce(fn, delay)` and `throttle(fn, limit)`
// ============================================================================
/*
 * Answer:
 * - `debounce`: Delays execution until `delay` ms have elapsed SINCE THE LAST
 *   call (e.g., search input). Resets timer on each call.
 * - `throttle`: Guarantees execution AT MOST ONCE per `limit` ms window (e.g.,
 *   scroll/resize handler).
 */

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

async function demoQ5() {
  console.log("\n--- Q5: Debounce vs Throttle ---");
  const debouncedCalls = [];
  const throttledCalls = [];

  const onInput = debounce((v) => debouncedCalls.push(v), 20);
  const onScroll = throttle((v) => throttledCalls.push(v), 25);

  for (const val of [1, 2, 3]) {
    onInput(val);
    onScroll(val);
    await delayPromise(5);
  }
  await delayPromise(30);
  onScroll(4);

  console.log("Debounced (only trailing 3):", debouncedCalls);
  console.log("Throttled (leading 1, then 4 after cooldown):", throttledCalls);
}

// ============================================================================
// Q6 (Node.js Specific + Coding): `timer.unref()`, `clearTimeout`, & `timers/promises`
// ============================================================================
/*
 * Answer:
 * - `timer.unref()` tells Node.js NOT to keep the event loop alive solely for
 *   this timer (useful for background heartbeats/caches). `timer.ref()` restores it.
 * - `node:timers/promises` provides native Promise-based `setTimeout(ms, value, { signal })`
 *   that even supports `AbortController`!
 */

async function demoQ6() {
  console.log("\n--- Q6: timer.unref() & node:timers/promises ---");
  const bgTimer = setTimeout(() => {
    console.log("Should not keep process alive");
  }, 60000);
  bgTimer.unref();
  clearTimeout(bgTimer); // Also clean up explicitly

  const ac = new AbortController();
  const value = await delayPromise(10, "Resolved via timers/promises", {
    signal: ac.signal,
  });
  console.log(value);
}

runDemos([demoQ1, demoQ2, demoQ3, demoQ4, demoQ5, demoQ6]);
