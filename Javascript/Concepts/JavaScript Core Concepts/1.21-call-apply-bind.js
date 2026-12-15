/**
 * ============================================================================
 * 1.21 call(), apply(), bind() — Complete Deep Explanation
 * ============================================================================
 *
 * `call`, `apply`, and `bind` live on `Function.prototype`, meaning every
 * function in JavaScript inherits them. They are your tools for **Explicit
 * `this` Binding**, method borrowing, and partial application.
 *
 * We will break this topic into 6 core concepts:
 *   1. Comparing `call()`, `apply()`, and `bind()` (When & How Each Runs)
 *   2. How Explicit Binding Handles `null`, `undefined`, and Primitives
 *   3. Real-World Use Cases: Method Borrowing & Fixing Callback `this`
 *   4. Permanent Binding & Chained `.bind()` Behavior (Partial Application)
 *   5. Writing Production-Grade Polyfills: `myCall` and `myApply`
 *   6. Writing a Senior-Interview Polyfill: `myBind` (Supporting `new`!)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.21-call-apply-bind.js
 */

// ============================================================================
// CONCEPT 1: Comparing `call()`, `apply()`, and `bind()`
// ============================================================================
// All three set the `this` value of a regular (non-arrow) function explicitly,
// differing in **when they execute** and **how arguments are passed**:
//
//   +-----------+-------------------+----------------------+-------------------+
//   | Method    | Execution Timing  | Arguments Format     | Return Value      |
//   +-----------+-------------------+----------------------+-------------------+
//   | `call`    | Immediate         | Comma-separated list | Result of `fn`    |
//   |           | `fn.call(o, a, b)`| `(a, b, c)`          |                   |
//   +-----------+-------------------+----------------------+-------------------+
//   | `apply`   | Immediate         | Single Array /       | Result of `fn`    |
//   |           | `fn.apply(o,[a,b])`| array-like `[a, b]`  |                   |
//   +-----------+-------------------+----------------------+-------------------+
//   | `bind`    | Deferred (Lazy)   | Comma-separated      | A NEW permanently |
//   |           | `fn.bind(o, a)`   | preset args `(a)`    | bound function    |
//   +-----------+-------------------+----------------------+-------------------+
//
// Mnemonic:
//   **C**all = **C**omma-separated args
//   **A**pply = **A**rray of args
//   **B**ind = **B**uilds a new bound function for later

console.log("=== CONCEPT 1: call vs apply vs bind ===");
{
  function introduce(role, city) {
    return `${this.name} is a ${role} in ${city}.`;
  }

  const dev = { name: "Rishu" };

  console.log("call :", introduce.call(dev, "Frontend Eng", "Bengaluru"));
  console.log("apply:", introduce.apply(dev, ["Fullstack Eng", "Pune"]));

  const boundIntro = introduce.bind(dev, "Staff Eng"); // Pre-fills `this` + `role`
  console.log("bind :", boundIntro("Hyderabad")); // Supplies remaining `city`
}

// ============================================================================
// CONCEPT 2: What Happens When `thisArg` Is `null`, `undefined`, or Primitive?
// ============================================================================
// Subtle ECMAScript Spec Behavior:
//   - In **strict mode**: `thisArg` is passed EXACTLY as given (`null` stays
//     `null`, `42` stays primitive `42`).
//   - In **non-strict (sloppy) mode**:
//       * `null` or `undefined` is replaced with `globalThis`!
//       * Primitives (`42`, `"hi"`, `true`) are boxed into wrapper objects
//         (`new Number(42)`, `new String("hi")`).
//
// Also remember: Arrow functions ignore `thisArg` in `call`/`apply`/`bind`
// because their `this` is lexically locked!

console.log("\n=== CONCEPT 2: Strict vs Sloppy `thisArg` Coercion ===");
{
  function inspectSloppy() {
    return { type: typeof this, isGlobal: this === globalThis };
  }
  function inspectStrict() {
    "use strict";
    return { type: typeof this, value: this };
  }

  console.log("Sloppy .call(null):", inspectSloppy.call(null)); // isGlobal: true
  console.log("Strict .call(null):", inspectStrict.call(null)); // value: null
  console.log("Sloppy .call(42)  :", inspectSloppy.call(42)); // "object" (boxed Number)
  console.log("Strict .call(42)  :", inspectStrict.call(42)); // "number", 42
}

// ============================================================================
// CONCEPT 3: Real-World Use Cases — Method Borrowing & Event Handlers
// ============================================================================
// 1. Method Borrowing:
//    Borrowing built-in prototype methods for objects that don't inherit them:
//      - Array-like objects (`arguments`, DOM `NodeList`) lack `.reduce()` or
//        `.slice()`, yet have `.length` and numeric indices.
//      - Safe property check: `Object.prototype.hasOwnProperty.call(obj, key)`
//        works even on `Object.create(null)` dictionaries (which have no `.hasOwnProperty`)!
//
// 2. Preserving `this` in Callbacks:
//    `setTimeout(logger.flush.bind(logger), 100)` prevents implicit binding loss.
//
// 3. Spreading arrays into variadic functions (pre-ES6 `apply` idiom):
//    `Math.max.apply(null, scores)` (today we can also write `Math.max(...scores)`).

console.log("\n=== CONCEPT 3: Method Borrowing ===");
{
  function sumAll() {
    // Borrow Array.prototype.reduce for the array-like `arguments` object
    return Array.prototype.reduce.call(arguments, (acc, n) => acc + n, 0);
  }
  console.log("Borrowed reduce on arguments:", sumAll(10, 20, 30, 40)); // 100

  // Safe hasOwnProperty on null-prototype dictionary
  const dict = Object.create(null);
  dict.token = "abc";
  console.log("dict.hasOwnProperty:", dict.hasOwnProperty); // undefined
  console.log(
    "Borrowed Object.prototype.hasOwnProperty:",
    Object.prototype.hasOwnProperty.call(dict, "token")
  ); // true

  console.log("Math.max.apply:", Math.max.apply(null, [4, 19, 7, 2])); // 19
}

// ============================================================================
// CONCEPT 4: Chained `.bind()` & Partial Application
// ============================================================================
// Interview Puzzle: What happens if you call `.bind()` twice on the same function?
//   `const f1 = fn.bind(obj1, "a");`
//   `const f2 = f1.bind(obj2, "b");`
//
// Internal Reason:
//   `.bind()` returns a **Bound Function Exotic Object** whose `[[BoundThis]]`
//   is permanently fixed to `obj1`. Calling `.bind(obj2)` or `.call(obj2)` on
//   `f1` CANNOT overwrite `[[BoundThis]]` — **the FIRST `bind` always wins**!
//   HOWEVER, the arguments DO accumulate (`["a", "b"]` — partial application!).

console.log("\n=== CONCEPT 4: Chained `.bind()` & Partial Application ===");
{
  function formatTag(a, b) {
    return `${this.name} (${a}, ${b})`;
  }

  const boundOnce = formatTag.bind({ name: "First" }, "arg1");
  const boundTwice = boundOnce.bind({ name: "Second" }, "arg2");

  console.log("boundTwice():", boundTwice()); // "First (arg1, arg2)"
  console.log("boundOnce.call({ name: 'Third' }, 'x'):", boundOnce.call({ name: "Third" }, "x"));
  // "First (arg1, x)" -> `this` stays "First"!
}

// ============================================================================
// CONCEPT 5: Polyfilling `Function.prototype.myCall` & `myApply`
// ============================================================================
// How do we implement `.call()` ourselves without using `.call()` or `.apply()`?
//
// Core Trick — Leverage **Implicit Binding** temporarily!
//   1. If `context` is `null` or `undefined`, default to `globalThis`; otherwise
//      ensure it's an object via `Object(context)` (so primitives work too).
//   2. Create a unique `Symbol()` key so we never collide with any existing
//      property on `target`.
//   3. Attach `target[fnKey] = this` (`this` is the function being called!).
//   4. Invoke `target[fnKey](...args)` -> JS sets `this` inside `fn` to `target`!
//   5. Clean up `delete target[fnKey]` inside `finally` even if `fn` throws.

console.log("\n=== CONCEPT 5: Polyfills for myCall & myApply ===");
{
  Function.prototype.myCall = function (context, ...args) {
    if (typeof this !== "function") {
      throw new TypeError("myCall must be called on a function");
    }
    const target = context == null ? globalThis : Object(context);
    const fnKey = Symbol("tempFn");
    target[fnKey] = this;
    try {
      return target[fnKey](...args);
    } finally {
      delete target[fnKey];
    }
  };

  Function.prototype.myApply = function (context, argsArray = []) {
    if (argsArray != null && typeof argsArray[Symbol.iterator] !== "function") {
      throw new TypeError("CreateListFromArrayLike called on non-object");
    }
    return this.myCall(context, ...(argsArray || []));
  };

  function greet(greeting, punct) {
    return `${greeting}, ${this.user}${punct}`;
  }
  console.log("myCall :", greet.myCall({ user: "Asha" }, "Hello", "!"));
  console.log("myApply:", greet.myApply({ user: "Vikram" }, ["Hey", "?"]));

  delete Function.prototype.myCall;
  delete Function.prototype.myApply;
}

// ============================================================================
// CONCEPT 6: Polyfilling `Function.prototype.myBind` (Including `new` Support!)
// ============================================================================
// A junior implementation of `bind` just returns:
//   `(...laterArgs) => originalFn.apply(context, [...presetArgs, ...laterArgs])`
//
// Why does an arrow wrapper FAIL in senior interviews?
//   1. You CANNOT call `new BoundFn()` on an arrow function (`TypeError`).
//   2. Even with `function boundFn(...)`, if called as `new BoundFn()`, the
//      spec requires `new` to OVERRIDE `context` with the newly constructed
//      instance (`this instanceof boundFn`) AND preserve `originalFn.prototype`!
//
// Using `Object.create(originalFn.prototype)` links `boundFn.prototype` to
// `originalFn.prototype` without mutating the original prototype directly.

console.log("\n=== CONCEPT 6: Polyfill for myBind (With `new` Support) ===");
{
  Function.prototype.myBind = function (context, ...presetArgs) {
    if (typeof this !== "function") {
      throw new TypeError("myBind must be called on a function");
    }
    const originalFn = this;

    function boundFn(...laterArgs) {
      // If called with `new`, `this` is an instance of `boundFn`
      const isNewCall = this instanceof boundFn;
      return originalFn.apply(isNewCall ? this : context, [
        ...presetArgs,
        ...laterArgs,
      ]);
    }

    if (originalFn.prototype) {
      boundFn.prototype = Object.create(originalFn.prototype);
    }
    return boundFn;
  };

  function Point(x, y) {
    this.x = x;
    this.y = y;
  }
  Point.prototype.describe = function () {
    return `(${this.x}, ${this.y})`;
  };

  const BoundPoint = Point.myBind({ x: 999 }, 10);
  const p = new BoundPoint(20);
  console.log("new BoundPoint(20)  :", p.describe()); // "(10, 20)"
  console.log("p instanceof Point? :", p instanceof Point); // true

  delete Function.prototype.myBind;
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a reusable `DiscountEngine` demonstrating:
//   - `.bind()` for partial application (`tenPercentOff`)
//   - `.call()` for borrowing `applyDiscount` onto a plain third-party order
//   - `.apply()` for passing dynamic argument tuples
//
// Concept Summary Table:
//   +-------------+------------------------+---------------------------------+
//   | Technique   | Code Pattern           | Effect                          |
//   +-------------+------------------------+---------------------------------+
//   | Borrow      | `fn.call(plainObj, a)` | Runs `fn` with `this=plainObj`  |
//   | Array args  | `fn.apply(obj, tuple)` | Unpacks array into parameters   |
//   | Pre-bind    | `fn.bind(obj, preset)` | Locks `this` + leading args     |
//   | `new` + bind| `new BoundCtor(y)`     | `new` overrides bound `this`    |
//   +-------------+------------------------+---------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const pricingService = {
    currency: "INR",
    formatPrice(amount, discountPct, taxPct) {
      const discounted = amount * (1 - discountPct / 100);
      const finalAmt = (discounted * (1 + taxPct / 100)).toFixed(2);
      return `${this.currency} ${finalAmt}`;
    },
  };

  const usdOrder = { currency: "USD" };
  const argsTuple = [100, 10, 8];

  // 1. Borrow onto `usdOrder` via apply
  console.log("apply on USD order:", pricingService.formatPrice.apply(usdOrder, argsTuple));

  // 2. Partial application via bind (fixes `this` to INR & base amount 500)
  const calcFor500INR = pricingService.formatPrice.bind(pricingService, 500);
  console.log("bound 500 INR (20% off, 18% GST):", calcFor500INR(20, 18));

  // 3. Immediate single call via call
  console.log("call on EUR:", pricingService.formatPrice.call({ currency: "EUR" }, 200, 0, 20));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. The `this` Keyword            -> See 1.20-the-this-keyword.js
//   2. Arrow vs Normal Functions     -> See 1.19-arrow-functions-vs-normal-functions.js
//   3. Currying & Partial App        -> See 1.24-currying.js
//   4. Prototypes & `Object.create`  -> See 1.38-prototype.js, 1.39-prototypal-inheritance.js
//   5. Rest & Spread Operators       -> See 1.26-rest-and-spread-operators.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Which methods invoke the function immediately vs return a new function?
//     -> `call` and `apply` invoke immediately; `bind` returns a new function.
//
// Q2: What is the output of:
//     `function f() { console.log(this.x); } f.bind({ x: 1 }).bind({ x: 2 })();`
//     -> `1`! The first `.bind()` locks `[[BoundThis]]` permanently.
//
// Q3: Why do we use `Symbol()` instead of a string key like `context.__fn__` in a
//     `call` polyfill?
//     -> To avoid colliding with or overwriting a real `__fn__` property on `context`.
//
// Q4: What does `Array.prototype.slice.call("ABC")` return?
//     -> `["A", "B", "C"]` because strings have `.length` and indexed characters!
//
// Q5: Can `.call(obj)` change `this` inside an arrow function?
//     -> NO, `thisArg` is silently ignored for arrow functions.
//
// Q6 (Coding): Write a helper `invokeWithRetry(fn, thisArg, args, retries)` using
//     `.apply()` that retries a method with the proper `thisArg` up to `retries` times.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q4 Array.prototype.slice.call('ABC'):", Array.prototype.slice.call("ABC"));

  function invokeWithRetry(fn, thisArg, args, retries = 2) {
    let lastErr;
    for (let attempt = 1; attempt <= retries + 1; attempt++) {
      try {
        return fn.apply(thisArg, args);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  }

  const client = {
    attempts: 0,
    fetchItem(id) {
      this.attempts += 1;
      if (this.attempts < 2) throw new Error("Temporary glitch");
      return `Item-${id} (attempt ${this.attempts})`;
    },
  };
  console.log("Q6 invokeWithRetry:", invokeWithRetry(client.fetchItem, client, [99], 2));
}
