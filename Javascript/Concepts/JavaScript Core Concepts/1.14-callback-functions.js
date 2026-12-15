/**
 * ============================================================================
 * 1.14 Callback Functions — Complete Deep Explanation
 * ============================================================================
 *
 * Callbacks are the foundational mechanism for customizing behavior and
 * handling asynchronous work in JavaScript. Understanding sync vs async
 * callbacks, `this` detachment, Node.js error-first conventions, and Inversion
 * of Control explains *why* Promises and async/await were invented.
 *
 * We will break this topic into 6 core concepts:
 *   1. What a Callback Function Is (Functions as Arguments)
 *   2. Synchronous vs Asynchronous Callbacks (Debunking the "Async" Myth)
 *   3. Node.js Error-First Callback Convention `(err, data)`
 *   4. The `this` Binding Loss Trap When Passing Methods as Callbacks
 *   5. Inversion of Control (IoC) & Callback Hell (Why Promises Exist)
 *   6. How Built-in Array Methods Invoke Callbacks (`myForEach`, `myFilter`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.14-callback-functions.js
 */

// ============================================================================
// CONCEPT 1: What a Callback Function Is
// ============================================================================
// Because functions in JavaScript are **First-Class Citizens** (values just like
// numbers or objects), you can pass a function as an argument into another
// function so that the receiving function can "call it back" later.
//
// Vocabulary:
//   - **Callback Function**: The function passed IN as an argument.
//   - **Higher-Order Function (HOF)**: The outer function that accepts/calls it.

console.log("=== CONCEPT 1: Passing Functions as Callbacks ===");
{
  function processUserInput(name, formatterCallback) {
    const clean = name.trim();
    return formatterCallback(clean);
  }

  const shout = (s) => s.toUpperCase() + "!";
  console.log(processUserInput("  rishu  ", shout));
  console.log(processUserInput("  asha  ", (s) => `Hello, ${s}`));
}

// ============================================================================
// CONCEPT 2: Synchronous vs Asynchronous Callbacks
// ============================================================================
// Huge Misconception: "Callbacks are always asynchronous."
// FALSE! Whether a callback runs synchronously or asynchronously depends
// completely on the function that RECEIVES it:
//
//   +-------------------------+----------------------------------------------+
//   | Category                | Examples                                     |
//   +-------------------------+----------------------------------------------+
//   | Synchronous Callbacks   | `arr.map()`, `arr.filter()`, `arr.sort()`,   |
//   | (Run immediately on     | `arr.forEach()`, `str.replace(re, fn)`       |
//   |  current Call Stack)    |                                              |
//   +-------------------------+----------------------------------------------+
//   | Asynchronous Callbacks  | `setTimeout(cb, ms)`, `fs.readFile(p, cb)`,  |
//   | (Deferred via queues &  | DOM `addEventListener`, `process.nextTick`   |
//   |  Event Loop)            |                                              |
//   +-------------------------+----------------------------------------------+

console.log("\n=== CONCEPT 2: Synchronous Callback Execution Order ===");
{
  const nums = [1, 2, 3];
  console.log("1. Before map");
  const doubled = nums.map((n) => {
    console.log("2. Inside sync map callback for:", n);
    return n * 2;
  });
  console.log("3. After map ->", doubled);
}

// ============================================================================
// CONCEPT 3: Node.js Error-First Callback Convention `(err, result)`
// ============================================================================
// Before Promises, Node.js standardized the **Error-First** (errback) pattern:
//   `callback(err, data)`
// Rules of Error-First Callbacks:
//   1. The 1st parameter is ALWAYS reserved for an `Error` (or `null` on success).
//   2. The 2nd parameter holds the success payload.
//   3. Always `return` inside `if (err) { ... return; }` so execution doesn't
//      accidentally fall through to the success branch!

console.log("\n=== CONCEPT 3: Error-First Callback Pattern ===");
{
  function safeDivide(a, b, callback) {
    if (typeof a !== "number" || typeof b !== "number") {
      return callback(new TypeError("Inputs must be numbers"), null);
    }
    if (b === 0) {
      return callback(new RangeError("Division by zero"), null);
    }
    return callback(null, a / b);
  }

  function handleDivision(err, result) {
    if (err) {
      console.log("Handled error:", err.name, "-", err.message);
      return;
    }
    console.log("Handled result:", result);
  }

  safeDivide(20, 4, handleDivision);
  safeDivide(20, 0, handleDivision);
}

// ============================================================================
// CONCEPT 4: The `this` Binding Loss Trap in Callbacks
// ============================================================================
// Passing `user.greet` directly as a callback DETACHES the method from `user`!
// Remember: `this` is determined at the CALL SITE (`cb()` instead of `user.greet()`),
// so inside `cb()`, `this` becomes `undefined` (strict mode) or `globalThis`!
//
// Two Clean Fixes:
//   1. `.bind(user)`: `run(user.greet.bind(user))`
//   2. Arrow wrapper: `run(() => user.greet())` (calls `user.greet()` with `user`!)

console.log("\n=== CONCEPT 4: Losing & Preserving `this` in Callbacks ===");
{
  "use strict";
  const user = {
    name: "Rishu",
    greet() {
      return `Hi, I'm ${this?.name ?? "LOST_THIS"}`;
    },
  };

  function runCallback(cb) {
    return cb(); // Detached call!
  }

  console.log("Detached `user.greet` :", runCallback(user.greet)); // LOST_THIS
  console.log("Fixed with .bind(user):", runCallback(user.greet.bind(user))); // Rishu
  console.log("Fixed with arrow wrap :", runCallback(() => user.greet())); // Rishu
}

// ============================================================================
// CONCEPT 5: Inversion of Control (IoC) & Callback Hell
// ============================================================================
// 5.1 Callback Hell (Pyramid of Doom):
//   Nesting async step -> step -> step creates deeply indented code with
//   duplicated error checks and fragile control flow.
//
// 5.2 Inversion of Control (The Deeper Problem!):
//   When you pass your callback `chargeCard` to a third-party payment SDK, you
//   surrender control! What if that SDK:
//     - Calls your callback TWICE (double-charging the user)?
//     - Calls your callback ZERO times (hangs forever)?
//     - Calls it synchronously sometimes and asynchronously other times ("Zalgo")?
//   This trust problem is why **Promises** were created — a Promise can only
//   settle ONCE (fulfilled or rejected), giving control back to the caller!

console.log("\n=== CONCEPT 5: Guarding Against Inversion of Control ===");
{
  function onceCallback(cb) {
    let called = false;
    return (...args) => {
      if (called) {
        console.log("Guard blocked duplicate callback invocation!");
        return;
      }
      called = true;
      return cb(...args);
    };
  }

  function buggyThirdPartySDK(onComplete) {
    onComplete(null, "Payment $50");
    onComplete(null, "Payment $50"); // Buggy duplicate invocation!
  }

  buggyThirdPartySDK(
    onceCallback((err, msg) => {
      if (err) return;
      console.log("Safely processed:", msg);
    })
  );
}

// ============================================================================
// CONCEPT 6: Building Custom Array Callbacks (`myFilter` & `myForEach`)
// ============================================================================
// Built-in array methods like `filter` and `forEach` follow a standard
// callback contract: `callback(element, index, array)` and skip sparse array
// holes (`if (i in arr)`). Writing one yourself reveals how callbacks work!

console.log("\n=== CONCEPT 6: Implementing Custom `myFilter` ===");
{
  function myFilter(arr, predicate) {
    if (typeof predicate !== "function") {
      throw new TypeError(`${predicate} is not a function`);
    }
    const output = [];
    for (let i = 0; i < arr.length; i++) {
      if (i in arr && predicate(arr[i], i, arr)) {
        output.push(arr[i]);
      }
    }
    return output;
  }

  const evens = myFilter([1, 2, 3, 4, 5, 6], (n) => n % 2 === 0);
  console.log("myFilter evens:", evens); // [2, 4, 6]
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a small Step Runner that coordinates synchronous validation +
// error-first callbacks while guarding against duplicate invocations and
// preserving object `this` binding:
//
// Concept Map:
//   +-----------------------------------+-------------------------------------+
//   | Feature                           | Callback Concept Applied            |
//   +-----------------------------------+-------------------------------------+
//   | `(err, order) => ...`             | Node error-first convention         |
//   | `guardOnce(handler)`              | Protects against IoC double-calls   |
//   | `() => auditService.record(...)`  | Arrow wrapper preserves `this`      |
//   +-----------------------------------+-------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const auditService = {
    tag: "[AUDIT]",
    record(msg) {
      return `${this.tag} ${msg}`;
    },
  };

  function validateOrder(order, done) {
    let finished = false;
    const safeDone = (err, data) => {
      if (finished) return;
      finished = true;
      done(err, data);
    };

    if (!order || order.total <= 0) {
      return safeDone(new Error("Order total must be > 0"), null);
    }
    return safeDone(null, { ...order, status: "VALIDATED" });
  }

  function onOrderValidated(err, validated) {
    if (err) {
      console.log(auditService.record(`FAILED: ${err.message}`));
      return;
    }
    console.log(auditService.record(`OK: Order #${validated.id} -> ${validated.status}`));
  }

  validateOrder({ id: 101, total: 250 }, onOrderValidated);
  validateOrder({ id: 102, total: 0 }, onOrderValidated);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Higher-Order Functions          (See 1.15-higher-order-functions.js)
//   2. First-Class Functions           (See 1.16-first-class-functions.js)
//   3. The `this` Keyword              (See 1.20-the-this-keyword.js)
//   4. Callbacks & Callback Hell       (See ../JavaScript Asynchronous Programming/2.03-callbacks-callback-hell-and-promise-hell.js)
//   5. Promises & Chaining             (See ../JavaScript Asynchronous Programming/2.04-promises-states-and-chaining.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Are all callback functions asynchronous? Give one sync and one async example.
//     -> No! `arr.map(cb)` is synchronous; `setTimeout(cb, 0)` is asynchronous.
//
// Q2: In Node's error-first convention, what should the 1st argument be on success?
//     -> `null` (or `undefined`).
//
// Q3: Why does `setTimeout(user.greet, 0)` lose `user` as `this`?
//     -> Passing `user.greet` passes a raw function reference without `user`
//        attached; when invoked later, it runs as a plain call.
//
// Q4: What is Inversion of Control (IoC) in callbacks, and what solves it?
//     -> Handing execution trust (call count, timing, errors) to another function.
//        Promises solve it via guaranteed single settlement.
//
// Q5: Practical Coding — Implement `myMap(arr, transform)` invoking
//     `transform(element, index, arr)`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function myMap(arr, transform) {
    if (typeof transform !== "function") {
      throw new TypeError("transform must be a function");
    }
    const result = new Array(arr.length);
    for (let i = 0; i < arr.length; i++) {
      if (i in arr) {
        result[i] = transform(arr[i], i, arr);
      }
    }
    return result;
  }

  console.log("Q5 myMap:", myMap([10, 20, 30], (v, idx) => `${idx}:${v * 2}`));
}
