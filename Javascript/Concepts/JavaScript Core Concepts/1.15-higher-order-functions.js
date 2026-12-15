/**
 * ============================================================================
 * 1.15 Higher-Order Functions (HOFs) — Complete Deep Explanation
 * ============================================================================
 *
 * Higher-Order Functions are the cornerstone of functional and expressive
 * JavaScript — letting us separate *what* transformation we want from *how*
 * iteration, timing, logging, or retrying is wired together.
 *
 * We will break this topic into 6 core concepts:
 *   1. What a Higher-Order Function (HOF) Is (Two Defining Forms)
 *   2. Declarative Abstraction vs Imperative Loops
 *   3. Built-in Array HOFs (`map`, `filter`, `reduce`, `some`, `every`, `sort`)
 *   4. Function Decorators / Wrappers (`withLogging`, `withErrorBoundary`)
 *   5. Factory HOFs & Classic `debounce(fn, delay)` Pattern
 *   6. Custom Utility HOFs (`groupBy`, `pipe`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.15-higher-order-functions.js
 */

// ============================================================================
// CONCEPT 1: What a Higher-Order Function (HOF) Is
// ============================================================================
// A function is a **Higher-Order Function** if it does AT LEAST ONE of:
//   1. **Takes** one or more functions as arguments (e.g., `map`, `filter`, `addEventListener`).
//   2. **Returns** a new function as its output (e.g., `bind`, `memoize`, factories).
//
// Why is this possible in JavaScript?
//   Because JS functions are **First-Class Citizens** — they are objects that
//   can be stored in variables, passed as arguments, and returned from calls.

console.log("=== CONCEPT 1: Both Forms of Higher-Order Functions ===");
{
  // Form 1: Accepts a function
  const applyTwice = (fn, value) => fn(fn(value));
  console.log("applyTwice(n => n + 3, 10):", applyTwice((n) => n + 3, 10)); // 16

  // Form 2: Returns a function (Factory HOF)
  const makeMultiplier = (factor) => (num) => num * factor;
  const triple = makeMultiplier(3);
  console.log("triple(7)                 :", triple(7)); // 21

  // Both: Accepts a function AND returns a new wrapped function
  const negate = (predicate) => (...args) => !predicate(...args);
  const isEven = (n) => n % 2 === 0;
  const isOdd = negate(isEven);
  console.log("isOdd(7)                  :", isOdd(7)); // true
}

// ============================================================================
// CONCEPT 2: Declarative Abstraction vs Imperative Loops
// ============================================================================
// - **Imperative (`for` loop)**: Tells the computer *how* to step index-by-index,
//   manage temp arrays, and mutate state manually.
// - **Declarative (HOFs)**: Expresses *what* you want (`filter` -> `map` -> `reduce`),
//   reusing battle-tested iteration mechanics and reducing off-by-one bugs.

console.log("\n=== CONCEPT 2: Imperative vs Declarative HOF Pipeline ===");
{
  const orders = [
    { id: 1, status: "paid", amount: 120 },
    { id: 2, status: "pending", amount: 80 },
    { id: 3, status: "paid", amount: 230 },
  ];

  const totalPaidRevenue = orders
    .filter((o) => o.status === "paid")
    .map((o) => o.amount)
    .reduce((sum, amt) => sum + amt, 0);

  console.log("Total paid revenue:", totalPaidRevenue); // 350
}

// ============================================================================
// CONCEPT 3: Built-in Array HOFs & Common Gotchas
// ============================================================================
// Key Built-in HOFs:
//   - `map`    -> 1-to-1 transform (returns same-length array)
//   - `filter` -> keeps items where predicate returns truthy
//   - `reduce` -> folds array into a single value (number, object, Map)
//   - `some` / `every` -> short-circuiting boolean checks
//   - `sort(compareFn)` -> **GOTCHA**: Mutates original array in-place! And
//     without a comparator `(a, b) => a - b`, `[10, 2].sort()` sorts as strings!
//     (Modern ES2023 `.toSorted(compareFn)` returns a sorted copy safely.)

console.log("\n=== CONCEPT 3: Built-in HOFs & sort() Gotcha ===");
{
  const scores = [10, 2, 35, 4];
  // Safe non-mutating numeric sort using slice() + comparator
  const ascending = [...scores].sort((a, b) => a - b);
  console.log("Original scores untouched:", scores);
  console.log("Sorted numeric ascending :", ascending);
  console.log("Any score >= 30?         :", scores.some((s) => s >= 30)); // true
  console.log("All scores > 0?          :", scores.every((s) => s > 0)); // true
}

// ============================================================================
// CONCEPT 4: Function Decorators / Cross-Cutting Wrappers
// ============================================================================
// A **Decorator HOF** takes a function `fn` and returns an enhanced function
// with cross-cutting behavior (logging, timing, caching, auth checks, safe
// error catching) WITHOUT editing `fn`'s source code!
// Always preserve `this` and arguments using `fn.apply(this, args)`.

console.log("\n=== CONCEPT 4: Decorator HOFs (`withLogging` & `withSafeTry`) ===");
{
  function withLogging(fn, label = fn.name || "anonymous") {
    return function (...args) {
      const result = fn.apply(this, args);
      console.log(`[LOG] ${label}(${args.join(", ")}) =>`, result);
      return result;
    };
  }

  function withSafeTry(fn, fallback = null) {
    return function (...args) {
      try {
        return fn.apply(this, args);
      } catch (err) {
        console.log(`[SAFE] Caught ${err.name}: ${err.message}`);
        return fallback;
      }
    };
  }

  const add = withLogging((a, b) => a + b, "add");
  add(4, 9);

  const safeJsonParse = withSafeTry(JSON.parse, {});
  console.log("Valid JSON  :", safeJsonParse('{"ok":true}'));
  console.log("Invalid JSON:", safeJsonParse("{bad json"));
}

// ============================================================================
// CONCEPT 5: Factory HOFs & Classic `debounce(fn, delay)` Pattern
// ============================================================================
// `debounce(fn, delay)` is a flagship real-world HOF combining closures + timers:
//   - It returns a wrapped function that delays calling `fn` until `delay` ms
//     have elapsed since the LAST invocation (great for search boxes & resize).
//   - Adding a `.cancel()` method demonstrates that functions are objects!

console.log("\n=== CONCEPT 5: Debounce HOF Pattern ===");
{
  function debounce(fn, delay) {
    let timerId = null;
    const debounced = function (...args) {
      clearTimeout(timerId);
      timerId = setTimeout(() => fn.apply(this, args), delay);
    };
    debounced.cancel = () => clearTimeout(timerId);
    return debounced;
  }

  const onSearch = debounce((q) => console.log("Searching:", q), 100);
  onSearch("j");
  onSearch("ja");
  onSearch("javascript");
  onSearch.cancel(); // Cancel before exit so no stray timer fires
  console.log("Debounce HOF constructed and cancelled cleanly.");
}

// ============================================================================
// CONCEPT 6: Custom Utility HOFs (`groupBy` and `pipe`)
// ============================================================================
// Writing reusable HOFs lets teams eliminate repetitive boilerplate across
// domains:
//   - `groupBy(items, keySelector)` groups arrays into buckets dynamically.
//   - `pipe(...fns)` chains unary transformations left-to-right.

console.log("\n=== CONCEPT 6: Custom `groupBy` & `pipe` HOFs ===");
{
  function groupBy(items, keySelector) {
    return items.reduce((acc, item) => {
      const key = keySelector(item);
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});
  }

  const pipe =
    (...fns) =>
    (initialValue) =>
      fns.reduce((acc, fn) => fn(acc), initialValue);

  const people = [
    { name: "Asha", role: "eng" },
    { name: "Ben", role: "pm" },
    { name: "Cara", role: "eng" },
  ];
  console.log("Grouped by role:", groupBy(people, (p) => p.role));

  const normalizeSlug = pipe(
    (s) => s.trim(),
    (s) => s.toLowerCase(),
    (s) => s.replace(/\s+/g, "-")
  );
  console.log("Piped slug:", normalizeSlug("  Higher Order Functions  "));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a clean Discount & Pricing Pipeline combining:
//   - A factory HOF (`createTaxApplier`) returning a configured tax function
//   - A decorator HOF (`withRounding`) rounding monetary output to 2 decimals
//   - A `pipe` HOF composing multiple pricing stages declaratively
//
// Concept Map:
//   +-----------------------------------+-------------------------------------+
//   | Code Element                      | HOF Principle Applied               |
//   +-----------------------------------+-------------------------------------+
//   | `createDiscount(pct)`             | Factory HOF returning price fn      |
//   | `withRounding(fn)`                | Decorator HOF wrapping output       |
//   | `pipe(applyDiscount, applyTax)`   | Composition HOF chaining transforms |
//   +-----------------------------------+-------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const withRounding = (fn) => (...args) => Number(fn(...args).toFixed(2));
  const createDiscount = (percent) => (price) => price * (1 - percent / 100);
  const createTax = (taxPercent) => (price) => price * (1 + taxPercent / 100);
  const pipe =
    (...fns) =>
    (x) =>
      fns.reduce((v, f) => f(v), x);

  const computeFinalPrice = withRounding(
    pipe(createDiscount(15), createTax(18))
  );

  console.log("Final price for 1000 (15% off + 18% tax):", computeFinalPrice(1000)); // 1003
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Callback Functions              (See 1.14-callback-functions.js)
//   2. First-Class Functions           (See 1.16-first-class-functions.js)
//   3. Pure vs Impure Functions        (See 1.17-pure-vs-impure-functions.js)
//   4. Currying                        (See 1.24-currying.js)
//   5. Function Composition            (See 1.25-function-composition.js)
//   6. map, filter, reduce, find       (See 1.33-map-filter-reduce-find.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What are the two ways a function qualifies as a Higher-Order Function?
//     -> It accepts one or more functions as arguments, OR it returns a function.
//
// Q2: Why does `[10, 2, 1].sort()` produce `[1, 10, 2]` instead of `[1, 2, 10]`?
//     -> Without a comparator HOF callback `(a, b) => a - b`, `.sort()` converts
//        elements to strings and sorts lexicographically (`"10" < "2"`).
//
// Q3: Why should decorator HOFs call `fn.apply(this, args)` instead of `fn(...args)`?
//     -> So that if the decorated function is attached as an object method, its
//        dynamic `this` receiver is preserved!
//
// Q4: What does `const compose = (f, g) => (x) => f(g(x));` output for
//     `compose((n) => n * 2, (n) => n + 5)(3)`?
//     -> `16` (`g(3) = 8`, then `f(8) = 16`).
//
// Q5: Practical Coding — Write a `repeat(times, action)` HOF that invokes
//     `action(index)` `times` times and returns an array of results.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const compose = (f, g) => (x) => f(g(x));
  console.log("Q4 compose:", compose((n) => n * 2, (n) => n + 5)(3)); // 16

  function repeat(times, action) {
    const results = [];
    for (let i = 0; i < times; i++) {
      results.push(action(i));
    }
    return results;
  }
  console.log("Q5 repeat:", repeat(4, (i) => `step-${i + 1}`));
}
