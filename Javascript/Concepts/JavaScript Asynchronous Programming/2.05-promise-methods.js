/**
 * @Topic 2.5 Promise Methods
 * @Summary Compares Promise.all, Promise.allSettled, Promise.race, Promise.any,
 * Promise.resolve/reject, empty-iterable edge cases, custom polyfills, and a
 * clean timeout wrapper.
 */

async function runDemos(demos) {
  for (const demo of demos) {
    await demo();
  }
}

const delayResolve = (val, ms) =>
  new Promise((res) => setTimeout(() => res(val), ms));
const delayReject = (msg, ms) =>
  new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms));

// ============================================================================
// Q1 (Conceptual): Compare Promise.all, allSettled, race, and any
// ============================================================================
/*
 * Answer:
 * - `Promise.all(iter)`: Resolves with array of values (in input order) when
 *   ALL fulfill; REJECTS immediately on the FIRST rejection (fail-fast).
 * - `Promise.allSettled(iter)`: Waits for ALL to settle; ALWAYS fulfills with
 *   `{ status: "fulfilled", value } | { status: "rejected", reason }`.
 * - `Promise.race(iter)`: Settles with the FIRST promise to settle (fulfilled OR
 *   rejected).
 * - `Promise.any(iter)`: Fulfills with the FIRST promise to FULFILL (ignores
 *   earlier rejections). Rejects with `AggregateError` only if ALL reject.
 */

async function demoQ1() {
  console.log("--- Q1: Comparison of 4 Promise combinators ---");
  const fastOk = delayResolve("fast-ok", 10);
  const slowOk = delayResolve("slow-ok", 30);
  const midErr = delayReject("mid-err", 20);

  await Promise.all([fastOk, midErr, slowOk]).catch((e) =>
    console.log("Promise.all failed fast with:", e.message)
  );

  const settled = await Promise.allSettled([
    delayResolve("A", 10),
    delayReject("B-err", 15),
  ]);
  console.log(
    "Promise.allSettled:",
    settled.map((s) => s.status)
  );

  const raced = await Promise.race([delayResolve("win", 10), delayReject("lose", 25)]);
  console.log("Promise.race:", raced);

  const anyWinner = await Promise.any([delayReject("err1", 5), delayResolve("first-ok", 20)]);
  console.log("Promise.any:", anyWinner);
}

// ============================================================================
// Q2 (Tricky Edge Case Puzzle): Passing an empty array `[]` to each combinator
// ============================================================================
/*
 * Question: What do `Promise.all([])`, `Promise.allSettled([])`,
 * `Promise.any([])`, and `Promise.race([])` return?
 *
 * Answer:
 * - `Promise.all([])` -> resolves immediately with `[]`.
 * - `Promise.allSettled([])` -> resolves immediately with `[]`.
 * - `Promise.any([])` -> rejects immediately with `AggregateError([], "All promises were rejected")`.
 * - `Promise.race([])` -> stays PENDING FOREVER (no first promise ever settles!).
 */

async function demoQ2() {
  console.log("\n--- Q2: Empty iterable [] edge cases ---");
  console.log("all([]):", await Promise.all([]));
  console.log("allSettled([]):", await Promise.allSettled([]));

  try {
    await Promise.any([]);
  } catch (err) {
    console.log("any([]):", err.name, "| errors length:", err.errors.length);
  }

  let raceSettled = false;
  Promise.race([]).then(() => {
    raceSettled = true;
  });
  await delayResolve(null, 15);
  console.log("race([]) settled after 15ms?", raceSettled);
}

// ============================================================================
// Q3 (Coding): Polyfill `promiseAll(iterable)` from scratch
// ============================================================================
/*
 * Key interview checks:
 * 1. Handle empty iterables (`[]` -> resolve `[]`).
 * 2. Wrap non-promise items with `Promise.resolve(item)`.
 * 3. Preserve INPUT index order (do NOT `.push()` in completion order!).
 * 4. Fail fast on the first rejection.
 */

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

async function demoQ3() {
  console.log("\n--- Q3: Custom promiseAll preserves input order ---");
  const out = await promiseAll([
    delayResolve("slow-0", 30),
    "sync-1",
    delayResolve("fast-2", 5),
  ]);
  console.log("promiseAll output:", out);
}

// ============================================================================
// Q4 (Coding): Polyfill `promiseAllSettled` and `promiseAny`
// ============================================================================
/*
 * Question: Implement `promiseAllSettled` and `promiseAny` (collecting all
 * rejection reasons in input order for `AggregateError`).
 */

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

async function demoQ4() {
  console.log("\n--- Q4: Custom promiseAllSettled & promiseAny ---");
  const settled = await promiseAllSettled([delayResolve(1, 5), delayReject("fail", 10)]);
  console.log("promiseAllSettled:", settled.map((x) => x.status));

  try {
    await promiseAny([delayReject("e1", 10), delayReject("e2", 5)]);
  } catch (err) {
    console.log(
      "promiseAny AggregateError:",
      err.errors.map((e) => e.message)
    );
  }
}

// ============================================================================
// Q5 (Coding): Polyfill `promiseRace` & build `withTimeout(promise, ms)`
// ============================================================================
/*
 * Question: Build `promiseRace` and a clean `withTimeout` utility that clears its
 * timer when the main promise finishes early (avoiding dangling open timers).
 */

function promiseRace(iterable) {
  return new Promise((resolve, reject) => {
    for (const item of iterable) {
      Promise.resolve(item).then(resolve, reject);
    }
  });
}

function withTimeout(promise, ms, label = "Operation") {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });

  return promiseRace([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

async function demoQ5() {
  console.log("\n--- Q5: promiseRace & withTimeout with timer cleanup ---");
  const ok = await withTimeout(delayResolve("fast-data", 10), 50, "FastAPI");
  console.log("Fast result:", ok);

  try {
    await withTimeout(delayResolve("too-slow", 60), 15, "SlowAPI");
  } catch (err) {
    console.log("Timeout caught:", err.message);
  }
}

// ============================================================================
// Q6 (Conceptual + Puzzle): `Promise.resolve(p)` identity preservation
// ============================================================================
/*
 * Question: What is `Promise.resolve(p) === p` when `p` is already a Promise,
 * vs `new Promise((r) => r(p)) === p`?
 *
 * Answer:
 * - `Promise.resolve(p)` returns `p` directly (same reference: `true`) if `p`
 *   is a native Promise.
 * - `new Promise(...)` ALWAYS creates a brand new Promise wrapper (`false`).
 */

function demoQ6() {
  console.log("\n--- Q6: Promise.resolve identity preservation ---");
  const original = delayResolve("hello", 5);
  console.log("Promise.resolve(original) === original:", Promise.resolve(original) === original);
  console.log("new Promise((r) => r(original)) === original:", new Promise((r) => r(original)) === original);
  return original;
}

runDemos([demoQ1, demoQ2, demoQ3, demoQ4, demoQ5, demoQ6]);
