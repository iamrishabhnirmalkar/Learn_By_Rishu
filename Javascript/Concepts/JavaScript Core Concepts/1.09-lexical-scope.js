/**
 * ============================================================================
 * 1.9 Lexical Scope — Complete Deep Explanation
 * ============================================================================
 *
 * Lexical scope (also called static scope) is the backbone of closures,
 * callbacks, and module privacy in JavaScript. Let's trace how the parser
 * determines scope at authoring time and how functions remember where they
 * were born.
 *
 * We will break this topic into 6 core concepts:
 *   1. What Lexical (Static) Scope Means
 *   2. Lexical Scoping vs Dynamic Scoping (Why Call Site Doesn't Change Scope)
 *   3. Under the Hood: The `[[Environment]]` Internal Slot
 *   4. Returning & Passing Functions Across Different Scopes
 *   5. The `new Function(...)` Exception
 *   6. Lexical Variables vs Dynamic `this` (and Arrow Functions' Lexical `this`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.09-lexical-scope.js
 */

// ============================================================================
// CONCEPT 1: What Lexical (Static) Scope Means
// ============================================================================
// "Lexical" comes from "lexing" (the tokenization/parsing phase before code runs).
// **Lexical scope** means a function's accessible outer variables are fixed by
// **WHERE the function is WRITTEN in source code**, NOT by where it is called!
//
// Source-Code Nesting Diagram:
//   Outer Scope { x = "outer" }
//     ├── printX()   --> written inside Outer Scope -> parent is Outer Scope
//     └── caller()   --> written inside Outer Scope
//           { x = "caller-local" }
//           calls printX()  <-- does NOT change printX's parent scope!

console.log("=== CONCEPT 1: Lexical Scope Follows Source Nesting ===");
{
  const greeting = "Hello from Outer";

  function showGreeting() {
    // Bound at parse time to the surrounding block where `showGreeting` is defined
    console.log("showGreeting sees:", greeting);
  }

  function invokeFromElsewhere() {
    const greeting = "Hello from Caller";
    showGreeting(); // Still logs "Hello from Outer"!
  }

  invokeFromElsewhere();
}

// ============================================================================
// CONCEPT 2: Lexical Scoping vs Dynamic Scoping
// ============================================================================
// Comparison:
//   - **Lexical (Static) Scoping** (JavaScript, Python, C, Rust, Java):
//     Variable lookup follows the *lexical nesting* in source code. You can read
//     any function and know with 100% certainty which variables it references
//     just by looking at the code structure!
//   - **Dynamic Scoping** (e.g., Bash variables, older Lisp, Emacs Lisp):
//     Variable lookup walks the *runtime Call Stack* (who called me?).
//
// If JavaScript were dynamically scoped, `invokeFromElsewhere()` above would
// have printed `"Hello from Caller"`. Because JS is lexically scoped, it prints
// `"Hello from Outer"`.

console.log("\n=== CONCEPT 2: Why Call-Site Variables Never Leak Into Callee ===");
{
  const mode = "production";

  function readMode() {
    return mode;
  }

  function testInStaging() {
    const mode = "staging";
    return readMode(); // Call site has `mode = "staging"`, ignored by lexical lookup!
  }

  console.log("readMode() called inside testInStaging():", testInStaging()); // "production"
}

// ============================================================================
// CONCEPT 3: Under the Hood — The `[[Environment]]` Internal Slot
// ============================================================================
// How does JavaScript remember a function's birthplace when it runs later?
//
// Step-by-Step Engine Mechanics:
//   1. When a function object is CREATED (during Creation Phase for declarations,
//      or when a function expression/arrow runs), the engine attaches a hidden
//      internal slot named `[[Environment]]` to that function object.
//   2. `fn.[[Environment]]` points directly to the **Lexical Environment** in
//      which `fn` was created.
//   3. Later, whenever `fn()` is INVOKED, the engine creates a new Function
//      Execution Context whose outer parent pointer is copied from
//      `fn.[[Environment]]` — completely independent of who called `fn()`!

console.log("\n=== CONCEPT 3: [[Environment]] Snapshot of Birth Scope ===");
{
  function makeGreeter(salutation) {
    // `greet.[[Environment]]` captures `makeGreeter`'s Lexical Environment
    return function greet(name) {
      return `${salutation}, ${name}!`;
    };
  }

  const hiGreeter = makeGreeter("Hi");
  const namasteGreeter = makeGreeter("Namaste");

  console.log(hiGreeter("Rishu"));
  console.log(namasteGreeter("Asha"));
}

// ============================================================================
// CONCEPT 4: Returning & Passing Functions Across Scopes
// ============================================================================
// Even when a function is returned from another function, stored in an array,
// or passed into a third function with identically named local variables, its
// `[[Environment]]` stays locked to where it was defined.

console.log("\n=== CONCEPT 4: Passing Functions Across Shadowed Scopes ===");
{
  const value = 10;

  function makeReader() {
    const value = 20;
    return function read() {
      return value; // Bound to `makeReader`'s scope (20)
    };
  }

  function executeWithLocalShadow(callback) {
    const value = 999; // Completely unrelated to `read`'s lexical parent
    return callback();
  }

  const reader = makeReader();
  console.log("executeWithLocalShadow(reader):", executeWithLocalShadow(reader)); // 20
  console.log("Top-level value remains       :", value); // 10
}

// ============================================================================
// CONCEPT 5: The `new Function(...)` Exception
// ============================================================================
// There is ONE notable exception to lexical scoping in JavaScript:
// Functions created dynamically from strings via `new Function(arg, body)` do
// NOT set `[[Environment]]` to the enclosing local function! Instead, their
// `[[Environment]]` is ALWAYS set to the **Global Environment**.
//
// Why?
//   Because minifiers rename local variable names (`secret` -> `a`), so a
//   runtime string `"return secret"` would break in minified production code if
//   it tried to capture locals. Also, it prevents accidental closure leaks.

console.log("\n=== CONCEPT 5: new Function() Lexical Scope Exception ===");
{
  function createComparison() {
    const localSecret = "hidden";
    const lexicalFn = () => typeof localSecret;
    const dynamicFn = new Function("return typeof localSecret;");

    console.log("Normal arrow sees localSecret:", lexicalFn()); // "string"
    console.log("new Function sees localSecret:", dynamicFn()); // "undefined"
  }

  createComparison();
}

// ============================================================================
// CONCEPT 6: Lexical Variables vs Dynamic `this` (and Arrow Functions)
// ============================================================================
// Important Contrast:
//   - Regular variables (`const`, `let`, `var`) are **lexically scoped**
//     (determined by where the function is written).
//   - The `this` keyword in regular `function() {}` is **dynamically bound**
//     (determined by HOW the function is called — `obj.fn()` vs `fn()`).
//   - **Arrow functions** `() => {}` have NO own `this` binding at all! They
//     resolve `this` lexically up the scope chain just like any normal variable!

console.log("\n=== CONCEPT 6: Lexical Variables vs Dynamic & Lexical `this` ===");
{
  const service = {
    name: "AuthService",
    runCheck() {
      const lexicalVar = "always-visible";

      function innerRegular() {
        // `lexicalVar` works (lexical), `this` is lost (dynamic!)
        return { lexicalVar, thisName: this?.name ?? "LOST_THIS" };
      }

      const innerArrow = () => {
        // Both `lexicalVar` and `this` resolve lexically!
        return { lexicalVar, thisName: this.name };
      };

      return { regular: innerRegular(), arrow: innerArrow() };
    },
  };

  console.log("Inside service.runCheck():", service.runCheck());
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a Microservice Logger & Permission Wrapper using lexical scoping:
//   - `createServiceLogger(serviceName)` binds `prefix` lexically for all logs
//   - Passing the returned `log` function into an unrelated `processOrder`
//     function with its own `prefix` variable proves lexical isolation!
//
// Concept Map:
//   +----------------------------------+--------------------------------------+
//   | Code Element                     | Lexical Scope Principle              |
//   +----------------------------------+--------------------------------------+
//   | `prefix` inside `createLogger`   | Captured in `log.[[Environment]]`    |
//   | `const prefix = "ORDER"` in caller| Does NOT collide with `log`'s prefix |
//   | Arrow inside `withContext`       | Inherits `this` & variables lexically|
//   +----------------------------------+--------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function createServiceLogger(serviceName, minLevel = "INFO") {
    const prefix = `[${serviceName.toUpperCase()}]`;
    const levels = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 };

    return function log(level, message) {
      if (levels[level] >= levels[minLevel]) {
        return `${prefix} (${level}) ${message}`;
      }
      return null;
    };
  }

  function processOrder(logger) {
    const prefix = "[WRONG_CALLER_PREFIX]"; // Ignored by `logger`!
    void prefix;
    return [logger("DEBUG", "Ignored debug"), logger("WARN", "Low stock alert")];
  }

  const inventoryLog = createServiceLogger("inventory", "INFO");
  console.log("Order logs:", processOrder(inventoryLog));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Scope: Global, Function, Block  (See 1.08-scope-global-function-block.js)
//   2. Scope Chain                     (See 1.10-scope-chain.js)
//   3. Closures                        (See 1.13-closures.js)
//   4. Arrow vs Normal Functions       (See 1.19-arrow-functions-vs-normal-functions.js)
//   5. The `this` Keyword              (See 1.20-the-this-keyword.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What determines a function's lexical scope: where it is defined or where
//     it is called?
//     -> Where it is DEFINED in source code.
//
// Q2: Predict the output:
//       let a = 1;
//       function f() { console.log(a); }
//       function g() { let a = 2; f(); }
//       g();
//     -> `1` (`f` was defined at the outer level, not inside `g`).
//
// Q3: Why can't a function created with `new Function("return x")` read local `x`?
//     -> Its `[[Environment]]` is always bound to the Global Scope.
//
// Q4: How do arrow functions resolve `this`?
//     -> Lexically! They look up `this` in their enclosing lexical scope just
//        like a regular variable.
//
// Q5: Write a `makeMultiplier(factor)` factory and verify that calling the
//     returned function inside another function with `const factor = 999` still
//     uses the original `factor`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  let a = 1;
  function f() {
    return a;
  }
  function g() {
    let a = 2;
    void a;
    return f();
  }
  console.log("Q2 output:", g()); // 1

  const makeMultiplier = (factor) => (n) => n * factor;
  const times3 = makeMultiplier(3);
  function callerWithShadow() {
    const factor = 999;
    void factor;
    return times3(7);
  }
  console.log("Q5 times3(7) inside shadowed caller:", callerWithShadow()); // 21
}
