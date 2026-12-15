/**
 * @Topic 1.13 Closures
 * @Summary Definition, lexical environment retention, data encapsulation, loop capture
 *          puzzles, memory considerations, and real-world patterns (memoize, once, module).
 */

// ============================================================================
// Q1 (Conceptual): What is a Closure and how does it work under the hood?
// ============================================================================
// Explanation:
// A closure is the combination of a function and its lexical environment (references
// to variables from outer scopes where it was created). Even after the outer
// function finishes executing and its stack frame is popped, the inner function
// keeps a live reference (not a static snapshot!) to the outer variables it uses.
console.log("--- Q1: Closure Live Reference to Outer State ---");
{
  function outer() {
    let count = 0;
    return function inner() {
      count += 1;
      return count;
    };
  }

  const counter1 = outer();
  const counter2 = outer(); // Independent closure environment
  console.log("counter1:", counter1(), counter1(), counter1()); // 1, 2, 3
  console.log("counter2:", counter2()); // 1
}

// ============================================================================
// Q2 (Tricky Output): Multiple Closures Sharing One Lexical Environment
// ============================================================================
// Explanation:
// When an outer function returns multiple functions (e.g., an object of methods),
// they ALL share the SAME outer Lexical Environment — mutating a variable in one
// is immediately visible to the other.
console.log("--- Q2: Shared Closure Environment ---");
{
  function createCounter(start = 0) {
    let value = start;
    return {
      increment: () => ++value,
      decrement: () => --value,
      get: () => value,
    };
  }

  const c = createCounter(5);
  c.increment();
  c.increment();
  c.decrement();
  console.log("Shared closure value:", c.get()); // 6
}

// ============================================================================
// Q3 (Tricky Output): Stale Closure Trap!
// ============================================================================
// Explanation:
// A "stale closure" happens when a closure captures a primitive variable or an
// outdated state snapshot (e.g., `message` computed once) while the underlying
// state updates later in a separate binding or re-invocation (very common in React!).
console.log("--- Q3: Stale Closure Trap vs Live Lookup ---");
{
  function createNotifier() {
    let count = 0;
    // Captured once when `createNotifier` ran! `staleMsg` never updates!
    const staleMsg = `Count is ${count}`;

    function increment() {
      count++;
    }
    function logStale() {
      return staleMsg;
    }
    function logFresh() {
      return `Count is ${count}`;
    }

    return { increment, logStale, logFresh };
  }

  const notifier = createNotifier();
  notifier.increment();
  notifier.increment();
  console.log("Stale:", notifier.logStale()); // "Count is 0"
  console.log("Fresh:", notifier.logFresh()); // "Count is 2"
}

// ============================================================================
// Q4 (Practical Coding): Implement `once(fn)` Using Closures
// ============================================================================
// Explanation:
// A classic interview problem: write a wrapper `once(fn)` that invokes `fn` at
// most once and caches/returns the first result on all subsequent calls.
console.log("--- Q4: Practical `once(fn)` Utility ---");
{
  function once(fn) {
    let called = false;
    let cachedResult;
    return function (...args) {
      if (!called) {
        called = true;
        cachedResult = fn.apply(this, args);
      }
      return cachedResult;
    };
  }

  let initRuns = 0;
  const initializeApp = once((env) => {
    initRuns++;
    return `Initialized for ${env}`;
  });

  console.log(initializeApp("prod"));
  console.log(initializeApp("staging")); // Ignored, returns cached result
  console.log("Total actual executions:", initRuns); // 1
}

// ============================================================================
// Q5 (Practical Coding): Implement `memoize(fn)` Using Closures
// ============================================================================
// Explanation:
// Closures allow caching expensive function results privately in a `Map`.
console.log("--- Q5: Practical `memoize(fn)` Utility ---");
{
  function memoize(fn) {
    const cache = new Map();
    return function (...args) {
      const key = JSON.stringify(args);
      if (cache.has(key)) {
        return { value: cache.get(key), fromCache: true };
      }
      const result = fn.apply(this, args);
      cache.set(key, result);
      return { value: result, fromCache: false };
    };
  }

  const slowSquare = memoize((n) => n * n);
  console.log("First call (5):", slowSquare(5));
  console.log("Second call (5):", slowSquare(5));
  console.log("First call (6):", slowSquare(6));
}

// ============================================================================
// Q6 (Conceptual + Output): Closures & Memory Leaks — What Keeps Memory Alive?
// ============================================================================
// Explanation:
// Modern JS engines optimize closures by only retaining variables actually
// referenced by inner functions (unless `eval` is used). Still, holding large
// arrays/DOM nodes in an active closure keeps them from being garbage-collected.
// Solution: null out references when no longer needed or copy only needed fields.
console.log("--- Q6: Memory Safety in Closures ---");
{
  function createExtractor(hugePayload) {
    // Only extract what we need so `hugePayload` can be GC'd
    const summaryId = hugePayload.id;
    hugePayload = null;
    return () => summaryId;
  }

  const getId = createExtractor({ id: "USR-42", bigBuffer: new Array(1000).fill("x") });
  console.log("Extracted ID safely:", getId());
}
