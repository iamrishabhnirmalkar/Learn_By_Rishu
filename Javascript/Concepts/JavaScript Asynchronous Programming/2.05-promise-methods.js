/**
 * ============================================================================
 * 2.5 Promise Combinators & Static Methods — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand JavaScript's Promise combinators (`all`, `allSettled`,
 * `race`, `any`) and static helpers (`resolve`, `reject`) from the inside out,
 * including subtle edge cases and how to build each polyfill from scratch.
 *
 * We will break this topic into 6 core concepts:
 *   1. `Promise.resolve` & `Promise.reject` (Identity Preservation vs Wrapping)
 *   2. `Promise.all` — Fail-Fast Aggregation & Input-Order Guarantee
 *   3. `Promise.allSettled` — Resilient Outcome Collection (Never Rejects)
 *   4. `Promise.race` — First-to-Settle Wins (Timeouts & Timer Cleanup)
 *   5. `Promise.any` — First-to-Fulfill Wins & `AggregateError`
 *   6. Empty-Iterable Edge Cases (`[]`) & Polyfills From Scratch
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.05-promise-methods.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

const delayResolve = (val, ms) =>
  new Promise((res) => setTimeout(() => res(val), ms));
const delayReject = (msg, ms) =>
  new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms));

// ============================================================================
// CONCEPT 1: `Promise.resolve` & `Promise.reject` (Identity Preservation)
// ============================================================================
// What does `Promise.resolve(x)` do?
//   - If `x` is a primitive/plain object -> returns a fulfilled Promise with `x`.
//   - If `x` is a thenable `{ then }`  -> assimilates it into a new Promise.
//   - If `x` is ALREADY a native Promise -> returns `x` ITSELF (same reference)!
//
// Subtle difference vs `new Promise((r) => r(x))`:
//   `new Promise(...)` ALWAYS allocates a brand-new Promise wrapper object, so
//   `new Promise((r) => r(p)) === p` is `false`, while `Promise.resolve(p) === p`
//   is `true`!
//
// Meanwhile, `Promise.reject(reason)` ALWAYS creates a rejected Promise wrapped
// around `reason` directly (even if `reason` is itself a Promise — it does NOT
// unwrap `reason`!).

async function section1() {
  console.log("=== CONCEPT 1: Promise.resolve Identity vs Wrapper ===");
  const original = delayResolve("hello", 5);

  console.log(
    "Promise.resolve(original) === original:",
    Promise.resolve(original) === original
  );
  console.log(
    "new Promise((r) => r(original)) === original:",
    new Promise((r) => r(original)) === original
  );
  console.log("Awaited value:", await original);
}

// ============================================================================
// CONCEPT 2: `Promise.all(iterable)` — Fail-Fast & Input Order
// ============================================================================
// Behavior:
//   - Runs all input promises concurrently.
//   - Fulfills with an array of values in the EXACT INPUT ORDER (even if the
//     last item finishes first and the first item finishes last!).
//   - FAIL-FAST: Rejects IMMEDIATELY as soon as ANY single promise rejects.
//
// Crucial Caveat:
//   "Fail-fast" only rejects the outer `Promise.all` promise early — it does
//   NOT automatically cancel the other still-running promises or HTTP requests!
//   (For real cancellation, pair with `AbortController` — see 2.09).

async function section2() {
  console.log("\n=== CONCEPT 2: Promise.all Order & Fail-Fast ===");

  const ordered = await Promise.all([
    delayResolve("slow-index-0", 30),
    "sync-index-1",
    delayResolve("fast-index-2", 5),
  ]);
  console.log("Preserves input order:", ordered);

  try {
    await Promise.all([
      delayResolve("ok", 40),
      delayReject("boom-at-15ms", 15),
    ]);
  } catch (err) {
    console.log("Rejected immediately on first error:", err.message);
  }
}

// ============================================================================
// CONCEPT 3: `Promise.allSettled(iterable)` — Never Rejects
// ============================================================================
// Behavior:
//   - Waits for EVERY input promise to settle (either fulfilled or rejected).
//   - ALWAYS fulfills with an array of descriptor objects in input order:
//       - `{ status: "fulfilled", value }`
//       - `{ status: "rejected", reason }`
//
// When to use `Promise.allSettled` instead of `Promise.all`:
//   - Independent dashboard widgets where 1 failing widget shouldn't crash the page.
//   - Batch notifications/emails where you need a per-item success/failure report.

async function section3() {
  console.log("\n=== CONCEPT 3: Promise.allSettled Partial Outcomes ===");

  const outcomes = await Promise.allSettled([
    delayResolve("Users loaded", 10),
    delayReject("Billing down", 15),
    delayResolve("Metrics loaded", 5),
  ]);

  for (const item of outcomes) {
    if (item.status === "fulfilled") {
      console.log("  [OK]", item.value);
    } else {
      console.log("  [ERR]", item.reason.message);
    }
  }
}

// ============================================================================
// CONCEPT 4: `Promise.race(iterable)` — First to Settle Wins
// ============================================================================
// Behavior:
//   - Adopts the outcome (fulfillment OR rejection!) of whichever promise
//     settles FIRST.
//   - Classic use case: Adding a timeout deadline to an operation.
//
// Common Bug in `withTimeout` helpers:
//   If `operation` finishes in 10ms and your timeout timer was 5000ms, forgetting
//   `clearTimeout(timerId)` leaves a dangling timer holding the Node event loop
//   alive for 5 seconds! Always clean up inside `.finally()`.

function withTimeout(promise, ms, label = "Operation") {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

async function section4() {
  console.log("\n=== CONCEPT 4: Promise.race & Clean Timeout Wrapper ===");

  const fast = await withTimeout(delayResolve("fast-data", 10), 60, "FastAPI");
  console.log("  FastAPI result:", fast);

  try {
    await withTimeout(delayResolve("too-slow", 60), 15, "SlowAPI");
  } catch (err) {
    console.log("  SlowAPI timeout caught:", err.message);
  }
}

// ============================================================================
// CONCEPT 5: `Promise.any(iterable)` — First to Fulfill Wins
// ============================================================================
// Behavior:
//   - Ignores rejections as long as at least one promise might still fulfill.
//   - Resolves with the value of the FIRST promise to FULFILL.
//   - Only rejects if ALL promises reject — throwing an `AggregateError` whose
//     `.errors` array holds every rejection reason in input order!
//
// Comparison Matrix:
//   +--------------------+-------------------------+---------------------------+
//   | Combinator         | Resolves When           | Rejects When              |
//   +--------------------+-------------------------+---------------------------+
//   | Promise.all        | ALL fulfill             | ANY rejects (fail-fast)   |
//   | Promise.allSettled | ALL settle              | Never rejects             |
//   | Promise.race       | FIRST settles (any)     | FIRST settles as rejected |
//   | Promise.any        | FIRST fulfills          | ALL reject (AggregateErr) |
//   +--------------------+-------------------------+---------------------------+

async function section5() {
  console.log("\n=== CONCEPT 5: Promise.any & AggregateError ===");

  const firstSuccess = await Promise.any([
    delayReject("Mirror-1 503", 5),
    delayResolve("Mirror-2 OK", 20),
    delayResolve("Mirror-3 OK", 35),
  ]);
  console.log("  First healthy mirror:", firstSuccess);

  try {
    await Promise.any([
      delayReject("Mirror-1 down", 10),
      delayReject("Mirror-2 down", 5),
    ]);
  } catch (err) {
    console.log(
      "  All rejected ->",
      err.name,
      "| errors:",
      err.errors.map((e) => e.message)
    );
  }
}

// ============================================================================
// CONCEPT 6: Empty-Iterable Edge Cases (`[]`) & Polyfills From Scratch
// ============================================================================
// Interviewers LOVE asking what each combinator does with an empty array `[]`:
//
//   +-------------------------+----------------------------------------------+
//   | Call                    | Result                                       |
//   +-------------------------+----------------------------------------------+
//   | Promise.all([])         | Resolves immediately with `[]` (vacuous true)|
//   | Promise.allSettled([])  | Resolves immediately with `[]`               |
//   | Promise.any([])         | Rejects immediately with `AggregateError([])`|
//   | Promise.race([])        | STAYS PENDING FOREVER! (No item can settle!) |
//   +-------------------------+----------------------------------------------+
//
// Polyfill Checklist:
//   - Accept any iterable (`Array.from(iterable)`).
//   - Wrap every item with `Promise.resolve(item)` (handles raw primitives!).
//   - Write results by index (`results[idx] = val`), NEVER `.push()`.

function promiseAll(iterable) {
  return new Promise((resolve, reject) => {
    const items = Array.from(iterable);
    if (items.length === 0) return resolve([]);

    const results = new Array(items.length);
    let remaining = items.length;

    items.forEach((item, idx) => {
      Promise.resolve(item).then(
        (val) => {
          results[idx] = val;
          remaining -= 1;
          if (remaining === 0) resolve(results);
        },
        (err) => reject(err)
      );
    });
  });
}

function promiseAllSettled(iterable) {
  const items = Array.from(iterable);
  if (items.length === 0) return Promise.resolve([]);
  return promiseAll(
    items.map((item) =>
      Promise.resolve(item).then(
        (value) => ({ status: "fulfilled", value }),
        (reason) => ({ status: "rejected", reason })
      )
    )
  );
}

function promiseRace(iterable) {
  return new Promise((resolve, reject) => {
    for (const item of iterable) {
      Promise.resolve(item).then(resolve, reject);
    }
  });
}

function promiseAny(iterable) {
  return new Promise((resolve, reject) => {
    const items = Array.from(iterable);
    if (items.length === 0) {
      return reject(new AggregateError([], "All promises were rejected"));
    }
    const errors = new Array(items.length);
    let rejectedCount = 0;

    items.forEach((item, idx) => {
      Promise.resolve(item).then(
        (val) => resolve(val),
        (err) => {
          errors[idx] = err;
          rejectedCount += 1;
          if (rejectedCount === items.length) {
            reject(new AggregateError(errors, "All promises were rejected"));
          }
        }
      );
    });
  });
}

async function section6() {
  console.log("\n=== CONCEPT 6: Empty [] Edge Cases & Custom Polyfills ===");
  console.log("  all([]):", await Promise.all([]));
  console.log("  allSettled([]):", await Promise.allSettled([]));

  try {
    await Promise.any([]);
  } catch (err) {
    console.log("  any([]):", err.name, "| errors.length:", err.errors.length);
  }

  let raceSettled = false;
  Promise.race([]).then(() => {
    raceSettled = true;
  });
  await delayResolve(null, 15);
  console.log("  race([]) settled after 15ms?", raceSettled);

  const customOut = await promiseAll([
    delayResolve("p0", 20),
    "sync1",
    delayResolve("p2", 5),
  ]);
  console.log("  Custom promiseAll output:", customOut);
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Multi-region config loader:
//   - Uses `Promise.any` + `withTimeout` to grab the fastest healthy replica.
//   - Fires telemetry pings across 3 endpoints via `Promise.allSettled` so one
//     dead telemetry sink never breaks startup.

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");

  const fastestRegion = await withTimeout(
    Promise.any([
      delayReject("us-east timeout", 8),
      delayResolve({ region: "eu-west", configVersion: 7 }, 18),
      delayResolve({ region: "ap-south", configVersion: 7 }, 30),
    ]),
    100,
    "ReplicaFetch"
  );
  console.log("  Bootstrapped config from:", fastestRegion);

  const telemetry = await promiseAllSettled([
    delayResolve("datadog:ok", 10),
    delayReject("sentry:unreachable", 12),
    delayResolve("prom:ok", 8),
  ]);
  console.log(
    "  Telemetry statuses:",
    telemetry.map((t) => (t.status === "fulfilled" ? t.value : t.reason.message))
  );
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Promise States & Chaining      (See 2.04)
//   2. Async/Await & Error Handling   (See 2.06)
//   3. Sequential vs Parallel Calls   (See 2.07)
//   4. AbortController Cancellation   (See 2.09)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Which combinator stays pending forever when given `[]`?
//     -> `Promise.race([])` (no element ever settles).
//
// Q2: In `Promise.all([slow(40ms), fast(5ms)])`, which index holds `"fast"`?
//     -> Index 1! `Promise.all` preserves input order, not completion order.
//
// Q3: If `Promise.any([p1, p2])` rejects, what error type does it throw?
//     -> `AggregateError`, with `.errors` holding all rejection reasons in order.
//
// Q4: Why is `Promise.resolve(p) === p` true when `p` is a Promise?
//     -> The spec returns existing native Promises unchanged instead of wrapping.
//
// Q5: In `withTimeout`, why clear the `setTimeout` inside `.finally()`?
//     -> To prevent dangling timers from leaking memory or keeping Node alive.
//
// Q6 (Coding): Verify our custom `promiseAny` and `promiseRace` polyfills behave
//     identically to native combinators.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");

  const raced = await promiseRace([
    delayResolve("winner", 10),
    delayReject("loser", 30),
  ]);
  console.log("Q6 promiseRace winner:", raced);

  try {
    await promiseAny([delayReject("e1", 10), delayReject("e2", 5)]);
  } catch (err) {
    console.log(
      "Q6 promiseAny AggregateError:",
      err.errors.map((e) => e.message)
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
  section9,
]);
