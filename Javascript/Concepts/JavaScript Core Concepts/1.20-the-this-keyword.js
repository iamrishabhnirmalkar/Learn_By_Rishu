/**
 * ============================================================================
 * 1.20 The `this` Keyword — Complete Deep Explanation
 * ============================================================================
 *
 * `this` is one of the most misunderstood features in JavaScript because developers
 * coming from Java/C++ expect `this` to mean "the class/object where the method
 * is written". In JavaScript, `this` is usually determined at CALL TIME!
 *
 * We will break this topic into 6 core concepts:
 *   1. Mental Model: `this` Is Determined at the Call-Site (Not Definition Site)
 *   2. The 4 Binding Rules (Default, Implicit, Explicit, `new`)
 *   3. Binding Precedence Battle (`new` > Explicit > Implicit > Default)
 *   4. Implicit Binding Loss Traps (Callbacks, Detached Methods, Comma Operator)
 *   5. Top-Level `this` Across Environments (Browser, Node CJS, ES Modules, Strict)
 *   6. Arrow Functions & Lexical `this` (Plus Mixed Regular/Arrow Puzzles)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.20-the-this-keyword.js
 */

// ============================================================================
// CONCEPT 1: Mental Model — Call-Site vs Definition Site
// ============================================================================
// Every Execution Context created when a normal function is invoked receives a
// `this` binding. Unlike lexical scope (which is frozen at author/write time),
// `this` for a regular function is **dynamic**: it depends on HOW the function
// is called at the **call-site**.
//
// Analogy:
//   Think of `this` like the English pronoun "I" or "here".
//   The word "here" doesn't have a fixed GPS coordinate printed in the
//   dictionary — its meaning depends on *where the speaker is standing when they
//   say it* (the call-site)!
//
// Exception:
//   Arrow functions do NOT have their own `this` — they resolve `this` via
//   lexical scope (like a normal variable) from the enclosing non-arrow context.

console.log("=== CONCEPT 1: Same Function, Different Call-Sites ===");
{
  function identify() {
    return `I am ${this?.name ?? "nobody"}`;
  }

  const alice = { name: "Alice", identify };
  const bob = { name: "Bob", identify };

  // Exact same function reference, different call-sites -> different `this`!
  console.log("alice.identify():", alice.identify()); // "I am Alice"
  console.log("bob.identify()  :", bob.identify()); // "I am Bob"
}

// ============================================================================
// CONCEPT 2: The 4 Binding Rules for Regular Functions
// ============================================================================
// To figure out `this` for ANY normal function call, inspect the call-site and
// apply these 4 rules:
//
//   Rule 1 — Default Binding (Standalone call: `fn()`):
//     - Non-strict (sloppy) mode: `this` defaults to `globalThis` (`window` in
//       browsers, `global` in Node.js).
//     - Strict mode (`"use strict"` / ES Modules / inside `class`): `this` is
//       `undefined`! (Prevents accidental global object mutations.)
//
//   Rule 2 — Implicit Binding (Method call: `obj.fn()`):
//     - When a function is called as a property on an object, `this` is bound
//       to the **immediate object to the left of the dot** (`obj`).
//     - Chained dots `a.b.fn()` -> `this` is `b`, NOT `a`!
//
//   Rule 3 — Explicit Binding (`fn.call(obj)`, `fn.apply(obj)`, `fn.bind(obj)`):
//     - You explicitly force `this` to be `obj`.
//     - Note: In non-strict mode, passing `null`/`undefined` falls back to
//       `globalThis`, and passing primitives (`42`) boxes them (`new Number(42)`).
//       In strict mode, `null`, `undefined`, and primitives pass through as-is!
//
//   Rule 4 — `new` Binding (Constructor call: `new Fn()`):
//     - Calling a function with `new` performs 4 steps:
//         1. Creates a brand-new empty object `{}`
//         2. Links `obj.[[Prototype]] = Fn.prototype`
//         3. Calls `Fn` with `this` bound to that brand-new object
//         4. Implicitly returns `this` (unless `Fn` explicitly returns another object!)

console.log("\n=== CONCEPT 2: The 4 Binding Rules Demonstrated ===");
{
  function showTag(ruleName) {
    return `${ruleName} -> ${this?.tag ?? "undefined/no-tag"}`;
  }

  const obj = { tag: "ImplicitObj", showTag };
  const explicitTarget = { tag: "ExplicitObj" };

  // 1. Default Binding (strict mode)
  function strictCall() {
    "use strict";
    return showTag.call(this, "1. Default (strict)");
  }
  console.log(strictCall()); // undefined/no-tag

  // 2. Implicit Binding (immediate object left of the dot)
  console.log(obj.showTag("2. Implicit"));

  const nested = {
    tag: "Outer",
    inner: { tag: "Inner", showTag },
  };
  console.log(nested.inner.showTag("2b. Chained dot (immediate left)")); // Inner

  // 3. Explicit Binding
  console.log(showTag.call(explicitTarget, "3. Explicit .call()"));

  // 4. `new` Binding
  function TagMaker(tag) {
    this.tag = tag;
  }
  const instance = new TagMaker("NewInstance");
  console.log("4. new Binding ->", instance.tag);
}

// ============================================================================
// CONCEPT 3: Binding Precedence Order (Which Rule Wins?)
// ============================================================================
// What if multiple rules apply at the same call-site? Here is the exact
// priority order from HIGHEST to LOWEST:
//
//   1. `new` Binding          (HIGHEST)  -> `new BoundFn()`
//   2. Explicit Binding                  -> `obj.fn.call(other)` / `bind`
//   3. Implicit Binding                  -> `obj.fn()`
//   4. Default Binding        (LOWEST)   -> `fn()`
//
// Classic Interview Battle — `new` vs `bind()`:
//   Even if `BoundPerson = Person.bind(obj)` permanently locks `this` to `obj`
//   for normal calls, calling `new BoundPerson("Bob")` OVERRIDES `bind()` and
//   creates a brand-new instance as `this` (while still forwarding bound args)!
//
// Also: Explicit beats Implicit: `obj.fn.call(otherObj)` sets `this` to `otherObj`.

console.log("\n=== CONCEPT 3: Precedence (`new` > Explicit > Implicit > Default) ===");
{
  function Person(name) {
    this.name = name;
  }

  const obj = { name: "OriginalObj" };
  const BoundPerson = Person.bind(obj);

  // Calling BoundPerson normally uses Explicit (`bind`) -> mutates `obj.name`
  BoundPerson("Alice");
  console.log("After BoundPerson('Alice'), obj.name:", obj.name); // "Alice"

  // Calling with `new` overrides `bind`!
  const instance = new BoundPerson("Bob");
  console.log("new BoundPerson('Bob').name :", instance.name); // "Bob"
  console.log("obj.name remains untouched  :", obj.name); // still "Alice"
}

// ============================================================================
// CONCEPT 4: Implicit Binding Loss Traps
// ============================================================================
// The #1 bug with `this` in real applications is **losing Implicit Binding**.
// Look closely at the call-site — NOT how the function was originally defined:
//
//   Trap 1 — Detached Method Assignment:
//     `const fn = user.getName; fn();`
//     At the call-site `fn()`, there is NO `user.` before `fn`! So JavaScript
//     falls back to **Default Binding** (`undefined` or `globalThis`).
//
//   Trap 2 — Passing a Method as a Callback:
//     `setTimeout(user.getName, 10)` or `[1].forEach(obj.log)`
//     Passing `user.getName` evaluates to the bare function reference (same as
//     `const cb = user.getName`), so when the timer calls `cb()`, `user` is gone!
//
//   Trap 3 — Comma / Parenthesized Expression:
//     `(0, user.getName)()` evaluates to a plain function value, stripping `user`!
//
//   Fixes:
//     1. `.bind(user)`: `setTimeout(user.getName.bind(user), 10)`
//     2. Arrow wrapper: `setTimeout(() => user.getName(), 10)`

console.log("\n=== CONCEPT 4: Implicit Binding Loss Traps ===");
{
  const service = {
    id: 42,
    getId() {
      "use strict";
      return this?.id;
    },
  };

  const detached = service.getId;
  console.log("service.getId()      :", service.getId()); // 42
  console.log("detached()           :", detached()); // undefined (lost `this`)
  console.log("(0, service.getId)():", (0, service.getId)()); // undefined

  // Fix with wrapper or bind
  const safeBound = service.getId.bind(service);
  console.log("safeBound()          :", safeBound()); // 42
}

// ============================================================================
// CONCEPT 5: Top-Level `this` Across Environments & Modes
// ============================================================================
// What is `this` at the top level of a file or standalone function?
//
//   +------------------------------------------+-------------------------------+
//   | Context / Environment                    | Value of `this`               |
//   +------------------------------------------+-------------------------------+
//   | Browser classic <script> top-level       | `window` (globalThis)         |
//   | ES Module (`import`/`export`) top-level  | `undefined`                   |
//   | Node.js CommonJS file top-level          | `module.exports` (`{}`)       |
//   | Sloppy standalone function `fn()`        | `globalThis`                  |
//   | Strict standalone function `fn()`        | `undefined`                   |
//   +------------------------------------------+-------------------------------+
//
// Why is Node CommonJS top-level `this === module.exports`?
//   Node wraps every CommonJS file inside `(function(exports, require, module,
//   __filename, __dirname) { ... })` and invokes it with `.call(module.exports, ...)`!

console.log("\n=== CONCEPT 5: Environment & Strict/Sloppy Differences ===");
{
  function sloppyStandalone() {
    return this === globalThis;
  }
  function strictStandalone() {
    "use strict";
    return this;
  }

  console.log("Sloppy standalone `this === globalThis`:", sloppyStandalone()); // true
  console.log("Strict standalone `this`               :", strictStandalone()); // undefined
  console.log("Node CJS top-level `this === exports`? :", module.exports !== undefined);
}

// ============================================================================
// CONCEPT 6: Arrow Functions & Mixed Regular/Arrow Puzzles
// ============================================================================
// Arrow functions bypass ALL 4 dynamic binding rules!
// When an arrow function reads `this`, it walks up the lexical scope chain until
// it finds the nearest enclosing regular function (or top-level scope) and uses
// THAT scope's `this`.
//
// Diagram — Nested Arrow Inside Method:
//   obj.loadData()  <-- Normal method: `this` is `obj`
//     └── items.map(x => this.prefix + x)  <-- Arrow inherits `loadData`'s `this` (`obj`)!
//
// Diagram — Arrow Directly as Object Method:
//   outer scope (`this` = module/global)
//     └── obj = { prefix: "X", fn: () => this.prefix } <-- Arrow captures OUTER `this`, NOT `obj`!

console.log("\n=== CONCEPT 6: Mixed Regular vs Arrow `this` Puzzle ===");
{
  const shape = {
    radius: 10,
    diameter() {
      return this.radius * 2;
    },
    perimeter: () => 2 * Math.PI * (this?.radius ?? 0),
    describeNested() {
      const innerArrow = () => `radius=${this.radius}`;
      return innerArrow();
    },
  };

  console.log("shape.diameter()      :", shape.diameter()); // 20
  console.log("shape.perimeter()     :", shape.perimeter()); // 0 (outer `this`, not `shape`)
  console.log("shape.describeNested():", shape.describeNested()); // "radius=10"
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's trace a `Logger` constructor + method + callback scenario showing all 4
// binding rules plus lexical arrow capture working together cleanly.
//
// Concept Summary Table:
//   +-------------------+-----------------------------+--------------------------+
//   | Call Pattern      | Rule Applied                | Resulting `this`         |
//   +-------------------+-----------------------------+--------------------------+
//   | `new Logger("A")` | `new` binding               | New Logger instance      |
//   | `logger.log("hi")`| Implicit binding            | `logger`                 |
//   | `fn.call(other)`  | Explicit binding            | `other`                  |
//   | `detached()`      | Default binding (strict)    | `undefined`              |
//   | `() => this.tag`  | Lexical arrow binding       | Enclosing scope's `this` |
//   +-------------------+-----------------------------+--------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  "use strict";
  function Logger(prefix) {
    this.prefix = prefix;
  }

  Logger.prototype.formatBatch = function (messages) {
    // Implicit binding sets `this` to the Logger instance;
    // Arrow inside `.map()` captures that `this` lexically!
    return messages.map((msg) => `[${this.prefix}] ${msg}`);
  };

  const apiLogger = new Logger("API");
  console.log("1. new + method + arrow:", apiLogger.formatBatch(["GET /users", "200 OK"]));

  // Method borrowing via Explicit Binding
  const fakeLogger = { prefix: "AUTH" };
  console.log("2. Explicit .call()    :", apiLogger.formatBatch.call(fakeLogger, ["Login"]));

  // Detached method loses `this` (Default Binding -> undefined)
  const detached = apiLogger.formatBatch;
  try {
    detached(["Oops"]);
  } catch (err) {
    console.log("3. Detached call error :", err.name, "-", err.message);
  }
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. call(), apply(), bind()        -> See 1.21-call-apply-bind.js
//   2. Arrow vs Normal Functions      -> See 1.19-arrow-functions-vs-normal-functions.js
//   3. Prototypes & Constructors      -> See 1.38-prototype.js, 1.39-prototypal-inheritance.js
//   4. Classes & `this` in methods    -> See 1.40-classes-and-inheritance.js
//   5. Execution Context              -> See 1.01-javascript-fundamentals.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: List the 4 `this` binding rules from highest precedence to lowest.
//     -> 1. `new` -> 2. Explicit (`call`/`apply`/`bind`) -> 3. Implicit -> 4. Default.
//
// Q2: What does `const f = obj.method; f()` bind `this` to in strict mode?
//     -> `undefined` (Implicit binding is lost at the detached call-site).
//
// Q3: In `a.b.c.fn()`, what is `this` inside `fn`?
//     -> `a.b.c` (only the immediate object to the left of the dot).
//
// Q4: What does `new (Fn.bind(customObj))()` use as `this`?
//     -> A brand-new instance created by `new`, NOT `customObj`.
//
// Q5: What is top-level `this` in an ES Module vs Node CommonJS module?
//     -> `undefined` in ES Modules; `module.exports` in Node CommonJS.
//
// Q6 (Coding): Predict and verify the classic `length` / callback trick:
//     `const obj = { length: 5, run(cb) { cb(); } };`
//     What happens when `cb` is a normal function reading `this.length` vs
//     an arrow created inside `obj.run`?

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const obj = {
    length: 5,
    run(cb) {
      "use strict";
      const fromNormalCb = cb();
      const arrowInsideRun = () => this.length;
      return { fromNormalCb, fromArrowInsideRun: arrowInsideRun() };
    },
  };

  function normalCb() {
    "use strict";
    return this?.length; // `cb()` has Default Binding -> `this` is `undefined`!
  }

  console.log("Q6 result:", obj.run(normalCb)); // { fromNormalCb: undefined, fromArrowInsideRun: 5 }
}
