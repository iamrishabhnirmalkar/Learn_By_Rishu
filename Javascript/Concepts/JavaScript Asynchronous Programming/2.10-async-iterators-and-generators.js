/**
 * ============================================================================
 * 2.10 Async Iterators and Generators — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand pull-based asynchronous streams in JavaScript — from the
 * low-level `[Symbol.asyncIterator]` protocol up to `async function*`,
 * `for await...of`, resource cleanup, backpressure, and stream combinators.
 *
 * We will break this topic into 6 core concepts:
 *   1. Iteration Protocols: Sync `[Symbol.iterator]` vs Async `[Symbol.asyncIterator]`
 *   2. `async function*` Generators (Combining `await` and Lazy `yield`)
 *   3. `for await...of` Mechanics (Async Iterables & Sync Iterables of Promises)
 *   4. Early Termination, `iterator.return()` & `try / finally` Cleanup
 *   5. Lazy Paginated API Fetching & Pull-Based Backpressure
 *   6. Composable Async Stream Combinators (`asyncMap`, `asyncFilter`, `asyncTake`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 2.10-async-iterators-and-generators.js
 */

async function runSections(sections) {
  for (const section of sections) {
    await section();
  }
}

const delay = (ms, val) => new Promise((res) => setTimeout(() => res(val), ms));

// ============================================================================
// CONCEPT 1: Sync Iteration vs Async Iteration Protocols
// ============================================================================
// Comparison Table:
//   +----------------------+-------------------------+----------------------------+
//   | Aspect               | Sync Iterable           | Async Iterable             |
//   +----------------------+-------------------------+----------------------------+
//   | Protocol Method      | `[Symbol.iterator]()`   | `[Symbol.asyncIterator]()` |
//   | `.next()` Returns    | `{ value, done }`       | `Promise<{ value, done }>` |
//   | Generator Syntax     | `function* gen()`       | `async function* gen()`    |
//   | Loop Consumer        | `for (const x of it)`   | `for await (const x of it)`|
//   +----------------------+-------------------------+----------------------------+
//
// Why Async Iterators Matter:
//   `Promise<Array>` forces you to wait for ALL chunks to download and buffer
//   into RAM before processing item #1. An Async Iterable lets you receive and
//   process items ONE BY ONE as they arrive!

function asyncRange(start, end) {
  return {
    [Symbol.asyncIterator]() {
      let current = start;
      return {
        async next() {
          if (current > end) return { value: undefined, done: true };
          await delay(5);
          const value = current;
          current += 1;
          return { value, done: false };
        },
      };
    },
  };
}

async function section1() {
  console.log("=== CONCEPT 1: Manual [Symbol.asyncIterator] Protocol ===");
  const items = [];
  for await (const n of asyncRange(10, 12)) {
    items.push(n);
  }
  console.log("  Collected from manual asyncRange(10, 12):", items);
}

// ============================================================================
// CONCEPT 2: `async function*` Generators (Mixing `await` + `yield`)
// ============================================================================
// Writing `[Symbol.asyncIterator]()` state machines manually is verbose.
// An `async function*` generator lets you write normal imperative loops that:
//   - `await` asynchronous sources (API pages, DB cursors, timers)
//   - `yield` values lazily, pausing execution until the consumer pulls `.next()`
//
// Important Detail:
//   Calling `const gen = countAsync(3)` does NOT run the body yet! It returns
//   an AsyncGenerator object (which is BOTH an iterator and an iterable). Execution
//   only starts when `.next()` (or `for await...of`) asks for the first value.

async function section2() {
  console.log("\n=== CONCEPT 2: async function* Generator Basics ===");

  async function* countAsync(max) {
    for (let i = 1; i <= max; i += 1) {
      await delay(5);
      yield i;
    }
  }

  const collected = [];
  for await (const num of countAsync(3)) {
    collected.push(num);
  }
  console.log("  Collected from async generator:", collected);
}

// ============================================================================
// CONCEPT 3: How `for await...of` Works Under the Hood
// ============================================================================
// `for await (const item of source)` looks up iterators in this order:
//   1. First checks `source[Symbol.asyncIterator]`.
//   2. Fallback: if absent, checks `source[Symbol.iterator]` (e.g., an Array of
//      Promises!) and `await`s each yielded item in sequence!
//
// Crucial Sequential Subtlety:
//   `for await (const x of [p1, p2])` awaits `p1`, THEN awaits `p2` in strict
//   input order (even if `p2` resolved earlier). If you need fastest-first or
//   concurrent processing, use `Promise.all` instead of `for await...of`.

async function section3() {
  console.log("\n=== CONCEPT 3: for await...of on Sync Iterable of Promises ===");

  const promises = [delay(15, "first-slow"), delay(5, "second-fast")];
  const resolvedInOrder = [];

  for await (const val of promises) {
    resolvedInOrder.push(val);
  }
  console.log("  for await on Promise array (preserves order):", resolvedInOrder);
}

// ============================================================================
// CONCEPT 4: Early Termination, `iterator.return()` & `try / finally` Cleanup
// ============================================================================
// What happens if you `break`, `return`, or `throw` inside `for await (const x of gen())`?
//   The JS runtime AUTOMATICALLY calls `await iterator.return()` on the
//   generator! That resumes the generator at its suspended `yield` as a forced
//   return, causing its `finally { ... }` block to execute!
//
// Why this is huge for reliability:
//   DB cursors, file handles, WebSocket readers, and locks opened inside an
//   `async function*` are GUARANTEED to clean up even if the consumer stops early!

async function section4() {
  console.log("\n=== CONCEPT 4: Guaranteed try/finally Cleanup on Early break ===");

  async function* resourceStream() {
    let handleOpen = true;
    try {
      yield "chunk-1";
      yield "chunk-2";
      yield "chunk-3";
    } finally {
      handleOpen = false;
      console.log("  [Cleanup] Generator finally ran on early break! handleOpen =", handleOpen);
    }
  }

  for await (const chunk of resourceStream()) {
    console.log("  Consumed:", chunk);
    break;
  }
}

// ============================================================================
// CONCEPT 5: Lazy Paginated API Fetching & Pull-Based Backpressure
// ============================================================================
// Pull-Based Backpressure Mental Model:
//   - Push streams (WebSockets, raw events) fire data as fast as the producer
//     can send, risking memory bloat if the consumer is slow.
//   - Async Generators are PULL-based:
//       Consumer asks `.next()` -> Producer fetches/yields 1 item -> Producer
//       PAUSES at `yield` -> Consumer processes slowly -> Consumer asks `.next()`!
//
// Bonus: When fetching paginated REST APIs lazily, if the consumer `break`s
// after 3 items, page 3 is NEVER even requested over the network!

function mockFetchPage(page) {
  const db = {
    1: { items: ["item-1", "item-2"], nextPage: 2 },
    2: { items: ["item-3", "item-4"], nextPage: 3 },
    3: { items: ["item-5"], nextPage: null },
  };
  return delay(10, db[page]);
}

async function* streamPaginatedItems() {
  let page = 1;
  while (page !== null) {
    console.log(`  Fetching page ${page}...`);
    const res = await mockFetchPage(page);
    for (const item of res.items) {
      yield item;
    }
    page = res.nextPage;
  }
}

async function section5() {
  console.log("\n=== CONCEPT 5: Lazy Pagination & Pull-Based Backpressure ===");

  const picked = [];
  for await (const item of streamPaginatedItems()) {
    picked.push(item);
    if (picked.length === 3) break; // Page 3 is NEVER requested!
  }
  console.log("  Picked items (page 3 skipped):", picked);

  // Demonstrate strict lockstep produce -> consume backpressure
  const lockstep = [];
  async function* producer() {
    for (let i = 1; i <= 3; i += 1) {
      lockstep.push(`produce-${i}`);
      yield i;
    }
  }
  for await (const item of producer()) {
    await delay(5);
    lockstep.push(`consume-${item}`);
  }
  console.log("  Backpressure lockstep:", lockstep.join(" -> "));
}

// ============================================================================
// CONCEPT 6: Composable Async Stream Combinators (`map`, `filter`, `take`)
// ============================================================================
// Just like `Array.prototype.map/filter/slice`, we can write lazy pipeline
// combinators over ANY async iterable — processing streams of arbitrary length
// in O(1) memory!

async function* asyncMap(iterable, mapper) {
  for await (const item of iterable) {
    yield await mapper(item);
  }
}

async function* asyncFilter(iterable, predicate) {
  for await (const item of iterable) {
    if (await predicate(item)) {
      yield item;
    }
  }
}

async function* asyncTake(iterable, limit) {
  if (limit <= 0) return;
  let count = 0;
  for await (const item of iterable) {
    yield item;
    count += 1;
    if (count >= limit) return;
  }
}

async function section6() {
  console.log("\n=== CONCEPT 6: Composable Async Stream Combinators ===");
  const evens = asyncFilter(asyncRange(1, 10), async (n) => n % 2 === 0);
  const squared = asyncMap(evens, async (n) => n * n);
  const firstThree = asyncTake(squared, 3);

  const out = [];
  for await (const val of firstThree) {
    out.push(val);
  }
  console.log("  First 3 squared evens (lazy O(1) memory):", out);
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Paginated Log Analyzer Pipeline:
//   mock paginated pages -> filter only ERROR entries -> take top 2 ->
//   guaranteed `finally` telemetry log when pipeline exits early!

async function section7() {
  console.log("\n=== SECTION 7: Putting Everything Together ===");

  async function* mockLogPages() {
    const pages = [
      [{ level: "INFO", msg: "boot" }, { level: "ERROR", msg: "db-timeout" }],
      [{ level: "ERROR", msg: "auth-500" }, { level: "ERROR", msg: "never-read" }],
    ];
    try {
      for (const page of pages) {
        await delay(5);
        for (const entry of page) yield entry;
      }
    } finally {
      console.log("  [Pipeline] Log stream closed cleanly");
    }
  }

  const errorsOnly = asyncFilter(mockLogPages(), (e) => e.level === "ERROR");
  const topTwo = asyncTake(errorsOnly, 2);

  const collected = [];
  for await (const err of topTwo) {
    collected.push(err.msg);
  }
  console.log("  Top 2 error logs:", collected);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Async/Await & Error Handling       (See 2.06)
//   2. Sequential vs Parallel Execution   (See 2.07)
//   3. AbortController & Cancellation     (See 2.09)
//   4. Timers & Scheduling APIs           (See 2.11)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `.next()` return on an Async Iterator vs a Sync Iterator?
//     -> A `Promise<{ value, done }>` vs a plain `{ value, done }` object.
//
// Q2: When you `break` out of `for await (const x of gen())`, does `finally`
//     inside `gen()` execute?
//     -> Yes! The loop invokes `iterator.return()`, running `finally` cleanup.
//
// Q3: What does `for await...of` do on a plain array of Promises `[p1, p2]`?
//     -> Falls back to `[Symbol.iterator]` and awaits each Promise sequentially.
//
// Q4: Why are `async function*` streams naturally backpressure-safe?
//     -> They are pull-based: the producer pauses at `yield` until `.next()`.
//
// Q5: When `const it = myAsyncGen()` is called, does code before the first
//     `yield` execute immediately?
//     -> No! Execution starts only on the first `.next()` call.
//
// Q6 (Coding): Verify `asyncTake(asyncRange(1, 5), 0)` yields nothing cleanly.

async function section9() {
  console.log("\n=== SECTION 9: Quiz Verification ===");
  const empty = [];
  for await (const x of asyncTake(asyncRange(1, 5), 0)) {
    empty.push(x);
  }
  console.log("Q6 asyncTake(..., 0) result:", empty);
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
