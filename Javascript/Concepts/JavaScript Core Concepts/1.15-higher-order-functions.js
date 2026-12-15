/**
 * @Topic 1.15 Higher-Order Functions (HOF)
 * @Summary Functions that accept or return functions, abstraction over behavior,
 *          built-in HOFs, decorators/wrappers, and custom HOF implementations.
 */

// ============================================================================
// Q1 (Conceptual): What is a Higher-Order Function (HOF)?
// ============================================================================
// Explanation:
// A Higher-Order Function is a function that does AT LEAST ONE of:
// 1. Takes one or more functions as arguments (e.g., `map`, `filter`, `sort`).
// 2. Returns a new function as its result (e.g., `bind`, factories, decorators).
// HOFs are possible because JS functions are First-Class Citizens.
console.log("--- Q1: Both Forms of Higher-Order Functions ---");
{
  // Form 1: Takes a function
  const applyTwice = (fn, x) => fn(fn(x));
  console.log("applyTwice(n => n + 3, 10):", applyTwice((n) => n + 3, 10)); // 16

  // Form 2: Returns a function
  const multiplier = (factor) => (num) => num * factor;
  const triple = multiplier(3);
  console.log("triple(7):", triple(7)); // 21
}

// ============================================================================
// Q2 (Conceptual + Code): Why are HOFs preferred over imperative loops?
// ============================================================================
// Explanation:
// HOFs separate "what to do" (declarative business logic) from "how to iterate"
// (mechanics), reducing boilerplate, mutation bugs, and off-by-one errors.
console.log("--- Q2: Declarative HOF Pipeline ---");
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
// Q3 (Practical Coding): Build a Function Decorator (Logging & Timing HOF)
// ============================================================================
// Explanation:
// A common real-world use of HOFs is wrapping existing functions with cross-cutting
// concerns (logging, timing, retry, auth checks) without modifying the original fn.
console.log("--- Q3: Decorator HOF (withLogging) ---");
{
  function withLogging(fn, label = fn.name || "anonymous") {
    return function (...args) {
      const result = fn.apply(this, args);
      console.log(`[LOG] ${label}(${args.join(", ")}) =>`, result);
      return result;
    };
  }

  const add = withLogging((a, b) => a + b, "add");
  add(4, 9);
}

// ============================================================================
// Q4 (Practical Coding): Implement `debounce(fn, delay)` (Classic HOF Question)
// ============================================================================
// Explanation:
// `debounce` returns a function that delays invoking `fn` until `delay` ms have
// elapsed since the LAST call — essential for search inputs and resize handlers.
// (Here we verify the HOF structure and immediate cancel/flush behavior cleanly.)
console.log("--- Q4: Debounce HOF Pattern ---");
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
  onSearch.cancel(); // Cancel before exit so no stray timer output leaks
  console.log("Debounce HOF constructed and cancelled cleanly.");
}

// ============================================================================
// Q5 (Practical Coding): Custom `groupBy(array, keySelector)` HOF
// ============================================================================
// Explanation:
// Writing a reusable `groupBy` HOF that accepts a selector function (or key).
console.log("--- Q5: Custom groupBy HOF ---");
{
  function groupBy(items, selector) {
    return items.reduce((acc, item) => {
      const key = selector(item);
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {});
  }

  const people = [
    { name: "Asha", role: "eng" },
    { name: "Ben", role: "pm" },
    { name: "Cara", role: "eng" },
  ];
  console.log("Grouped by role:", groupBy(people, (p) => p.role));
}
