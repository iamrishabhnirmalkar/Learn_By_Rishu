/**
 * @Topic 1.14 Callback Functions
 * @Summary Synchronous vs asynchronous callbacks, error-first (Node) callbacks,
 *          inversion of control, and `this` binding pitfalls in callbacks.
 */

// ============================================================================
// Q1 (Conceptual): What is a Callback Function, and are all callbacks async?
// ============================================================================
// Explanation:
// A callback is simply a function passed as an argument to another function to be
// invoked later.
// Misconception: Callbacks are NOT always asynchronous!
// - Synchronous callbacks run immediately before the outer function returns
//   (e.g., `Array.prototype.map`, `filter`, `sort`, `forEach`).
// - Asynchronous callbacks are deferred to a queue and run later
//   (e.g., `setTimeout`, DOM events, `fs.readFile`).
console.log("--- Q1: Synchronous vs Asynchronous Callbacks ---");
{
  const nums = [1, 2, 3];
  console.log("Before sync callback");
  const doubled = nums.map((n) => {
    console.log("  Sync callback processing:", n);
    return n * 2;
  });
  console.log("After sync callback:", doubled);
}

// ============================================================================
// Q2 (Conceptual + Code): What is the Error-First Callback Convention (Node.js)?
// ============================================================================
// Explanation:
// Node.js standardized the `(err, data) => {}` callback signature:
// - First argument is reserved for an `Error` object (or `null`/`undefined` on success).
// - Second argument holds the successful result.
// Always `return` after handling `err` so execution doesn't fall through!
console.log("--- Q2: Error-First Callback Pattern ---");
{
  function divideAsyncStyle(a, b, callback) {
    if (b === 0) {
      return callback(new Error("Division by zero"), null);
    }
    return callback(null, a / b);
  }

  function handleResult(err, result) {
    if (err) {
      console.log("Callback received error:", err.message);
      return;
    }
    console.log("Callback received result:", result);
  }

  divideAsyncStyle(10, 2, handleResult);
  divideAsyncStyle(10, 0, handleResult);
}

// ============================================================================
// Q3 (Tricky Output): Losing `this` When Passing a Method as a Callback
// ============================================================================
// Explanation:
// Passing `user.greet` as a callback detaches the method from `user`, so `this`
// becomes `undefined` (in strict mode) or `globalThis` when invoked!
// Fix: wrap in an arrow function `() => user.greet()` or use `.bind(user)`.
console.log("--- Q3: `this` Loss in Callbacks ---");
{
  "use strict";
  const user = {
    name: "Rishu",
    greet() {
      return `Hi, I'm ${this?.name ?? "UNKNOWN"}`;
    },
  };

  function runCallback(cb) {
    return cb();
  }

  console.log("Detached method callback:", runCallback(user.greet)); // "Hi, I'm UNKNOWN"
  console.log("Bound method callback:", runCallback(user.greet.bind(user))); // "Hi, I'm Rishu"
  console.log("Arrow wrapper callback:", runCallback(() => user.greet())); // "Hi, I'm Rishu"
}

// ============================================================================
// Q4 (Conceptual): What is Inversion of Control (IoC) & Callback Hell?
// ============================================================================
// Explanation:
// 1. Callback Hell (Pyramid of Doom): Deeply nested callbacks make error handling,
//    control flow, and readability hard.
// 2. Inversion of Control: You hand your callback to a third-party utility and
//    trust it to call your callback once, on time, and with valid args — if it
//    calls it twice, never, or swallows errors, your app breaks. Promises fix IoC!
console.log("--- Q4: Guarding Against Multiple Callback Invocations ---");
{
  function makeSafeCallback(cb) {
    let called = false;
    return (...args) => {
      if (called) {
        console.log("Blocked duplicate callback invocation!");
        return;
      }
      called = true;
      return cb(...args);
    };
  }

  const unreliableVendor = (cb) => {
    cb("charged $50");
    cb("charged $50 again!"); // Buggy duplicate call
  };

  unreliableVendor(makeSafeCallback((msg) => console.log("Processed:", msg)));
}

// ============================================================================
// Q5 (Practical Coding): Implementing Custom `myForEach` and `myFilter` Callbacks
// ============================================================================
// Explanation:
// Demonstrating how built-in array methods invoke callbacks with `(element, index, array)`.
console.log("--- Q5: Custom Array Callback Runner ---");
{
  function myFilter(arr, predicate) {
    if (typeof predicate !== "function") {
      throw new TypeError("Predicate must be a function");
    }
    const result = [];
    for (let i = 0; i < arr.length; i++) {
      if (i in arr && predicate(arr[i], i, arr)) {
        result.push(arr[i]);
      }
    }
    return result;
  }

  const evens = myFilter([1, 2, 3, 4, 5, 6], (n) => n % 2 === 0);
  console.log("Filtered evens:", evens); // [2, 4, 6]
}
