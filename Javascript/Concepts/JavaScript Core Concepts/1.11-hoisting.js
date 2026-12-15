/**
 * ============================================================================
 * 1.11 Hoisting — Complete Deep Explanation
 * ============================================================================
 *
 * "Hoisting" is often taught inaccurately as "JavaScript physically moves
 * declarations to the top of the file." In reality, nothing moves — hoisting
 * is a direct consequence of how the JS engine runs every Execution Context in
 * two phases: Creation Phase and Execution Phase.
 *
 * We will break this topic into 6 core concepts:
 *   1. Hoisting Myth vs Reality (Creation Phase vs Execution Phase)
 *   2. How `var`, `let`, `const`, and `class` Hoist Differently
 *   3. Function Declarations vs Function Expressions vs Arrow Functions
 *   4. Precedence Rules: Function Declaration vs `var` & Duplicate Functions
 *   5. Function Parameters + Inner `var` Hoisting Puzzle
 *   6. Classic Outer/Inner `var` Shadowing Traps
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.11-hoisting.js
 */

// ============================================================================
// CONCEPT 1: Hoisting Myth vs Reality (Two-Phase Execution)
// ============================================================================
// When JavaScript enters ANY Execution Context (Global, Function, or Block),
// it executes in two conceptual phases:
//
//   Phase 1 — Creation (Memory Allocation) Phase:
//     Before executing line 1, the engine scans the scope for declarations and
//     registers every identifier in the Environment Record:
//       - `function foo() {}`  -> Created AND initialized to the function body.
//       - `var x`              -> Created AND initialized to `undefined`.
//       - `let y` / `const z`  -> Created, left UNINITIALIZED (in TDZ!).
//       - `class User {}`      -> Created, left UNINITIALIZED (in TDZ!).
//
//   Phase 2 — Execution Phase:
//     Code executes top-to-bottom line-by-line. Assignments (`x = 10`,
//     `y = 20`) finally populate the bindings.
//
// Notice: Your source code never physically moves! The Creation Phase simply
// allocates declarations before any statement runs.

console.log("=== CONCEPT 1: Creation Phase vs Execution Phase ===");
{
  console.log("1. var before line :", a); // undefined (allocated in Creation Phase)
  console.log("2. fn decl early   :", greet()); // Works! (fully initialized in Creation)

  var a = 10;
  function greet() {
    return "Hello from hoisted function declaration!";
  }

  console.log("3. var after line  :", a); // 10
}

// ============================================================================
// CONCEPT 2: Comparing `var`, `let`, `const`, `function`, and `class`
// ============================================================================
// Summary Table:
//   +----------------------+-----------+--------------------+------------------+
//   | Declaration Kind     | Hoisted?  | Creation Value     | Access Early?    |
//   +----------------------+-----------+--------------------+------------------+
//   | `function fn() {}`   | Yes       | Full function obj  | Callable!        |
//   | `var x`              | Yes       | `undefined`        | Returns undefined|
//   | `let x`              | Yes       | <uninitialized>    | ReferenceError   |
//   | `const x`            | Yes       | <uninitialized>    | ReferenceError   |
//   | `class X {}`         | Yes       | <uninitialized>    | ReferenceError   |
//   +----------------------+-----------+--------------------+------------------+
//
// Why `class` throws ReferenceError before its line:
//   Under the hood, ES6 `class` behaves like a `let` binding (not like a
//   `function` declaration), because `class Child extends Parent` may evaluate
//   dynamic expressions in `extends`!

console.log("\n=== CONCEPT 2: Class & let/const Hoisting (TDZ) ===");
{
  try {
    new User("Rishu");
  } catch (err) {
    console.log("Using class before declaration:", err.name, "-", err.message);
  }

  class User {
    constructor(name) {
      this.name = name;
    }
  }

  console.log("Using class after declaration :", new User("Rishu").name);
}

// ============================================================================
// CONCEPT 3: Function Declaration vs Function Expression vs Arrow Function
// ============================================================================
// Only **Function Declarations** (`function name() {}` as a statement) are
// fully initialized during the Creation Phase.
// Function Expressions (`var fn = function() {}` or `const fn = () => {}`)
// follow the hoisting rule of the VARIABLE (`var`, `let`, or `const`)!
//   - With `var expr = function() {}`: `expr` is `undefined` before that line,
//     so calling `expr()` tries to call `undefined()` -> `TypeError: expr is not a function`!
//   - With `const arrow = () => {}`: `arrow` is in TDZ -> `ReferenceError`!

console.log("\n=== CONCEPT 3: Function Declaration vs Expression ===");
{
  try {
    varExpr(); // `varExpr` is `undefined`, NOT a function!
  } catch (err) {
    console.log("Calling var function expr early :", err.name, "-", err.message);
  }
  var varExpr = function () {
    return "var expression";
  };

  try {
    constArrow(); // `constArrow` is in TDZ!
  } catch (err) {
    console.log("Calling const arrow expr early  :", err.name, "-", err.message);
  }
  const constArrow = () => "const arrow";

  console.log("After assignments:", varExpr(), "|", constArrow());
}

// ============================================================================
// CONCEPT 4: Precedence — Function Declaration vs `var` & Duplicate Functions
// ============================================================================
// Rule 1 (`function` vs `var` of same name):
//   During Creation Phase, function declarations win over `var` declarations
//   (a `var foo` does NOT overwrite an existing `function foo` binding to
//   `undefined`). However, during Execution Phase, `var foo = "str"` IS an
//   assignment and WILL overwrite `foo`!
//
// Rule 2 (Multiple `function` declarations with the same name):
//   Later function declarations overwrite earlier ones during the Creation Phase.

console.log("\n=== CONCEPT 4: Hoisting Precedence Puzzles ===");
{
  function sameNamePuzzle() {
    console.log("1. typeof foo (Creation winner):", typeof foo); // "function"!
    var foo = "now a string";
    console.log("2. typeof foo (After assign)   :", typeof foo); // "string"

    function foo() {
      return "I am foo";
    }
    console.log("3. typeof foo (Past fn decl)   :", typeof foo); // still "string"!
  }
  sameNamePuzzle();

  function duplicateFnPuzzle() {
    return pick();
    function pick() {
      return "First";
    }
    function pick() {
      return "Second (later declaration wins Creation Phase)";
    }
  }
  console.log("Duplicate fn result:", duplicateFnPuzzle());
}

// ============================================================================
// CONCEPT 5: Function Parameters + Inner `var` Hoisting Puzzle
// ============================================================================
// What happens when a function has parameter `x` AND `var x;` inside its body?
//   - Parameter `x` is already bound and initialized with the passed argument (`42`).
//   - `var x` without an initializer during Creation Phase sees `x` already exists
//     and does NOTHING (does NOT reset `x` to `undefined`)!
//   - Only when `var x = 100` executes in Phase 2 does `x` change to `100`.

console.log("\n=== CONCEPT 5: Parameter vs Inner var ===");
{
  function checkParam(x) {
    console.log("1. Initial param x      :", x); // 42
    var x;
    console.log("2. After `var x;`       :", x); // 42 (NOT undefined!)
    var x = 100;
    console.log("3. After `var x = 100;` :", x); // 100
  }

  checkParam(42);
}

// ============================================================================
// CONCEPT 6: Classic Outer/Inner `var` Shadowing Trap
// ============================================================================
// Look carefully at this famous interview question:
//   var x = 1;
//   function tricky() {
//     console.log(x);
//     var x = 2;
//   }
//   tricky();
//
// Output: `undefined` (NOT `1`!)
// Why? Because `var x` inside `tricky` is hoisted to the top of `tricky`'s
// Creation Phase as `undefined`, shadowing outer `x = 1`!

console.log("\n=== CONCEPT 6: Classic Outer/Inner var Trap ===");
{
  var x = 1;
  function tricky() {
    console.log("Inside tricky before `var x = 2`:", x); // undefined!
    var x = 2;
    console.log("Inside tricky after `var x = 2` :", x); // 2
  }
  tricky();
  console.log("Outer x untouched:", x); // 1
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// In clean real-world JavaScript, knowing hoisting helps us structure files
// purposefully (e.g., "stepdown rule": high-level entry point at the top, helper
// function declarations below) while avoiding `var` and expression-order bugs!
//
// Concept Map:
//   +----------------------------------+--------------------------------------+
//   | Pattern                          | Hoisting Principle                   |
//   +----------------------------------+--------------------------------------+
//   | Top-level `runPipeline()` call   | Uses hoisted function declarations   |
//   | `const CONFIG = ...` at top      | Initialized BEFORE helper calls run  |
//   | Helper `function formatTax()`    | Safely readable anywhere in module   |
//   +----------------------------------+--------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const TAX_RATE = 0.18; // Must be initialized BEFORE `computeInvoice` executes!

  // Clean "stepdown" organization enabled by hoisted function declarations:
  const summary = computeInvoice("Rishu", [200, 300]);
  console.log("Invoice summary:", summary);

  function computeInvoice(customer, lineAmounts) {
    const subtotal = sumAll(lineAmounts);
    const tax = calculateTax(subtotal);
    return { customer, subtotal, tax, total: subtotal + tax };
  }

  function sumAll(nums) {
    return nums.reduce((acc, n) => acc + n, 0);
  }

  function calculateTax(amount) {
    return Number((amount * TAX_RATE).toFixed(2));
  }
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. JavaScript Fundamentals (EC)    (See 1.01-javascript-fundamentals.js)
//   2. var, let, and const             (See 1.02-var-let-and-const.js)
//   3. Temporal Dead Zone (TDZ)        (See 1.12-temporal-dead-zone.js)
//   4. Anonymous & Arrow Functions     (See 1.18, 1.19)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Does JavaScript physically move declarations to the top of the file?
//     -> No; the engine scans and allocates declarations during the Creation
//        Phase before executing statements line-by-line.
//
// Q2: What error is thrown when calling `fn()` before `var fn = () => {}` vs
//     before `const fn = () => {}`?
//     -> `var fn` throws `TypeError` (`undefined` is not a function);
//        `const fn` throws `ReferenceError` (in TDZ).
//
// Q3: Predict the output:
//       function demo() {
//         console.log(typeof test);
//         var test = 1;
//         function test() {}
//       }
//     -> `"function"` (function declaration takes precedence over `var` in Creation).
//
// Q4: What does `function f(a) { console.log(a); var a; } f(7);` print?
//     -> `7` (duplicate `var a` without assignment does not reset parameter `a`).
//
// Q5: Predict the output of:
//       var b = 10;
//       function f() {
//         b = 20;
//         return;
//         function b() {}
//       }
//       f();
//       console.log(b);
//     -> `10`!! Tricky! `function b() {}` hoists a LOCAL `b` inside `f`, so
//        `b = 20` mutates the LOCAL `b` (overwriting the local function), leaving
//        outer `b = 10` completely untouched!

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  // Q3 verification
  (function q3() {
    console.log("Q3 typeof test:", typeof test);
    var test = 1;
    function test() {}
    void test;
  })();

  // Q5 verification
  var b = 10;
  function q5() {
    b = 20; // Modifies hoisted local `function b`!
    return;
    function b() {}
  }
  q5();
  console.log("Q5 outer b remains:", b); // 10!
}
