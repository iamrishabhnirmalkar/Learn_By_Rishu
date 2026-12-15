/**
 * @Topic 1.12 Temporal Dead Zone (TDZ)
 * @Summary What TDZ is, why it exists, temporal vs spatial boundaries, `typeof` in TDZ,
 *          and TDZ in default parameters & destructuring.
 */

// ============================================================================
// Q1 (Conceptual): What is the Temporal Dead Zone (TDZ)?
// ============================================================================
// Explanation:
// The TDZ is the period between entering a scope (when `let`/`const`/`class`
// bindings are created in memory) and the execution reaching their actual
// declaration/initialization statement.
// Accessing the variable during the TDZ throws a `ReferenceError`.
// Why does it exist? To catch use-before-declaration bugs early and ensure
// `const` never visibly holds `undefined` before its true value.
console.log("--- Q1: Basic TDZ Behavior ---");
{
  try {
    console.log(myLet); // In TDZ!
  } catch (err) {
    console.log("Accessing let in TDZ:", err.name, "-", err.message);
  }
  let myLet = "Initialized now";
  console.log("After initialization:", myLet);
}

// ============================================================================
// Q2 (Tricky Output): `typeof` Does NOT Save You Inside the TDZ!
// ============================================================================
// Explanation:
// People expect `typeof` to safely return `"undefined"` for any non-ready variable.
// While `typeof undeclaredVar === "undefined"` is safe, `typeof tdzVar` THROWS
// a `ReferenceError` because `tdzVar` IS declared in that scope!
console.log("--- Q2: typeof Trap in TDZ ---");
{
  console.log("typeof trulyUndeclared:", typeof trulyUndeclared); // "undefined"

  try {
    console.log(typeof tdzVar); // ReferenceError!
  } catch (err) {
    console.log("typeof inside TDZ throws:", err.name, "-", err.message);
  }
  const tdzVar = 123;
}

// ============================================================================
// Q3 (Conceptual + Output): Why is it called *Temporal* (time) and not *Spatial*?
// ============================================================================
// Explanation:
// TDZ is based on EXECUTION TIME, not code position!
// A function defined *above* a `let` declaration can still read it safely as
// long as that function is *called* AFTER the `let` declaration has executed.
console.log("--- Q3: Temporal (Time-Based) Nature of TDZ ---");
{
  const readMessage = () => msg; // Defined ABOVE `let msg`

  try {
    readMessage(); // Called BEFORE `let msg` executes -> TDZ ReferenceError!
  } catch (err) {
    console.log("Called too early:", err.name, "-", err.message);
  }

  let msg = "Ready!";
  console.log("Called after initialization:", readMessage()); // "Ready!"
}

// ============================================================================
// Q4 (Tricky Output): TDZ in Function Default Parameters
// ============================================================================
// Explanation:
// Default parameters are evaluated left-to-right and each parameter is in TDZ
// until its own initialization completes!
// - `function f(a = b, b = 1)` -> ReferenceError (cannot access `b` before initialization).
// - `function f(a = a)` -> ReferenceError (self-referencing TDZ).
console.log("--- Q4: TDZ in Default Parameters ---");
{
  function validOrder(a = 1, b = a + 2) {
    return a + b;
  }
  console.log("validOrder():", validOrder()); // 4

  function badOrder(a = b, b = 1) {
    return a + b;
  }
  try {
    badOrder();
  } catch (err) {
    console.log("Default param TDZ error:", err.name, "-", err.message);
  }
}

// ============================================================================
// Q5 (Tricky Output): Self-Initialization TDZ (`let x = x`)
// ============================================================================
// Explanation:
// Even if an outer `x` exists, `let x = x` creates a new `x` in the inner scope.
// When evaluating the RHS `x`, JS resolves it to the inner `x` (which is still
// in TDZ!), throwing a `ReferenceError`.
console.log("--- Q5: Self-Referencing let/const in TDZ ---");
{
  const x = "outer";
  {
    try {
      // eslint-disable-next-line no-use-before-define
      let x = x;
    } catch (err) {
      console.log("Self-referencing `let x = x`:", err.name, "-", err.message);
    }
  }
  console.log("Outer x untouched:", x);
}
