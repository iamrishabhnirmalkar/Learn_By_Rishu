/**
 * ============================================================================
 * 1.22 IIFE (Immediately Invoked Function Expression) — Complete Deep Explanation
 * ============================================================================
 *
 * Before ES6 introduced `let`/`const` block scope and ES Modules (`import`/`export`),
 * the IIFE was the #1 architectural pattern in JavaScript libraries (jQuery,
 * Lodash, UMD bundles). Even today, it solves unique problems like async IIFEs
 * and clean `const` initialization!
 *
 * We will break this topic into 6 core concepts:
 *   1. What Is an IIFE & Why JavaScript Needed It Historically
 *   2. How the Parser Reads IIFEs (Expression Context & Valid Syntax Variations)
 *   3. The ASI / Missing Semicolon Trap Before an IIFE (`;(...)()`)
 *   4. The Module Pattern & Revealing Module Pattern (Private State via Closures)
 *   5. Classic `var` Loop Bug Solved by IIFEs (vs Modern `let`)
 *   6. Modern Use Cases Today (Async IIFEs & Multi-Step `const` Initialization)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.22-iife.js
 */

// ============================================================================
// CONCEPT 1: What Is an IIFE & Why Did JS Need It?
// ============================================================================
// IIFE stands for **Immediately Invoked Function Expression**: a function
// expression that is defined and executed immediately in one step.
//
//   Anatomy of an IIFE:
//     ( function (param) { /* private scope */ } )(argument);
//     ^----------- Function Expression ----------^ ^- Invoke -^
//
// Historical Problem (Pre-ES6):
//   - Only `var` existed, and `var` is **function-scoped** (NOT block-scoped!).
//   - Any variable declared outside a function polluted the global `window`
//     object, causing naming collisions between scripts and libraries.
//   - Wrapping a script in an IIFE created a temporary private function scope
//     that ran once and left zero leaked variables behind!

console.log("=== CONCEPT 1: Classic IIFE & Parameter Passing ===");
{
  const appVersion = "2.4.0";

  (function (version) {
    const internalSecret = "session-key-99"; // Private to this IIFE!
    console.log(`Booted module v${version} (secret length: ${internalSecret.length})`);
  })(appVersion);

  console.log("internalSecret visible outside?:", typeof internalSecret); // "undefined"
}

// ============================================================================
// CONCEPT 2: Parser Mechanics & Valid IIFE Syntax Variations
// ============================================================================
// Why can't you just write `function () { ... }()`?
//   When a line begins with the keyword `function`, the JS parser enters
//   **Function Declaration** mode:
//     1. Declarations MUST have a name.
//     2. Declarations CANNOT be followed directly by `()` to invoke them.
//
// How to Force **Expression Context**:
//   Any grouping operator or unary operator before `function` switches the
//   parser into Expression mode:
//     - `(function () {})()`    -> Douglas Crockford's classic style
//     - `(function () {}())`    -> Grouping parens around the entire call
//     - `!function () {}()`     -> Unary NOT (returns boolean)
//     - `void function () {}()` -> Evaluates to `undefined`
//     - `(() => {})()`          -> Arrow IIFE (MUST put outer `()` outside!)
//
// Arrow IIFE Trap:
//   `(() => {}())` is a **SyntaxError**! For arrow functions, the invocation
//   `()` MUST come AFTER the grouping parens: `(() => {})()`.

console.log("\n=== CONCEPT 2: Valid IIFE Syntax Variations ===");
{
  const a = (function () {
    return "Grouping parens: (fn)()";
  })();

  const b = (function () {
    return "Inner call parens: (fn())";
  }());

  const c = (() => "Arrow IIFE: (() => ...)()")();

  void (function () {
    console.log("void IIFE executed cleanly");
  })();

  console.log({ a, b, c });
}

// ============================================================================
// CONCEPT 3: The Missing Semicolon / ASI Trap Before an IIFE
// ============================================================================
// What happens if the line right BEFORE an IIFE does NOT end with a semicolon?
//
//   ```js
//   const x = 5
//   (function () { console.log("hi"); })()
//   ```
//
// JavaScript's Automatic Semicolon Insertion (ASI) does NOT insert a semicolon
// before `(`! Instead, the parser reads it as ONE statement:
//   `const x = 5(function () { ... })()`
// Which tries to call the number `5` as a function -> `TypeError: 5 is not a function`!
//
// Defensive Legacy Pattern:
//   That is why many bundled libraries start files with a leading semicolon:
//     `;(function () { ... })();`
//   The leading `;` terminates whatever previous concatenated file omitted one!

console.log("\n=== CONCEPT 3: ASI / Missing Semicolon Trap ===");
{
  try {
    const buggy = new Function("const x = 5\n(function(){})()");
    buggy();
  } catch (err) {
    console.log("Missing semicolon before IIFE:", err.name, "-", err.message);
  }

  // Leading semicolon prevents `5(...)` parsing:
  const safe = 5
  ;(function () {
    console.log("Leading `;` rescued ASI! safe =", safe);
  })();
}

// ============================================================================
// CONCEPT 4: The Revealing Module Pattern (Private State via Closures)
// ============================================================================
// Before ES6 Classes (`#privateField`) and ES Modules, the IIFE + Closure was
// JavaScript's primary encapsulation mechanism!
//
// How It Works:
//   1. An IIFE executes ONCE and creates private variables (`balance`, `log`).
//   2. It returns an object containing ONLY the public methods (`deposit`, `get`).
//   3. Those returned methods close over (`[[Environment]]`) the private variables,
//      while external callers have ZERO direct access to mutate `balance`.
//
//   [External Caller] ---> { deposit, getBalance }
//                                 |  (closure)
//                                 v
//                     [IIFE Scope: balance = 100 (hidden!)]

console.log("\n=== CONCEPT 4: Revealing Module Pattern ===");
{
  const AuthModule = (function () {
    let currentUser = null; // Private state
    const formatLog = (msg) => `[Auth] ${msg}`; // Private helper

    function login(username) {
      currentUser = username;
      return formatLog(`${username} logged in`);
    }

    function logout() {
      const prev = currentUser;
      currentUser = null;
      return formatLog(`${prev} logged out`);
    }

    function getUser() {
      return currentUser;
    }

    return { login, logout, getUser };
  })();

  console.log(AuthModule.login("rishu"));
  console.log("Current user :", AuthModule.getUser());
  console.log(AuthModule.logout());
  console.log("Private helper:", AuthModule.formatLog); // undefined
}

// ============================================================================
// CONCEPT 5: Historical `var` Loop Bug Solved by IIFE (vs Modern `let`)
// ============================================================================
// Classic pre-ES6 problem:
//   In `for (var i = 0; i < 3; i++) { callbacks.push(() => i); }`, `var i` is
//   shared across ALL iterations, so every callback logs `3`!
//
// How Developers Fixed It Before ES6 `let`:
//   Wrap the loop body in an IIFE `(function (capturedI) { ... })(i)`!
//   Each iteration invokes the IIFE, creating a fresh function parameter
//   `capturedI` holding that iteration's value.
//
// Today: Simply use `for (let i = 0; ...)` which gives each iteration its own
// fresh lexical binding automatically.

console.log("\n=== CONCEPT 5: Fixing `var` Loop Capture With IIFE vs `let` ===");
{
  const brokenVarCbs = [];
  for (var i = 0; i < 3; i++) {
    brokenVarCbs.push(() => i);
  }
  console.log("Broken `var` loop :", brokenVarCbs.map((fn) => fn())); // [3, 3, 3]

  const fixedIifeCbs = [];
  for (var j = 0; j < 3; j++) {
    (function (capturedJ) {
      fixedIifeCbs.push(() => capturedJ);
    })(j);
  }
  console.log("IIFE-fixed `var`  :", fixedIifeCbs.map((fn) => fn())); // [0, 1, 2]
}

// ============================================================================
// CONCEPT 6: Modern Use Cases for IIFEs (Even With ES6+)
// ============================================================================
// Even though `{ const x = 1; }` block scope and ES Modules replaced most
// legacy IIFEs, two modern use cases remain super common:
//
//   1. Async IIFE `(async () => { ... })()`:
//      In CommonJS scripts, functions, or React `useEffect` callbacks (which
//      cannot themselves be `async`), an Async IIFE lets you use `await` cleanly.
//
//   2. Complex `const` Initialization:
//      Instead of declaring `let endpoint;` and mutating it inside an `if/switch`,
//      compute it cleanly in one expression so the binding stays `const` and
//      temporary variables don't leak into the enclosing block!

console.log("\n=== CONCEPT 6: Modern IIFEs (Clean `const` Init & Async IIFE) ===");
{
  const env = "staging";
  const apiEndpoint = (() => {
    switch (env) {
      case "prod":
        return "https://api.example.com";
      case "staging":
        return "https://staging-api.example.com";
      default:
        return "http://localhost:3000";
    }
  })();
  console.log("Computed const via IIFE:", apiEndpoint);

  // Async IIFE inside a synchronous block (notice microtask prints after sync code!)
  (async () => {
    const data = await Promise.resolve("Async IIFE resolved cleanly");
    console.log("[Async IIFE Output]:", data);
  })();
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a `ConfigVault` singleton using a Revealing Module IIFE that
// accepts an initial environment argument and safely initializes a frozen
// config lookup table without leaking internal secrets.
//
// Concept Summary Table:
//   +-------------------------+---------------------------------------------+
//   | Feature                 | Modern Replacement or Ongoing Relevance     |
//   +-------------------------+---------------------------------------------+
//   | Global namespace guard  | Replaced by ES Modules (`import`/`export`)  |
//   | Temporary local scope   | Replaced by `{ const x = ... }` blocks      |
//   | `var` loop capture      | Replaced by `for (let i = ...)`             |
//   | Singleton private state | Replaced by ES Modules / class `#fields`    |
//   | `const` switch/try init | Still clean with `(() => ...)()` today      |
//   | Inline `await` in CJS   | Still widely used via `(async () => {})()`  |
//   +-------------------------+---------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const MetricsCollector = ((serviceName) => {
    const events = []; // Truly private
    const startTime = Date.now();

    function record(type, durationMs) {
      events.push({ serviceName, type, durationMs });
    }

    function summary() {
      return {
        service: serviceName,
        count: events.length,
        uptimeMs: Date.now() - startTime,
      };
    }

    return Object.freeze({ record, summary });
  })("checkout-api");

  MetricsCollector.record("db_query", 14);
  MetricsCollector.record("payment_auth", 82);
  console.log("Metrics summary:", MetricsCollector.summary());
  console.log("Direct events access:", MetricsCollector.events); // undefined
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Closures & Encapsulation       -> See 1.13-closures.js
//   2. Scope (Global/Function/Block)  -> See 1.08-scope-global-function-block.js
//   3. Anonymous & Named Expressions  -> See 1.18-anonymous-functions.js
//   4. Modules: CommonJS vs ESM       -> See 1.42-modules-commonjs-vs-es-modules.js
//   5. var, let, and const            -> See 1.02-var-let-and-const.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why does `function() { console.log(1); }()` throw a SyntaxError?
//     -> Starting a statement with `function` puts the parser in Function
//        Declaration mode, which requires a name and cannot be invoked inline.
//
// Q2: Which arrow IIFE syntax is valid: `(() => 42)()` or `(() => 42())`?
//     -> `(() => 42)()`! Grouping parens must wrap the arrow before the call `()`.
//
// Q3: What error happens with `const a = 10 \n (function(){})()`?
//     -> `TypeError: 10 is not a function` because ASI doesn't break before `(`.
//
// Q4: What does `const val = (function(x) { return x * 2; })(21);` assign to `val`?
//     -> `42` (the return value of the immediate invocation, NOT the function!).
//
// Q5: Name two modern cases where an IIFE is still practical even with ES6+.
//     -> 1) `(async () => { await ... })()` in CommonJS / React `useEffect`.
//        2) Computing a `const` from multi-branch `switch`/`try-catch` logic.
//
// Q6 (Coding): Write an IIFE-based `createCounter` singleton that exposes
//     `inc()`, `dec()`, and `value()`, initialized to `10`, with no way for
//     external code to directly overwrite the count.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const val = (function (x) {
    return x * 2;
  })(21);
  console.log("Q4 val:", val); // 42

  const counter = ((initial) => {
    let count = initial;
    return {
      inc: () => ++count,
      dec: () => --count,
      value: () => count,
    };
  })(10);

  console.log("Q6 inc:", counter.inc()); // 11
  console.log("Q6 inc:", counter.inc()); // 12
  console.log("Q6 dec:", counter.dec()); // 11
  console.log("Q6 val:", counter.value()); // 11
}
