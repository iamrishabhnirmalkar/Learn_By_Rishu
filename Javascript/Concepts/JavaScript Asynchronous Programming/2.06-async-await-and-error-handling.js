/**
 * ============================================================================
 * 2.6 Async/Await and Error Handling — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand `async/await` not as magic syntax, but as coroutine-style
 * Promise suspension built on top of Microtasks and Execution Contexts.
 *
 * We will break this topic into 6 core concepts:
 *   1. `async` Functions Always Return a Promise
 *   2. `await` Mechanics (Suspending Only the Enclosing Function + Microtask Resume)
 *   3. Interleaving Execution Across Multiple `await` Boundaries
 *   4. `try/catch/finally` & The `return promise` vs `return await promise` Trap
 *   5. Loops & Collections (`forEach(async ...)` Trap vs `for...of` vs `Promise.all`)
 *   6. Production Patterns: Early-Start Rejection Trap, `to()` Tuples & Retry Backoff
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.06-async-await-and-error-handling.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

const wait = (ms, val) => new Promise((res) => setTimeout(() => res(val), ms));

// ============================================================================
// CONCEPT 1: `async` Functions Always Return a Promise
// ============================================================================
// Regardless of what you return inside an `async function`:
//   - `return 42`           -> returns a Promise fulfilled with `42`.
//   - `return Promise.resolve(42)` -> resolves to `42`.
//   - `throw new Error("x")` -> returns a Promise REJECTED with that Error!
//     (An `async` function NEVER throws synchronously to its caller!)

async function section1() {
  console.log("=== CONCEPT 1: async Functions Always Return a Promise ===");

  async function getNumber() {
    return 42;
  }

  async function throwAsync() {
    throw new Error("Converted to rejected Promise");
  }

  const p = getNumber();
  console.log("getNumber() instanceof Promise?", p instanceof Promise);
  console.log("Awaited value:", await p);

  await throwAsync().catch((err) =>
    console.log("throwAsync() returned rejected Promise:", err.message)
  );
}

// ============================================================================
// CONCEPT 2: What `await` Actually Does Internally
// ============================================================================
// Step-by-step when JS hits `const x = await expr;`:
//   1. `expr` is evaluated SYNCHRONOUSLY.
//   2. `expr` is coerced via `Promise.resolve(expr)` (so `await 5` works too!).
//   3. ONLY the enclosing `async` function pauses and saves its execution state.
//      Control IMMEDIATELY returns to the caller! (The Call Stack is NOT blocked!)
//   4. When that Promise settles, the rest of the `async` function is queued as
//      a MICROTASK on the Microtask Queue.
//
// Important: Even `await 123` (an already-known primitive) ALWAYS yields for at
// least 1 microtask tick before the line after `await` executes!

async function section2() {
  console.log("\n=== CONCEPT 2: await Yields Control & Resumes as Microtask ===");
  const trace = [];

  async function worker() {
    trace.push("2. worker before await (sync)");
    await 123; // Always yields at least 1 microtask tick!
    trace.push("4. worker after await (microtask)");
  }

  trace.push("1. caller before worker()");
  const p = worker();
  trace.push("3. caller right after worker() (did NOT block!)");

  await p;
  for (const step of trace) console.log(" ", step);
}

// ============================================================================
// CONCEPT 3: Interleaving Two Concurrent `async` Functions
// ============================================================================
// Because each `await` suspends its function and schedules a microtask in FIFO
// order, two concurrently invoked `async` functions interleave deterministically
// at every `await` checkpoint!

async function section3() {
  console.log("\n=== CONCEPT 3: Interleaving at await Checkpoints ===");
  const trace = [];

  async function task(name) {
    trace.push(`${name}-start`);
    await Promise.resolve();
    trace.push(`${name}-mid`);
    await Promise.resolve();
    trace.push(`${name}-end`);
  }

  const p1 = task("A");
  const p2 = task("B");
  trace.push("caller-sync");

  await Promise.all([p1, p2]);
  console.log("  Interleaved trace:", trace.join(" -> "));
  // A-start -> B-start -> caller-sync -> A-mid -> B-mid -> A-end -> B-end
}

// ============================================================================
// CONCEPT 4: `return promise` vs `return await promise` in `try/catch`
// ============================================================================
// THIS IS A CLASSIC PRODUCTION BUG:
//
//   try {
//     return someAsyncCall(); // <-- MISSING `await`!
//   } catch (err) {
//     handleError(err);       // <-- NEVER RUNS if `someAsyncCall()` rejects!
//   }
//
// Why?
//   Without `await`, `return someAsyncCall()` returns the pending Promise
//   OUT of the `try` block immediately! By the time that Promise rejects 10ms
//   later, execution already exited the `try/catch`!
//
// Rule of Thumb:
//   - Inside `try/catch` (or `try/finally`!): ALWAYS write `return await fn()`!
//     It pauses inside `try`, catches rejections locally, runs `finally` AFTER
//     the Promise settles (not prematurely!), and keeps stack traces intact!

async function section4() {
  console.log("\n=== CONCEPT 4: return vs return await in try/catch ===");

  async function failDb() {
    await wait(10);
    throw new Error("DB connection lost");
  }

  async function brokenCatch() {
    try {
      return failDb(); // BUG: exits try block immediately!
    } catch (err) {
      return `Caught locally: ${err.message}`;
    }
  }

  async function fixedCatch() {
    try {
      return await failDb(); // Pauses inside try -> catch works!
    } catch (err) {
      return `Caught locally: ${err.message}`;
    }
  }

  try {
    await brokenCatch();
  } catch (err) {
    console.log("  brokenCatch() bypassed local catch; caller caught:", err.message);
  }
  console.log("  fixedCatch() result:", await fixedCatch());
}

// ============================================================================
// CONCEPT 5: The `array.forEach(async ...)` Trap
// ============================================================================
// Why does `items.forEach(async (item) => { await save(item); })` NOT wait?
//   Because `Array.prototype.forEach` internally runs:
//     for (let i = 0; i < len; i++) callback(arr[i], i, arr);
//   It completely IGNORES the Promise returned by your `async` callback!
//
// Fix:
//   - Need sequential order? -> `for (const item of items) { await fn(item); }`
//   - Want parallel speed?   -> `await Promise.all(items.map((item) => fn(item)))`

async function section5() {
  console.log("\n=== CONCEPT 5: forEach(async) Trap vs for...of & Promise.all ===");
  const items = [1, 2, 3];
  const brokenLog = [];

  items.forEach(async (n) => {
    await wait(10);
    brokenLog.push(n);
  });
  console.log("  Right after forEach (empty!):", brokenLog);
  await wait(20); // Let dangling forEach callbacks finish before next demo

  const seqLog = [];
  for (const n of items) {
    await wait(5);
    seqLog.push(n);
  }
  console.log("  Sequential for...of:", seqLog);

  const parLog = await Promise.all(items.map((n) => wait(5, n * 10)));
  console.log("  Parallel Promise.all(map):", parLog);
}

// ============================================================================
// CONCEPT 6: Production Error Handling Patterns
// ============================================================================
// 1. Early-Start Unhandled Rejection Trap:
//    If you start two Promises early (`const p1 = failFast(); const p2 = slow();`)
//    and `await p2` BEFORE `await p1`, `p1` rejects while you're paused on `p2`
//    with NO rejection handler attached yet — triggering Node's
//    `unhandledRejection`! Use `Promise.all([p1, p2])` or attach `.catch()`!
//
// 2. Go-Style `[err, data]` Wrapper (`to(promise)`):
//    Avoids `let result;` mutable variables before `try/catch` blocks.
//
// 3. `retryWithBackoff(fn, maxRetries, baseDelayMs)`:
//    Retries transient failures with exponential backoff (`base * 2**attempt`).

async function to(promise) {
  try {
    const data = await promise;
    return [null, data];
  } catch (err) {
    return [err, null];
  }
}

async function retryWithBackoff(fn, maxRetries = 3, baseDelayMs = 10) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) break;
      await wait(baseDelayMs * 2 ** attempt);
    }
  }
  throw lastError;
}

async function section6() {
  console.log("\n=== CONCEPT 6: Go-style to() Tuple & retryWithBackoff ===");

  let tries = 0;
  const flakyCall = async () => {
    tries += 1;
    await wait(5);
    if (tries < 3) throw new Error(`Transient 503 (#${tries})`);
    return `Succeeded on attempt ${tries}`;
  };

  const [err, result] = await to(retryWithBackoff(flakyCall, 3, 10));
  console.log("  [err, result]:", { err, result });
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Resilient Worker Job:
//   - Acquires a lock, runs `retryWithBackoff` inside `try/catch`, uses `to()`
//     for non-critical telemetry, and guarantees lock release in `finally`.
//
// Pattern Summary Table:
//   +---------------------------+-------------------------------------------+
//   | Situation                 | Best Practice                             |
//   +---------------------------+-------------------------------------------+
//   | Return Promise in try     | `return await promise`                    |
//   | Sequential loop           | `for (const x of arr) await fn(x)`        |
//   | Parallel loop             | `await Promise.all(arr.map(fn))`          |
//   | Optional / clean errors   | `const [err, data] = await to(promise)`   |
//   | Guaranteed cleanup        | `try { ... } finally { release(); }`      |
//   +---------------------------+-------------------------------------------+

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");
  let lockHeld = true;
  let attempts = 0;

  try {
    const output = await retryWithBackoff(async () => {
      attempts += 1;
      await wait(5);
      if (attempts === 1) throw new Error("Temporary lock contention");
      return "Job-42 committed";
    }, 2, 5);
    console.log("  Primary job:", output);

    const [metricErr] = await to(Promise.reject(new Error("Telemetry timeout")));
    if (metricErr) console.log("  Ignored non-fatal telemetry:", metricErr.message);
  } finally {
    lockHeld = false;
    console.log("  finally released lock -> lockHeld =", lockHeld);
  }
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Promise States & Chaining      (See 2.04)
//   2. Promise Combinators            (See 2.05)
//   3. Sequential vs Parallel Calls   (See 2.07)
//   4. Fetch API & Error Handling     (See 2.08)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Does an `async` function ever throw synchronously to its caller?
//     -> No. Any `throw` inside an `async` function becomes a rejected Promise.
//
// Q2: Why does `await 10` still pause and resume asynchronously?
//     -> `await` wraps `10` with `Promise.resolve(10)` and schedules the
//        continuation on the Microtask Queue.
//
// Q3: When is `return await p` REQUIRED instead of `return p`?
//     -> Inside `try/catch` (so local `catch` runs) and `try/finally` (so
//        `finally` waits until `p` settles before running!).
//
// Q4: Why is `[1, 2, 3].forEach(async (n) => ...)` an anti-pattern?
//     -> `.forEach()` ignores returned Promises and does not await iterations.
//
// Q5: What happens if you fire `p1 = fail(5ms)` and `p2 = ok(30ms)`, then
//     `await p2` BEFORE `await p1`?
//     -> `p1` rejects at 5ms with no handler attached yet (unhandledRejection!).
//        Use `await Promise.all([p1, p2])` instead.
//
// Q6 (Coding): Verify `try/finally` timing with `return` vs `return await`.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");
  const log = [];

  async function withoutReturnAwait() {
    try {
      return wait(15, "done");
    } finally {
      log.push("finally-without-await (ran prematurely!)");
    }
  }

  async function withReturnAwait() {
    try {
      return await wait(15, "done");
    } finally {
      log.push("finally-with-await (ran after wait!)");
    }
  }

  const p1 = withoutReturnAwait();
  log.push("after-call-1");
  await p1;

  const p2 = withReturnAwait();
  log.push("after-call-2");
  await p2;

  console.log("Q6 Verified:", log.join(" -> "));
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
