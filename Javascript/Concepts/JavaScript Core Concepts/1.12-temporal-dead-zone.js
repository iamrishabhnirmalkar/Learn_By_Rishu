/**
 * ============================================================================
 * 1.12 Temporal Dead Zone (TDZ) — Complete Deep Explanation
 * ============================================================================
 *
 * The Temporal Dead Zone (TDZ) is one of the most misunderstood ES6 concepts.
 * Many developers know "`let` throws a ReferenceError before its declaration",
 * without realizing WHY it's called *Temporal* (time-based), why `typeof`
 * breaks inside it, or how it hides in default parameters.
 *
 * We will break this topic into 6 core concepts:
 *   1. What the Temporal Dead Zone (TDZ) Is (Scope Entry -> Declaration Line)
 *   2. Why the TDZ Exists (`const` Integrity & Catching Bugs Early)
 *   3. Temporal (Time-Based) vs Spatial (Line-Based) Boundaries
 *   4. The `typeof` Trap Inside TDZ (Undeclared vs TDZ ReferenceError)
 *   5. Hidden TDZ Traps: Default Parameters & Self-Referencing (`let x = x`)
 *   6. Class Declarations & `for` Loops in TDZ
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.12-temporal-dead-zone.js
 */

// ============================================================================
// CONCEPT 1: What the Temporal Dead Zone (TDZ) Is
// ============================================================================
// When execution enters ANY block or function containing `let`, `const`, or
// `class`, the engine allocates those bindings in memory during the Creation
// Phase, but leaves them **uninitialized**.
//
// Lifecycle Timeline of a `let` / `const` Variable:
//
//   {  <--- Scope entered: `myLet` allocated in memory (UNINITIALIZED)
//     |
//     |  ... Accessing or assigning `myLet` here throws ReferenceError!
//     |      THIS PERIOD IS THE TEMPORAL DEAD ZONE (TDZ)
//     |
//     let myLet = "ready";  <--- TDZ ENDS here (initialized!)
//     |
//     |  ... Safe to read/write `myLet`!
//   }
//
// Note: Even `let x;` (with no `= value`) initializes `x` to `undefined` when
// execution reaches that line — ending the TDZ at that line!

console.log("=== CONCEPT 1: Basic TDZ Lifecycle ===");
{
  try {
    console.log(status); // In TDZ!
  } catch (err) {
    console.log("Reading inside TDZ:", err.name, "-", err.message);
  }

  let status; // TDZ ends here -> initialized to `undefined`
  console.log("After `let status;`:", status); // undefined (no error!)
  status = "active";
  console.log("After assignment   :", status); // "active"
}

// ============================================================================
// CONCEPT 2: Why Does the TDZ Exist?
// ============================================================================
// Two primary language-design reasons:
//   1. **Guarantee `const` invariants**:
//      If `const PI = 3.14` initialized to `undefined` like `var` during the
//      Creation Phase, then `PI` would visibly hold `undefined` for part of its
//      life and later "change" to `3.14` — violating the promise of a constant!
//   2. **Fail fast on programming errors**:
//      Using a variable before declaring it is almost always a bug. Throwing
//      `ReferenceError` immediately exposes the bug instead of silently computing
//      with `undefined` (producing `NaN` or `"undefined..."` bugs).

console.log("\n=== CONCEPT 2: Protecting const Invariants ===");
{
  try {
    console.log(API_VERSION);
  } catch (err) {
    console.log("const cannot be observed as undefined:", err.name);
  }
  const API_VERSION = "v2";
  console.log("const API_VERSION:", API_VERSION);
}

// ============================================================================
// CONCEPT 3: Temporal (Time) vs Spatial (Code Position)
// ============================================================================
// Why is it called the **Temporal** (time-based) Dead Zone instead of the
// "Positional" Dead Zone?
//
// Look closely:
//   A function written *ABOVE* `let msg = "Hi"` in source code CAN read `msg`
//   without error — PROVIDED that the function is *CALLED* AFTER `let msg` has
//   executed in time!
//   Conversely, a function written *BELOW* `let msg` (Wait: if called before `let msg`
//   runs, e.g. from above) would hit TDZ! It depends on **WHEN** execution
//   accesses the variable, NOT *where* the reference appears in text.

console.log("\n=== CONCEPT 3: Temporal (Execution Time) Proof ===");
{
  // `readMsg` is lexically ABOVE `let msg`!
  const readMsg = () => msg;

  try {
    readMsg(); // Called BEFORE `let msg` executes -> TDZ ReferenceError!
  } catch (err) {
    console.log("Called before initialization:", err.name, "-", err.message);
  }

  let msg = "Initialized now!";
  // Same function, still physically above `let msg`, now succeeds in time!
  console.log("Called after initialization :", readMsg());
}

// ============================================================================
// CONCEPT 4: The `typeof` Trap Inside TDZ
// ============================================================================
// In ES5, `typeof someVar` was considered "completely safe" because it returned
// `"undefined"` even for undeclared variables!
//
// In ES6+, that is NO LONGER true inside a TDZ:
//   - `typeof trulyUndeclared` -> `"undefined"` (not declared anywhere in scope)
//   - `typeof tdzVar`          -> THROWS `ReferenceError`! (declared in this
//                                 scope, currently uninitialized in TDZ!)

console.log("\n=== CONCEPT 4: typeof Does NOT Protect Inside TDZ ===");
{
  console.log("typeof trulyUndeclared:", typeof trulyUndeclared); // "undefined"

  try {
    console.log(typeof tdzConst); // Throws ReferenceError!
  } catch (err) {
    console.log("typeof inside TDZ throws:", err.name, "-", err.message);
  }

  const tdzConst = 42;
  console.log("typeof after declaration:", typeof tdzConst); // "number"
}

// ============================================================================
// CONCEPT 5: Hidden TDZ Traps (Default Parameters & Self-Initialization)
// ============================================================================
// 5.1 Default Parameters Evaluate Left-to-Right:
//   Each parameter lives in its own TDZ until its default/argument evaluates!
//     - `function ok(a = 1, b = a + 2)`  -> works (`a` already initialized).
//     - `function bad(a = b, b = 1)`     -> `ReferenceError` (`b` still in TDZ!).
//     - `function self(a = a)`           -> `ReferenceError`!
//
// 5.2 Self-Referencing Initialization (`let x = x`):
//   Even if an outer `const x = "outer"` exists, writing `let x = x` inside
//   an inner block declares `x` in the inner block FIRST. The right-hand side `x`
//   resolves to the inner `x` (still in TDZ!) -> `ReferenceError`!

console.log("\n=== CONCEPT 5: Default Params & Self-Init TDZ Traps ===");
{
  function okOrder(a = 1, b = a + 2) {
    return a + b;
  }
  console.log("okOrder():", okOrder()); // 4

  function badOrder(a = b, b = 1) {
    return a + b;
  }
  try {
    badOrder();
  } catch (err) {
    console.log("Default param TDZ error:", err.name, "-", err.message);
  }

  const x = "outer";
  {
    try {
      // RHS `x` resolves to inner `x` in TDZ, NOT outer `"outer"`!
      let x = x; // eslint-disable-line no-use-before-define
      void x;
    } catch (err) {
      console.log("Self-referencing `let x = x`:", err.name, "-", err.message);
    }
  }
  console.log("Outer x untouched:", x);
}

// ============================================================================
// CONCEPT 6: Class Declarations & `switch` / `for` TDZ Edge Cases
// ============================================================================
// - `class` declarations obey the exact same TDZ rules as `let`!
// - In `for (let i = 0; i < 3; i++)`, the loop header's scope surrounds the
//   loop body, so `let i` inside the body shadows header `i` and starts in TDZ
//   until the inner `let i` executes.

console.log("\n=== CONCEPT 6: Class TDZ & Loop Body TDZ ===");
{
  const makeInstance = () => new Widget();
  try {
    makeInstance();
  } catch (err) {
    console.log("Class in TDZ:", err.name, "-", err.message);
  }

  class Widget {
    constructor() {
      this.ok = true;
    }
  }
  console.log("Class after declaration:", makeInstance());
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's write a clean Config Initialization Helper that avoids TDZ pitfalls:
//   - Left-to-right ordered default parameters (`port` before `url`)
//   - Avoiding circular self-references
//   - Safe deferred reader callback called only after initialization completes
//
// Concept Map:
//   +-----------------------------------+-------------------------------------+
//   | Code Element                      | TDZ Principle Applied               |
//   +-----------------------------------+-------------------------------------+
//   | `(host = "localhost", url = ...)` | Ordered left-to-right params        |
//   | `const readConfig = () => config` | Temporal safety: invoked after init |
//   | `const config = ...`              | Guarantees never observed undefined |
//   +-----------------------------------+-------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function buildEndpoint(host = "localhost", port = 3000, url = `http://${host}:${port}`) {
    return { host, port, url };
  }

  const getActiveConfig = () => activeConfig;
  const activeConfig = buildEndpoint("api.internal", 8080);

  console.log("Active config:", getActiveConfig());
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. var, let, and const             (See 1.02-var-let-and-const.js)
//   2. Scope: Global, Function, Block  (See 1.08-scope-global-function-block.js)
//   3. Scope Chain                     (See 1.10-scope-chain.js)
//   4. Hoisting                        (See 1.11-hoisting.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is TDZ called *Temporal* instead of *Spatial*?
//     -> It depends on execution TIME (when the code runs), not physical line
//        order in the file.
//
// Q2: Predict the output:
//       let a = 10;
//       {
//         console.log(typeof a);
//         let a = 20;
//       }
//     -> Throws `ReferenceError`! Inner `let a` creates a TDZ in the block, so
//        `typeof a` throws instead of returning `"number"` or `"undefined"`.
//
// Q3: What happens when calling `((x = y, y = 2) => x + y)()`?
//     -> Throws `ReferenceError: Cannot access 'y' before initialization`.
//
// Q4: Does `let x;` (with no `= value`) end the TDZ?
//     -> Yes! When execution reaches `let x;`, `x` is initialized to `undefined`.
//
// Q5: Predict whether `safeReader()` succeeds or throws below:
//       const safeReader = () => token;
//       const token = "XYZ-123";
//       console.log(safeReader());
//     -> Succeeds (`"XYZ-123"`) because `safeReader()` is *called* after `token`
//        is initialized.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  // Q2 verification
  let a = 10;
  void a;
  {
    try {
      console.log(typeof a);
    } catch (err) {
      console.log("Q2 typeof in inner TDZ:", err.name);
    }
    let a = 20;
    void a;
  }

  // Q5 verification
  const safeReader = () => token;
  const token = "XYZ-123";
  console.log("Q5 safeReader():", safeReader());
}
