/**
 * ============================================================================
 * 1.18 Anonymous Functions — Complete Deep Explanation
 * ============================================================================
 *
 * Anonymous functions appear everywhere in JavaScript: `.map()`, `setTimeout`,
 * event listeners, IIFEs, and arrow callbacks. Understanding how the parser,
 * ES6 `.name` inference, recursion, and memory references treat them prevents
 * subtle syntax, debugging, and memory-leak bugs.
 *
 * We will break this topic into 6 core concepts:
 *   1. What Is an Anonymous Function? (Classic & Arrow Forms)
 *   2. Parser Context Trap: Statement vs Expression (`SyntaxError` Rule)
 *   3. ES6 Function `.name` Inference Rules (When Is `.name` Empty vs Inferred?)
 *   4. Named Function Expressions (NFE) — Solving Recursion & Stack Traces
 *   5. Reference Identity Trap (Event Listeners & Memory Leaks)
 *   6. When to Prefer Anonymous vs Named Functions in Production
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.18-anonymous-functions.js
 */

// ============================================================================
// CONCEPT 1: What Is an Anonymous Function?
// ============================================================================
// An anonymous function is a function defined WITHOUT an explicit identifier
// between the `function` keyword and its parameter list `(...)` — or an arrow
// function, which has no inline identifier syntax of its own.
//
// Forms:
//   - Anonymous Function Expression: `function (a, b) { return a + b; }`
//   - Arrow Function (syntactically anonymous): `(a, b) => a + b`
//
// Contrast with Named Forms:
//   - Function Declaration:      `function add(a, b) { return a + b; }`
//   - Named Function Expression: `const fn = function add(a, b) { return a + b; };`
//
// Common Use Cases:
//   - Short inline callbacks: `arr.map(x => x * 2)`
//   - One-time wrappers / IIFEs: `(function () { ... })()`
//   - Dynamic function factories: `return (x) => x + offset`

console.log("=== CONCEPT 1: Anonymous Functions & Inline Callbacks ===");
{
  const multiply = function (a, b) {
    return a * b;
  };

  const squared = [1, 2, 3, 4].map(function (n) {
    return n * n;
  });

  console.log("multiply(3, 4):", multiply(3, 4));
  console.log("squared       :", squared);
}

// ============================================================================
// CONCEPT 2: Parser Context Trap — Statement vs Expression
// ============================================================================
// Why does writing `function () { return 1; }` on its own line fail with
// `SyntaxError: Function statements require a function name`?
//
// How the JS Parser Reads `function`:
//   - When a statement STARTS with the keyword `function`, the parser enters
//     **Function Declaration** mode — and declarations MUST have a name so
//     the engine can bind that identifier in scope during Creation Phase.
//   - Putting the `function` inside an **expression context** tells the parser
//     "this produces a value, don't bind a statement name":
//       * Assignment right-hand side: `const fn = function () {};`
//       * Grouping parentheses:       `(function () {})()`
//       * Function argument:          `arr.map(function () {})`
//       * Unary operator:             `void function () {}()` or `!function () {}()`
//
//   Parser Decision Flowchart:
//     Starts statement with `function`?
//       |-- YES --> Function Declaration (Name REQUIRED!)
//       +-- NO  --> Function Expression  (Name optional!)

console.log("\n=== CONCEPT 2: Statement vs Expression Context ===");
{
  try {
    // Parsing a standalone anonymous function statement fails immediately
    new Function("function () { return 1; }");
  } catch (err) {
    console.log("Standalone anonymous statement:", err.name, "-", err.message);
  }

  // Valid because grouping parens `( ... )` force Expression context:
  const value = (function () {
    return "Evaluated in expression context!";
  })();
  console.log("Grouped IIFE result:", value);
}

// ============================================================================
// CONCEPT 3: ES6 Function `.name` Inference Rules
// ============================================================================
// Before ES6, `const fn = function () {}` had `fn.name === ""`.
// Since ES2015 (ES6), the engine performs **Contextual Name Inference** when an
// anonymous function is created directly inside a binding or property:
//
//   +------------------------------------------+-----------------------+
//   | Expression                               | Resulting `.name`     |
//   +------------------------------------------+-----------------------+
//   | const greet = function () {}             | "greet"               |
//   | const arrow = () => {}                   | "arrow"               |
//   | const obj = { run: function () {} }      | "run"                 |
//   | function f(cb = () => {}) { cb.name }    | "cb" (default param!) |
//   | const arr = [function () {}]             | "" (NO inference)     |
//   | doWork(() => {})                         | "" (NO inference)     |
//   +------------------------------------------+-----------------------+
//
// Important Detail:
//   Name inference is purely a string property on the function object for
//   debugging/stack traces — it does NOT create a variable named `"greet"`
//   inside the function body for recursive calls!

console.log("\n=== CONCEPT 3: ES6 `.name` Inference Rules ===");
{
  const assigned = function () {};
  const arrowAssigned = () => {};
  const obj = { run: () => {} };
  const arr = [function () {}];

  function inspectArg(fn) {
    return fn.name;
  }

  console.log("assigned.name     :", JSON.stringify(assigned.name)); // "assigned"
  console.log("arrowAssigned.name:", JSON.stringify(arrowAssigned.name)); // "arrowAssigned"
  console.log("obj.run.name      :", JSON.stringify(obj.run.name)); // "run"
  console.log("arr[0].name       :", JSON.stringify(arr[0].name)); // ""
  console.log("inline arg .name  :", JSON.stringify(inspectArg(() => {}))); // ""
}

// ============================================================================
// CONCEPT 4: Named Function Expressions (NFE) — Recursion & Stack Traces
// ============================================================================
// Two major drawbacks of truly anonymous functions:
//   1. Harder Debugging: Inline anonymous callbacks appear as `<anonymous>` in
//      error stack traces (`at <anonymous>:1:12`), hiding intent in production logs.
//   2. Fragile Recursion: If `let fn = function(n) { return fn(n - 1); }` is
//      reassigned (`const copy = fn; fn = null;`), calling `copy(3)` crashes
//      because the inner `fn` now points to `null`! (And `arguments.callee` is
//      forbidden with `TypeError` in `"use strict"` mode.)
//
// Solution — Named Function Expression (NFE):
//   `let countdown = function tick(n) { ... tick(n - 1) ... };`
//
//   Two special rules of an NFE's inner name (`tick`):
//     1. `tick` is ONLY visible INSIDE the function body (NOT in outer scope!).
//     2. `tick` is an immutable binding inside the function — even if outer
//        `countdown` is set to `null`, `tick` still refers to the function!

console.log("\n=== CONCEPT 4: Named Function Expressions & Stack Traces ===");
{
  let countdown = function tick(n) {
    if (n <= 0) return ["done"];
    return [n, ...tick(n - 1)];
  };

  const runCountdown = countdown;
  countdown = null; // Outer variable cleared, yet `tick` inside stays intact!
  console.log("NFE recursion after outer = null:", runCountdown(3)); // [3, 2, 1, "done"]

  // Outer scope does NOT see `tick`:
  console.log("typeof tick in outer scope:", typeof tick); // "undefined"

  // Legacy `arguments.callee` fails in strict mode:
  (function () {
    "use strict";
    try {
      console.log(arguments.callee);
    } catch (err) {
      console.log("arguments.callee in strict:", err.name, "-", err.message);
    }
  })();

  // Stack trace visibility comparison
  try {
    [1].forEach(() => {
      throw new Error("Trace check");
    });
  } catch (err) {
    const firstFrame = err.stack.split("\n")[1]?.trim();
    console.log("Anonymous callback stack frame:", firstFrame);
  }
}

// ============================================================================
// CONCEPT 5: The Reference Identity Trap (Event Listeners & Memory Leaks)
// ============================================================================
// Every time JS evaluates an anonymous function expression `() => {}`, it
// allocates a BRAND-NEW function object in heap memory!
//
//   `() => {} === () => {}`  -->  `false`! (Two distinct objects in memory)
//
// Classic Real-World Bug:
//   ```js
//   bus.on("click", () => handleClick());
//   bus.off("click", () => handleClick()); // BUG: different function reference!
//   ```
//   The original listener stays registered forever, causing duplicate handler
//   executions and memory leaks in SPAs (React/DOM/EventEmitters).
//
// Fix: Store the reference in a variable (`const onClick = ...`) and pass the
// SAME reference to both `.on()` and `.off()`.

console.log("\n=== CONCEPT 5: Reference Identity & Listener Removal Trap ===");
{
  console.log("Two identical arrows equal?:", (() => {}) === (() => {})); // false

  function createBus() {
    const listeners = new Map();
    return {
      on(evt, fn) {
        if (!listeners.has(evt)) listeners.set(evt, new Set());
        listeners.get(evt).add(fn);
      },
      off(evt, fn) {
        listeners.get(evt)?.delete(fn);
      },
      count(evt) {
        return listeners.get(evt)?.size ?? 0;
      },
    };
  }

  const bus = createBus();
  bus.on("save", () => {});
  bus.off("save", () => {}); // Does NOT remove the listener!
  console.log("After removing fresh anonymous fn -> count:", bus.count("save")); // 1

  const onSave = () => {};
  bus.on("save", onSave);
  bus.off("save", onSave); // Exact same reference -> removed cleanly!
  console.log("After removing saved reference  -> count:", bus.count("save")); // 1 (only leaked one)
}

// ============================================================================
// CONCEPT 6: When to Use Anonymous vs Named Functions
// ============================================================================
//   Use Anonymous / Inline Arrow Functions when:
//     - The callback is 1-2 lines and immediately obvious (`nums.map(x => x * 2)`)
//     - Passing a one-off promise reaction (`.then(res => res.json())`)
//     - Assigning to a descriptive variable (`const parseUser = (raw) => ...`)
//       so ES6 infers `.name` automatically
//
//   Use Named Functions / Named Function Expressions when:
//     - The function is recursive
//     - You need to register AND later unregister it (event listeners / timers)
//     - The callback is complex (>5 lines) where a meaningful stack frame name
//       saves debugging time in production error monitoring (Sentry, Datadog).

console.log("\n=== CONCEPT 6: Clean Readable Stack Frames ===");
{
  function validatePrice(price) {
    if (price < 0) throw new RangeError("Negative price");
    return price;
  }

  try {
    [10, -5].map(validatePrice);
  } catch (err) {
    const frame = err.stack.split("\n")[1]?.trim();
    console.log("Named callback stack frame:", frame); // Shows `validatePrice`!
  }
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a small Retry Task Runner that demonstrates:
//   - A Named Function Expression (`attempt`) for safe internal recursion
//   - An anonymous arrow callback for task formatting
//   - Inspecting `.name` on both inferred and inline functions
//
// Concept Summary Table:
//   +----------------------------+-----------------------------------------+
//   | Pattern                    | Key Takeaway                            |
//   +----------------------------+-----------------------------------------+
//   | `(function(){})()`         | Parens switch parser to expression mode |
//   | `const f = () => {}`       | ES6 infers `f.name === "f"`             |
//   | `arr.map(() => {})`        | Inline callback has `.name === ""`      |
//   | `const f = function go(){}`| Safe inner recursion via `go`, not `f`  |
//   | `on(e, ref) / off(e, ref)` | Must share reference to unsubscribe     |
//   +----------------------------+-----------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function createRetrier(maxAttempts) {
    // Named Function Expression used internally so recursion doesn't rely on outer binding
    return function runWithRetry(taskFn, attempt = 1) {
      try {
        return { ok: true, attempt, value: taskFn(attempt) };
      } catch (err) {
        if (attempt >= maxAttempts) {
          return { ok: false, attempt, error: err.message };
        }
        return runWithRetry(taskFn, attempt + 1);
      }
    };
  }

  const retry3 = createRetrier(3);
  console.log("Retrier function .name:", retry3.name); // "runWithRetry"

  // Passing an inline anonymous callback that succeeds on attempt 2
  const outcome = retry3((attempt) => {
    if (attempt < 2) throw new Error("Transient failure");
    return "Success payload";
  });
  console.log("Retry outcome:", outcome);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Arrow vs Normal Functions -> See 1.19-arrow-functions-vs-normal-functions.js
//   2. IIFE Patterns & ASI Traps -> See 1.22-iife.js
//   3. Hoisting (Decl vs Expr)   -> See 1.11-hoisting.js
//   4. Recursion & Stack Frames  -> See 1.23-recursion.js
//   5. Callback Functions        -> See 1.14-callback-functions.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is `function() {}` on its own line a SyntaxError?
//     -> Starting a statement with `function` puts the parser in Function
//        Declaration mode, which requires a name.
//
// Q2: What is `const a = function b() {}; console.log(a.name, typeof b);`?
//     -> `"b"` and `"undefined"`! An explicit NFE name overrides variable name
//        inference, and `b` is only in scope inside the function body.
//
// Q3: Why does `emitter.off("data", () => {})` fail to remove an earlier
//     `emitter.on("data", () => {})`?
//     -> Each anonymous function literal creates a distinct object reference in memory.
//
// Q4: What does `arguments.callee` do in strict mode?
//     -> Throws `TypeError` (use a Named Function Expression instead).
//
// Q5: When does ES6 name inference produce `""`?
//     -> When an anonymous function is passed directly as a call argument or
//        placed directly in an array literal without a variable/property binding.
//
// Q6 (Coding): Write a Named Function Expression `flatten` assigned to `let fn`,
//     reassign `fn = null` after saving it to `const safeFlatten`, and verify it
//     still recursively flattens `[1, [2, [3]], 4]`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const a = function b() {};
  console.log("Q2 a.name:", a.name, "| typeof b:", typeof b); // "b", "undefined"

  let fn = function flatten(arr) {
    return arr.reduce(
      (acc, item) => acc.concat(Array.isArray(item) ? flatten(item) : item),
      []
    );
  };
  const safeFlatten = fn;
  fn = null;

  console.log("Q6 safeFlatten([1, [2, [3]], 4]):", safeFlatten([1, [2, [3]], 4]));
}
