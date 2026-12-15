/**
 * ============================================================================
 * 1.25 Function Composition — Complete Deep Explanation
 * ============================================================================
 *
 * Function composition is how small, single-purpose pure functions snap together
 * like Lego bricks to build complex data transformations without messy nesting
 * or temporary mutation variables.
 *
 * We will break this topic into 6 core concepts:
 *   1. Mathematical Roots: `(f o g)(x) = f(g(x))` & Avoiding Inside-Out Nesting
 *   2. `compose()` (Right-to-Left) vs `pipe()` (Left-to-Right) Implementation
 *   3. Multi-Argument Entry Points (`pipeMulti`) & Currying Into Unary Steps
 *   4. Debugging Pipelines Cleanly With `trace` / `tap` (Without Breaking Flow)
 *   5. Async Function Composition (`pipeAsync` Over Promises)
 *   6. Edge Cases: Empty Pipelines (`fns.length === 0`) & Error Handling
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.25-function-composition.js
 */

// ============================================================================
// CONCEPT 1: What Is Function Composition?
// ============================================================================
// In mathematics and functional programming, composing `f` and `g` produces a
// new function where the output of one becomes the input of the next:
//
//   `(f o g)(x) = f(g(x))`
//
// Data Flow Diagram:
//   input ---> [ trim ] ---> [ toLower ] ---> [ slugify ] ---> output
//
// Why Manual Nesting Hurts Readability:
//   `slugify(toLower(trim("  Hello World  ")))`
//   You must read **inside-out** (right-to-left) to trace what executes first!
//   Composition lets you store and reuse the entire pipeline as ONE function.

console.log("=== CONCEPT 1: Manual Nesting vs Composable Building Blocks ===");
{
  const trim = (str) => str.trim();
  const toLower = (str) => str.toLowerCase();
  const slugify = (str) => str.replace(/\s+/g, "-");

  const manual = slugify(toLower(trim("  Hello World JS  ")));
  console.log("Manual inside-out nesting:", manual); // "hello-world-js"
}

// ============================================================================
// CONCEPT 2: `compose()` (Right-to-Left) vs `pipe()` (Left-to-Right)
// ============================================================================
// Both combine an arbitrary number of unary functions, differing ONLY in order:
//
//   +---------------+---------------------+-------------------------------+
//   | Utility       | Execution Order     | Equivalent Expression         |
//   +---------------+---------------------+-------------------------------+
//   | `compose(f,g)`| Right -> Left       | `f(g(x))` (math convention)   |
//   | `pipe(f, g)`  | Left  -> Right      | `g(f(x))` (Unix `|` data flow)|
//   +---------------+---------------------+-------------------------------+
//
// Under the Hood:
//   - `pipe` uses `Array.prototype.reduce((acc, fn) => fn(acc), initialValue)`
//   - `compose` uses `Array.prototype.reduceRight((acc, fn) => fn(acc), initialValue)`
//
// Notice: If `fns` is empty `pipe()(42)`, `reduce` immediately returns `42`
// (identity function behavior!).

console.log("\n=== CONCEPT 2: compose() vs pipe() ===");
{
  const compose =
    (...fns) =>
    (initialValue) =>
      fns.reduceRight((acc, fn) => fn(acc), initialValue);

  const pipe =
    (...fns) =>
    (initialValue) =>
      fns.reduce((acc, fn) => fn(acc), initialValue);

  const trim = (s) => s.trim();
  const toLower = (s) => s.toLowerCase();
  const slugify = (s) => s.replace(/\s+/g, "-");

  const makeSlugCompose = compose(slugify, toLower, trim);
  const makeSlugPipe = pipe(trim, toLower, slugify);

  console.log("compose:", makeSlugCompose("  Learn JS Core  ")); // "learn-js-core"
  console.log("pipe   :", makeSlugPipe("  Learn JS Core  ")); // "learn-js-core"
  console.log("empty pipe(42):", pipe()(42)); // 42
}

// ============================================================================
// CONCEPT 3: Handling Multi-Argument Steps (`pipeMulti` + Currying)
// ============================================================================
// Limitation of basic `pipe`:
//   Every function in `pipe(f1, f2, f3)` receives ONLY ONE argument (the return
//   value of the previous function)! That means:
//     1. If the FIRST function takes multiple arguments `add(a, b)`, basic
//        `pipe` only forwards `initialValue`.
//     2. If a MIDDLE function needs extra config (`multiply(factor, val)`),
//        you must **curry** it (`multiply(factor)(val)`).
//
// Solution:
//   - Use `pipeMulti(firstFn, ...restFns)` to spread `(...args)` into `firstFn`.
//   - Curry intermediate multi-arg helpers so each stage becomes unary!

console.log("\n=== CONCEPT 3: Multi-Arg Entry & Curried Middle Stages ===");
{
  const pipeMulti =
    (firstFn, ...restFns) =>
    (...args) =>
      restFns.reduce((acc, fn) => fn(acc), firstFn(...args));

  const add = (a, b) => a + b;
  const multiplyBy = (factor) => (n) => n * factor; // Curried to unary!
  const format = (n) => `Total: ${n}`;

  const calc = pipeMulti(add, multiplyBy(10), format);
  console.log("pipeMulti(2, 3):", calc(2, 3)); // "Total: 50"
}

// ============================================================================
// CONCEPT 4: Debugging Pipelines With `trace` / `tap`
// ============================================================================
// When you have a 6-step `pipe(...)` and the final output looks wrong, how do
// you inspect intermediate values without breaking the pipeline into temp vars?
//
// Pattern — `trace(label)` (also known as `tap`):
//   A curried side-effect wrapper that logs (or inspects) the value AND returns
//   the exact same value untouched so the next stage keeps flowing!

console.log("\n=== CONCEPT 4: Debugging With `trace` ===");
{
  const pipe =
    (...fns) =>
    (x) =>
      fns.reduce((acc, fn) => fn(acc), x);

  const trace = (label) => (value) => {
    console.log(`  [trace:${label}] ->`, value);
    return value;
  };

  const double = (n) => n * 2;
  const addTen = (n) => n + 10;

  const debuggedPipe = pipe(
    double,
    trace("after double"),
    addTen,
    trace("after addTen")
  );
  console.log("Final result:", debuggedPipe(5)); // 20
}

// ============================================================================
// CONCEPT 5: Async Function Composition (`pipeAsync`)
// ============================================================================
// What if pipeline stages return **Promises** (e.g., `fetchUser`, `enrichProfile`,
// `saveAuditLog`)?
//   Standard `fns.reduce((acc, fn) => fn(acc), val)` breaks because `acc` is a
//   Promise object, not the resolved value!
//
// Solution — `pipeAsync`:
//   Start the reduction with `Promise.resolve(initialValue)` and chain
//   `chain.then(fn)`! Because `.then(fn)` automatically awaits Promises AND
//   passes synchronous return values cleanly, **sync and async functions mix
//   seamlessly** inside `pipeAsync`!

console.log("\n=== CONCEPT 5: Async Composition (`pipeAsync`) ===");
{
  const pipeAsync =
    (...fns) =>
    (initialValue) =>
      fns.reduce((chain, fn) => chain.then(fn), Promise.resolve(initialValue));

  const fetchUserMock = async (id) => ({ id, name: "  Rishu  ", role: "dev" });
  const normalizeName = (u) => ({ ...u, name: u.name.trim().toUpperCase() }); // Sync!
  const attachTag = async (u) => `${u.name} (${u.role})`; // Async!

  // Note: Microtask resolves right after synchronous sections finish
  pipeAsync(fetchUserMock, normalizeName, attachTag)(42).then((res) => {
    console.log("[Async Demo] pipeAsync(42) resolved ->", res); // "RISHU (dev)"
  });
}

// ============================================================================
// CONCEPT 6: Validation, Error Boundaries & Native `pipe` Alternatives
// ============================================================================
// Guarding Composition Helpers:
//   - Validate `fns.every(fn => typeof fn === "function")` at setup time so a
//     mistaken non-function throws immediately when building the pipeline rather
//     than mid-execution!
//   - Note on TC39 Pipeline Operator (`|>`): JavaScript has an ongoing TC39
//     proposal for a native pipeline operator (`x |> trim |> toLower`), which
//     is not yet standardized in ECMAScript — so `pipe()`/`compose()` remain
//     the standard production pattern.

console.log("\n=== CONCEPT 6: Safe Validated `pipeSafe` ===");
{
  function pipeSafe(...fns) {
    if (!fns.every((fn) => typeof fn === "function")) {
      throw new TypeError("All pipeline stages must be functions");
    }
    return (initialValue) => fns.reduce((acc, fn) => fn(acc), initialValue);
  }

  try {
    pipeSafe((x) => x + 1, "not-a-function");
  } catch (err) {
    console.log("Early validation error:", err.name, "-", err.message);
  }
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a Text Analytics & Sanitizing Pipeline using `pipe`, curried
// helpers, and pure array transformations to convert raw user input into
// clean searchable tags.
//
// Concept Summary Table:
//   +------------------+----------------------------------------------------+
//   | Tool             | Purpose                                            |
//   +------------------+----------------------------------------------------+
//   | `compose(f, g)`  | Right-to-left `f(g(x))`                            |
//   | `pipe(f, g)`     | Left-to-right `g(f(x))`                            |
//   | `pipeMulti`      | Allows N args for the first pipeline stage         |
//   | `trace(label)`   | Logs intermediate pipeline values non-destructively|
//   | `pipeAsync`      | Chains sync + Promise-returning stages cleanly     |
//   +------------------+----------------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const pipe =
    (...fns) =>
    (x) =>
      fns.reduce((acc, fn) => fn(acc), x);

  const splitBy = (sep) => (str) => str.split(sep);
  const mapEach = (fn) => (arr) => arr.map(fn);
  const filterEach = (pred) => (arr) => arr.filter(pred);
  const unique = (arr) => [...new Set(arr)];
  const sortAlpha = (arr) => [...arr].sort();

  const extractCleanTags = pipe(
    (raw) => raw.toLowerCase(),
    splitBy(","),
    mapEach((s) => s.trim()),
    filterEach(Boolean),
    unique,
    sortAlpha
  );

  const messyTags = "  React, node, JS, react, , TypeScript, js ";
  console.log("Cleaned tags:", extractCleanTags(messyTags)); // ['js', 'node', 'react', 'typescript']
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Currying                      -> See 1.24-currying.js
//   2. Pure vs Impure Functions      -> See 1.17-pure-vs-impure-functions.js
//   3. Higher-Order Functions        -> See 1.15-higher-order-functions.js
//   4. Array map / filter / reduce   -> See 1.33-map-filter-reduce-find.js
//   5. Rest & Spread Operators       -> See 1.26-rest-and-spread-operators.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Given `inc = x => x + 1` and `dbl = x => x * 2`, what do `compose(dbl, inc)(3)`
//     and `pipe(dbl, inc)(3)` return respectively?
//     -> `compose(dbl, inc)(3)` = `dbl(inc(3))` = `8`;
//        `pipe(dbl, inc)(3)`    = `inc(dbl(3))` = `7`.
//
// Q2: Which Array method implements `pipe` vs `compose`?
//     -> `reduce` implements `pipe`; `reduceRight` implements `compose`.
//
// Q3: What does `pipe()(99)` return?
//     -> `99` (`reduce` returns `initialValue` when array is empty).
//
// Q4: Why must a `trace(label)` helper return `value` unchanged?
//     -> Because the return value of each stage becomes the input to the next stage!
//
// Q5: How does `pipeAsync` support both synchronous and `async` functions?
//     -> `Promise.resolve(init)` starts a Promise chain; `.then(fn)` automatically
//        wraps synchronous return values and unwraps returned Promises.
//
// Q6 (Coding): Write `composeRight = pipe` and build a pipeline that takes a
//     price, adds 18% tax, rounds to 2 decimals, and formats as `"Rs. <val>"`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const compose = (...fns) => (x) => fns.reduceRight((a, f) => f(a), x);
  const pipe = (...fns) => (x) => fns.reduce((a, f) => f(a), x);

  const inc = (x) => x + 1;
  const dbl = (x) => x * 2;
  console.log("Q1 compose(dbl, inc)(3):", compose(dbl, inc)(3)); // 8
  console.log("Q1 pipe(dbl, inc)(3)   :", pipe(dbl, inc)(3)); // 7

  const addTax = (pct) => (n) => n * (1 + pct / 100);
  const round2 = (n) => n.toFixed(2);
  const formatRs = (s) => `Rs. ${s}`;

  const formatFinalPrice = pipe(addTax(18), round2, formatRs);
  console.log("Q6 formatFinalPrice(250):", formatFinalPrice(250)); // "Rs. 295.00"
}
