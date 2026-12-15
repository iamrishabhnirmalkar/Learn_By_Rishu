/**
 * @Topic 2.6 Async/Await and Error Handling
 * @Summary Covers async/await mechanics, return vs return await, the async
 * Array.prototype.forEach trap, interleaving execution puzzles, Go-style error
 * tuples, and retry with exponential backoff.
 */

async function runDemos(demos) {
  for (const demo of demos) {
    await demo();
  }
}

const wait = (ms, val) => new Promise((res) => setTimeout(() => res(val), ms));

// ============================================================================
// Q1 (Conceptual): How does `async/await` work and what does it always return?
// ============================================================================
/*
 * Answer:
 * - An `async` function ALWAYS returns a Promise. If it returns a non-Promise
 *   value `x`, JS wraps it in `Promise.resolve(x)`. If it throws, it returns a
 *   rejected Promise.
 * - `await expr` pauses ONLY the execution of the enclosing `async` function,
 *   returning control to the caller immediately. The remainder of the function
 *   runs as a microtask once `Promise.resolve(expr)` settles.
 */

async function demoQ1() {
  console.log("--- Q1: async always returns a Promise ---");
  async function getNumber() {
    return 42;
  }
  const p = getNumber();
  console.log("Is Promise?", p instanceof Promise, "| Value:", await p);
}

// ============================================================================
// Q2 (Tricky Puzzle): `return promise` vs `return await promise` in `try/catch`
// ============================================================================
/*
 * Question: What happens when you `return rejectingPromise()` WITHOUT `await`
 * inside a `try/catch` block?
 *
 * Answer:
 * - `return rejectingPromise()` returns the rejected Promise directly WITHOUT
 *   suspending inside the `try` block, so the local `catch` block NEVER runs!
 * - `return await rejectingPromise()` pauses inside `try`, catches the rejection
 *   locally, and also preserves the async function frame in stack traces.
 */

async function failAsync() {
  await wait(10);
  throw new Error("DB error");
}

async function missingAwait() {
  try {
    return failAsync(); // BUG: local catch is bypassed!
  } catch (err) {
    return `Handled inside missingAwait: ${err.message}`;
  }
}

async function withReturnAwait() {
  try {
    return await failAsync(); // Caught locally!
  } catch (err) {
    return `Handled inside withReturnAwait: ${err.message}`;
  }
}

async function demoQ2() {
  console.log("\n--- Q2: return vs return await inside try/catch ---");
  try {
    await missingAwait();
  } catch (err) {
    console.log("Caller had to catch missingAwait():", err.message);
  }
  console.log(await withReturnAwait());
}

// ============================================================================
// Q3 (Tricky Bug): Why does `array.forEach(async (item) => ...)` NOT await?
// ============================================================================
/*
 * Answer:
 * - `Array.prototype.forEach` invokes the callback synchronously in a loop and
 *   ignores its returned Promise. So code after `.forEach(...)` runs BEFORE any
 *   awaited step finishes!
 * - Fix:
 *   - Sequential: `for (const item of items) { await process(item); }`
 *   - Parallel: `await Promise.all(items.map((item) => process(item)))`
 */

async function demoQ3() {
  console.log("\n--- Q3: forEach async trap vs for...of / Promise.all ---");
  const items = [1, 2, 3];
  const brokenLog = [];

  items.forEach(async (n) => {
    await wait(10);
    brokenLog.push(n);
  });
  console.log("Right after forEach (empty!):", brokenLog);

  // Wait briefly so the dangling forEach callbacks finish before next step
  await wait(20);

  const seqLog = [];
  for (const n of items) {
    await wait(5);
    seqLog.push(n);
  }
  console.log("After for...of (awaited sequentially):", seqLog);

  const parLog = await Promise.all(items.map((n) => wait(5, n * 10)));
  console.log("After Promise.all(map) (awaited in parallel):", parLog);
}

// ============================================================================
// Q4 (Execution Order Puzzle): Interleaving two async functions at `await`
// ============================================================================
/*
 * Question: Trace the output of two concurrent `async` calls awaiting resolved values.
 *
 * Answer:
 * - `f1` logs "f1-start", hits `await 1` (suspends, queues microtask).
 * - `f2` logs "f2-start", hits `await 2` (suspends, queues microtask).
 * - Caller finishes sync step, then microtasks run FIFO: "f1-end" then "f2-end".
 */

async function demoQ4() {
  console.log("\n--- Q4: Interleaving async functions at await boundaries ---");
  const trace = [];

  async function task(name) {
    trace.push(`${name}-start`);
    await Promise.resolve();
    trace.push(`${name}-after-1st-await`);
    await Promise.resolve();
    trace.push(`${name}-end`);
  }

  const p1 = task("A");
  const p2 = task("B");
  trace.push("caller-sync");

  await Promise.all([p1, p2]);
  console.log("Trace:", trace.join(" -> "));
}

// ============================================================================
// Q5 (Coding): Go-style `[err, data]` wrapper + `retryWithBackoff`
// ============================================================================
/*
 * Question:
 * 1. Write `to(promise)` returning `[null, data]` or `[err, null]` so callers
 *    can handle errors without deeply nested `try/catch`.
 * 2. Write `retryWithBackoff(fn, maxRetries, baseDelayMs)` using async/await.
 */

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
      const delay = baseDelayMs * 2 ** attempt;
      await wait(delay);
    }
  }
  throw lastError;
}

async function demoQ5() {
  console.log("\n--- Q5: to() error tuple & retryWithBackoff ---");
  let tries = 0;
  const flakyCall = async () => {
    tries += 1;
    await wait(5);
    if (tries < 3) throw new Error(`Transient fail #${tries}`);
    return `Succeeded on attempt ${tries}`;
  };

  const [err, result] = await to(retryWithBackoff(flakyCall, 3, 10));
  console.log("Result:", { err, result });
}

// ============================================================================
// Q6 (Conceptual + Coding): `try/catch/finally` and avoiding unhandled rejections
// ============================================================================
/*
 * Answer:
 * - Always attach `.catch()` or `await` inside `try/catch` before any rejection
 *   occurs. Starting a promise early and awaiting it later (after another `await`)
 *   can trigger Node's `unhandledRejection` if the first promise rejects before
 *   you reach its `await`!
 */

async function demoQ6() {
  console.log("\n--- Q6: Resource cleanup with try/catch/finally ---");
  let lockHeld = true;
  try {
    await wait(5);
    throw new Error("Simulated failure");
  } catch (err) {
    console.log("Handled error:", err.message);
  } finally {
    lockHeld = false;
    console.log("Finally cleaned up lockHeld =", lockHeld);
  }
}

runDemos([demoQ1, demoQ2, demoQ3, demoQ4, demoQ5, demoQ6]);
