/**
 * @Topic 2.10 Async Iterators and Generators
 * @Summary Covers Symbol.asyncIterator, async function*, for await...of,
 * lazy paginated API fetching, try/finally cleanup on early break, pull-based
 * backpressure, and async iterable combinators.
 */

async function runDemos(demos) {
  for (const demo of demos) {
    await demo();
  }
}

const delay = (ms, val) => new Promise((res) => setTimeout(() => res(val), ms));

// ============================================================================
// Q1 (Conceptual): Sync Iterator/Generator vs Async Iterator/Generator
// ============================================================================
/*
 * Answer:
 * - Sync Iterator: `[Symbol.iterator]()`, `.next()` returns `{ value, done }`.
 *   Consumed with `for...of`.
 * - Async Iterator: `[Symbol.asyncIterator]()`, `.next()` returns a PROMISE
 *   that resolves to `{ value, done }`. Consumed with `for await...of`.
 * - `async function*` can use BOTH `await` (for async data) and `yield`
 *   (to emit items lazily on demand).
 */

async function demoQ1() {
  console.log("--- Q1: Async generator basics ---");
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
  console.log("Collected from async generator:", collected);
}

// ============================================================================
// Q2 (Coding): Build a manual Async Iterable with `[Symbol.asyncIterator]()`
// ============================================================================
/*
 * Question: Implement a custom object `asyncRange(start, end)` without using
 * `async function*`, implementing the `[Symbol.asyncIterator]()` protocol directly.
 */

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

async function demoQ2() {
  console.log("\n--- Q2: Manual [Symbol.asyncIterator] protocol ---");
  const items = [];
  for await (const n of asyncRange(10, 12)) {
    items.push(n);
  }
  console.log("Manual asyncRange output:", items);
}

// ============================================================================
// Q3 (Coding): Lazy Paginated API Fetcher using `async function*`
// ============================================================================
/*
 * Question: Fetch paginated API results lazily so pages are only requested when
 * the consumer asks for more items (and stop fetching if consumer `break`s!).
 */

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
    console.log(`Fetching page ${page}...`);
    const res = await mockFetchPage(page);
    for (const item of res.items) {
      yield item;
    }
    page = res.nextPage;
  }
}

async function demoQ3() {
  console.log("\n--- Q3: Lazy pagination stops early on break ---");
  const picked = [];
  for await (const item of streamPaginatedItems()) {
    picked.push(item);
    if (picked.length === 3) break; // Page 3 is NEVER fetched!
  }
  console.log("Picked items (page 3 skipped):", picked);
}

// ============================================================================
// Q4 (Tricky Puzzle): `try/finally` inside `async function*` & `for await` on Promise arrays
// ============================================================================
/*
 * Question:
 * 1. When a consumer `break`s out of `for await (const x of gen())`, does the
 *    generator's `finally` block run?
 * 2. What does `for await...of` do on a plain array of Promises?
 *
 * Answer:
 * 1. YES! `for await...of` automatically calls `iterator.return()` on `break`
 *    or `throw`, triggering the generator's `finally` cleanup block.
 * 2. On an array of Promises, `for await...of` awaits each Promise in sequence!
 */

async function demoQ4() {
  console.log("\n--- Q4: Generator finally cleanup & for await on Promise array ---");
  async function* resourceStream() {
    let open = true;
    try {
      yield "chunk-1";
      yield "chunk-2";
    } finally {
      open = false;
      console.log("Generator finally ran on early break! open =", open);
    }
  }

  for await (const chunk of resourceStream()) {
    console.log("Consumed:", chunk);
    break;
  }

  const promises = [delay(15, "first"), delay(5, "second")];
  const resolvedInOrder = [];
  for await (const val of promises) {
    resolvedInOrder.push(val);
  }
  console.log("for await on Promise array:", resolvedInOrder);
}

// ============================================================================
// Q5 (Conceptual + Coding): Pull-based Backpressure simulation
// ============================================================================
/*
 * Answer:
 * - Generators are PULL-based: the producer pauses at `yield` until the
 *   consumer calls `.next()` for the next item. This naturally provides
 *   backpressure without buffering unbounded items in memory!
 */

async function demoQ5() {
  console.log("\n--- Q5: Pull-based backpressure ---");
  const events = [];

  async function* producer() {
    for (let i = 1; i <= 3; i += 1) {
      events.push(`produce-${i}`);
      yield i;
    }
  }

  for await (const item of producer()) {
    await delay(10); // Slow consumer
    events.push(`consume-${item}`);
  }
  console.log("Strict produce/consume lockstep:", events.join(" -> "));
}

// ============================================================================
// Q6 (Coding): Async Iterable Combinators (`asyncFilter` and `asyncTake`)
// ============================================================================
/*
 * Question: Write composable `asyncFilter(iterable, asyncPred)` and
 * `asyncTake(iterable, count)` helpers that work over any async iterable.
 */

async function* asyncFilter(iterable, predicate) {
  for await (const item of iterable) {
    if (await predicate(item)) {
      yield item;
    }
  }
}

async function* asyncTake(iterable, limit) {
  let count = 0;
  if (limit <= 0) return;
  for await (const item of iterable) {
    yield item;
    count += 1;
    if (count >= limit) return;
  }
}

async function demoQ6() {
  console.log("\n--- Q6: Async iterable combinators (filter + take) ---");
  const evens = asyncFilter(asyncRange(1, 10), async (n) => n % 2 === 0);
  const firstTwoEvens = asyncTake(evens, 2);

  const result = [];
  for await (const n of firstTwoEvens) {
    result.push(n);
  }
  console.log("First 2 evens from async stream:", result);
}

runDemos([demoQ1, demoQ2, demoQ3, demoQ4, demoQ5, demoQ6]);
