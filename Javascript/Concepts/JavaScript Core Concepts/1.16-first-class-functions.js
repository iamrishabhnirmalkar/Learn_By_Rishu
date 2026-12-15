/**
 * ============================================================================
 * 1.16 First-Class Functions — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand First-Class Functions not just as a buzzword, but as the
 * foundational design rule that powers callbacks, closures, higher-order
 * functions, event handlers, and functional patterns across JavaScript.
 *
 * We will break this topic into 6 core concepts:
 *   1. What "First-Class Citizen" Means in Programming Languages
 *   2. The 5 Core Capabilities of First-Class Functions in JavaScript
 *   3. Under the Hood: Functions Are Callable Objects (Heap, References & Properties)
 *   4. Function Declarations vs Function Expressions & ES6 `.name` Inference
 *   5. First-Class Functions vs Higher-Order Functions (Exact Distinction)
 *   6. Real-World Architectural Patterns (Dispatch Tables, Middleware, Factories)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.16-first-class-functions.js
 */

// ============================================================================
// CONCEPT 1: What "First-Class Citizen" Means in Programming Languages
// ============================================================================
// In programming language design (coined by Christopher Strachey in the 1960s),
// an entity is a "first-class citizen" if it supports ALL the operations
// generally available to other values (like numbers, strings, or objects).
//
// Mental Model:
//   Think of a function in JavaScript like a packed shipping box containing
//   executable instructions. You can:
//     - Put a label (variable) on the box
//     - Store multiple boxes on a shelf (array) or in named drawers (object)
//     - Hand a box to another worker (pass as an argument)
//     - Receive a brand-new box from a factory (return from a function)
//     - Stick sticky notes (properties) onto the outside of the box
//     - Open and run the machine inside the box whenever you want with `()`
//
// In some older languages (like C without function pointers, or pre-Java 8
// Java where methods only lived inside classes), functions were "second-class":
// you could call them, but you couldn't freely pass a raw function as a value.
// In JavaScript, functions ARE values — specifically, callable Objects.
//
// Common Misconception:
//   "First-class function is a special syntax for writing functions."
//   -> FALSE! It is a LANGUAGE PROPERTY describing how JavaScript treats ALL
//      functions (declarations, expressions, arrows, methods, constructors).

console.log("=== CONCEPT 1: Functions as Values ===");
{
  const numberValue = 42;
  const stringValue = "Hello";
  const functionValue = function (name) {
    return `Hi, ${name}`;
  };

  // Just like 42 or "Hello", a function sits in a variable and has a runtime type
  console.log("typeof numberValue  :", typeof numberValue); // "number"
  console.log("typeof stringValue  :", typeof stringValue); // "string"
  console.log("typeof functionValue:", typeof functionValue); // "function"
  console.log("Calling via variable:", functionValue("Rishu"));
}

// ============================================================================
// CONCEPT 2: The 5 Core Capabilities of First-Class Functions
// ============================================================================
// JavaScript qualifies as having first-class functions because functions support
// every value-level operation:
//
//   1. Assigned to variables, constants, or object properties
//   2. Stored inside data structures (Arrays, Objects, Maps, Sets)
//   3. Passed as arguments to other functions (enabling callbacks)
//   4. Returned as values from other functions (enabling closures & factories)
//   5. Created dynamically at runtime (including with properties attached)
//
// Data Flow When Passing/Returning Functions:
//   `const greet = fn` does NOT run `fn`. It copies the reference to `fn`.
//   `fn()` actually invokes the underlying `[[Call]]` internal method.
//
//   Memory View:
//     Stack / Lexical Env          Heap
//     +------------------+         +----------------------------------+
//     | sayHi  --------->|-------->| Function Object                  |
//     | alias  --------->|-------->|   [[Call]]: (name) => `Hi ${name}`|
//     +------------------+         |   name: "sayHi"                  |
//                                  +----------------------------------+
//   Notice `sayHi === alias` is `true` because both hold the SAME reference!

console.log("\n=== CONCEPT 2: All 5 Capabilities in Action ===");
{
  // 1. Assigned to a variable
  const trimText = (s) => s.trim();

  // 2. Stored in an array (and could also be stored in a Map or Set)
  const textPipeline = [
    trimText,
    (s) => s.toUpperCase(),
    (s) => `[${s}]`,
  ];

  // 3 & 4. Passed as an argument AND returned from a function
  function buildProcessor(steps) {
    return function (input) {
      return steps.reduce((acc, stepFn) => stepFn(acc), input);
    };
  }

  const processTag = buildProcessor(textPipeline);
  console.log("Pipeline output:", processTag("   javascript   ")); // "[JAVASCRIPT]"

  // Reference identity check
  const sameRef = trimText;
  console.log("Same function reference?", sameRef === trimText); // true
}

// ============================================================================
// CONCEPT 3: Under the Hood — Functions Are Callable Objects
// ============================================================================
// Why does `typeof fn` return `"function"` while `fn instanceof Object` is `true`?
//
// Internal ECMAScript Mechanics:
//   - Every JavaScript function is an ordinary Object with extra internal slots:
//       * `[[Call]]`: makes the object invokable with `fn(...)`
//       * `[[Construct]]`: present on normal functions/classes (allows `new fn()`),
//         absent on arrow functions and concise object methods!
//       * `[[Environment]]`: lexical scope reference captured at creation (closure!)
//   - The `typeof` operator specifically checks for `[[Call]]`:
//       If an object has `[[Call]]`, `typeof` returns `"function"`; otherwise `"object"`.
//
// Built-in & Custom Properties on Function Objects:
//   - `fn.name`   -> String name of the function (explicit or inferred)
//   - `fn.length` -> Number of formal parameters BEFORE the first parameter with
//                    a default value (and excluding any `...rest` parameter!)
//   - Custom properties -> Because it's an object, you can attach `fn.cache = ...`,
//                          `fn.metadata = ...`, etc. (used in memoization, Express, Lodash).
//
// Prototype Chain of a Function:
//   myFn --[[Prototype]]--> Function.prototype --[[Prototype]]--> Object.prototype --> null

console.log("\n=== CONCEPT 3: Functions as Callable Objects ===");
{
  function calculateBill(amount, taxRate, discount = 0, ...extraFees) {
    return amount + amount * taxRate - discount + extraFees.length;
  }

  // Attaching custom properties directly to the function object
  calculateBill.version = "2.1.0";
  calculateBill.author = "BillingTeam";

  console.log("typeof calculateBill        :", typeof calculateBill); // "function"
  console.log("instanceof Function         :", calculateBill instanceof Function); // true
  console.log("instanceof Object           :", calculateBill instanceof Object); // true
  console.log("Prototype is Function.proto?:", Object.getPrototypeOf(calculateBill) === Function.prototype);
  console.log("calculateBill.name          :", calculateBill.name); // "calculateBill"
  // Notice: `amount` and `taxRate` are counted (2); stops at `discount = 0` and ignores `...extraFees`!
  console.log("calculateBill.length        :", calculateBill.length); // 2
  console.log("Custom metadata             :", calculateBill.version, calculateBill.author);
}

// ============================================================================
// CONCEPT 4: Function Declarations vs Expressions & ES6 `.name` Inference
// ============================================================================
// Because functions are values, JavaScript lets you define them in expression
// positions (where a value is expected) as well as statement positions:
//
//   +-------------------------+-----------------------+------------------------+
//   | Aspect                  | Function Declaration  | Function Expression    |
//   +-------------------------+-----------------------+------------------------+
//   | Syntax                  | function foo() {}     | const f = function(){} |
//   | Name required?          | YES (SyntaxError if   | Optional (anonymous or |
//   |                         | omitted at statement) | named expression)      |
//   | Hoisting                | Fully hoisted (value  | Variable follows let/  |
//   |                         | available before line)| const TDZ or var undef |
//   | First-class value?      | YES                   | YES                    |
//   +-------------------------+-----------------------+------------------------+
//
// ES6 Name Inference Rule:
//   When an anonymous function expression or arrow function is directly assigned
//   to a variable or object property, the JS engine automatically sets `.name`:
//     `const handler = () => {}`   -> `handler.name === "handler"`
//     `const obj = { run: () => {} }` -> `obj.run.name === "run"`
//   When passed directly inline as an argument or placed in an array:
//     `[() => {}][0].name` -> `""` (empty string)

console.log("\n=== CONCEPT 4: Expressions & `.name` Inference ===");
{
  const myHandler = function () {};
  const service = {
    fetchUser: () => "user",
  };
  const list = [function () {}];

  function inspectName(fn) {
    return fn.name;
  }

  console.log("myHandler.name     :", JSON.stringify(myHandler.name)); // "myHandler"
  console.log("service.fetchUser  :", JSON.stringify(service.fetchUser.name)); // "fetchUser"
  console.log("list[0].name       :", JSON.stringify(list[0].name)); // ""
  console.log("inline arrow arg   :", JSON.stringify(inspectName(() => {}))); // ""
}

// ============================================================================
// CONCEPT 5: First-Class Functions vs Higher-Order Functions (HOFs)
// ============================================================================
// Interviewers love asking this exact distinction because people confuse them!
//
//   +------------------------------+------------------------------------------+
//   | Concept                      | What It Actually Is                      |
//   +------------------------------+------------------------------------------+
//   | First-Class Functions        | A FEATURE OF THE LANGUAGE: functions can |
//   |                              | be treated like any other value.         |
//   +------------------------------+------------------------------------------+
//   | Higher-Order Function (HOF)  | A SPECIFIC FUNCTION OR PATTERN: takes    |
//   |                              | >=1 function as input OR returns a       |
//   |                              | function as output (e.g., .map, .filter).|
//   +------------------------------+------------------------------------------+
//
// Relationship:
//   First-Class Functions are the PREREQUISITE.
//   Higher-Order Functions are the RESULT / USAGE PATTERN enabled by them.
//   Without first-class functions, you couldn't pass `(x) => x * 2` to `.map()`.

console.log("\n=== CONCEPT 5: First-Class vs Higher-Order Distinction ===");
{
  // Stored as first-class values in an object
  const mathOps = {
    add: (a, b) => a + b,
    sub: (a, b) => a - b,
    mul: (a, b) => a * b,
  };

  // `compute` is a Higher-Order Function because it accepts `opFn`
  function compute(opFn, x, y) {
    return opFn(x, y);
  }

  console.log("compute(mathOps.mul, 6, 7):", compute(mathOps.mul, 6, 7)); // 42
}

// ============================================================================
// CONCEPT 6: Real-World Patterns Enabled by First-Class Functions
// ============================================================================
// Because functions are values, you can replace rigid `switch`/`if-else` chains
// with extensible O(1) lookup tables (Strategy / Command Pattern), build custom
// decorators (like `once` or `memoize`), and pass behavior dynamically.
//
// Common Pitfall — Passing `fn()` Instead of `fn`:
//   - `button.onClick(handleClick)`   -> Passes the function VALUE (correct!)
//   - `button.onClick(handleClick())` -> CALLS `handleClick` immediately and
//                                        passes its RETURN VALUE (classic bug
//                                        unless `handleClick()` returns a function!).

console.log("\n=== CONCEPT 6: Dispatch Tables & Decorator Wrappers ===");
{
  // Pattern 1: Map-based Strategy / Formatter Dispatch Table (replaces switch)
  const formatters = new Map([
    ["json", (data) => JSON.stringify(data)],
    ["csv", (data) => Object.values(data).join(",")],
    ["summary", (data) => `${data.name} (${data.score}/100)`],
  ]);

  function formatRecord(record, format) {
    const formatter = formatters.get(format);
    if (!formatter) throw new Error(`Unsupported format: ${format}`);
    return formatter(record);
  }

  const student = { name: "Asha", score: 95 };
  console.log("json   :", formatRecord(student, "json"));
  console.log("csv    :", formatRecord(student, "csv"));
  console.log("summary:", formatRecord(student, "summary"));

  // Pattern 2: Decorator attaching `.calls` metadata to a returned wrapper function
  function withCallCounter(fn) {
    function wrapped(...args) {
      wrapped.calls += 1;
      return fn(...args);
    }
    wrapped.calls = 0;
    return wrapped;
  }

  const trackedSquare = withCallCounter((n) => n * n);
  console.log("Squares:", trackedSquare(4), trackedSquare(9));
  console.log("Tracked call count:", trackedSquare.calls); // 2
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's combine all 6 concepts into a mini extensible Request Router:
//   - Handlers stored in a `Map` (functions inside data structures)
//   - Middleware functions passed as arguments & composed via HOF
//   - Route handler attached with `.authRequired` metadata (callable object)
//   - Dynamic dispatch without any `if/switch` routing tree
//
// Concept Summary Table:
//   +-----------------------------------+------------------------------------+
//   | Mechanism                         | Role in Request Router             |
//   +-----------------------------------+------------------------------------+
//   | Functions in variables            | `requireAuth`, `logTiming`         |
//   | Functions in `Map`                | `routes.set("/orders", handler)`   |
//   | Passing functions as arguments    | `applyMiddleware(handler, ...mws)` |
//   | Returning functions               | Middleware wraps & returns handler |
//   | Function as object (properties)   | `handler.role = "admin"`           |
//   +-----------------------------------+------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together (Mini Router) ===");
{
  function createRouter() {
    const routes = new Map();

    const withLogging = (next) => (req) => {
      console.log(`  [LOG] ${req.path} by ${req.user?.name ?? "guest"}`);
      return next(req);
    };

    const withRoleGuard = (next) => (req) => {
      if (next.requiredRole && req.user?.role !== next.requiredRole) {
        return { status: 403, error: "Forbidden" };
      }
      return next(req);
    };

    function register(path, handler) {
      // Preserve metadata while wrapping
      const guarded = withRoleGuard(handler);
      const wrapped = withLogging(guarded);
      routes.set(path, wrapped);
    }

    function dispatch(req) {
      const handler = routes.get(req.path);
      if (!handler) return { status: 404, error: "Not Found" };
      return handler(req);
    }

    return { register, dispatch };
  }

  const adminHandler = (req) => ({ status: 200, data: `Welcome ${req.user.name}` });
  adminHandler.requiredRole = "admin"; // Property attached to callable function object

  const router = createRouter();
  router.register("/admin", adminHandler);

  console.log("Guest request:", router.dispatch({ path: "/admin", user: { name: "Bob", role: "user" } }));
  console.log("Admin request:", router.dispatch({ path: "/admin", user: { name: "Rishu", role: "admin" } }));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Callback Functions            -> See 1.14-callback-functions.js
//   2. Higher-Order Functions        -> See 1.15-higher-order-functions.js
//   3. Closures (Lexical [[Env]])    -> See 1.13-closures.js
//   4. Anonymous & Named Expressions -> See 1.18-anonymous-functions.js
//   5. Arrow vs Normal Functions     -> See 1.19-arrow-functions-vs-normal-functions.js
//   6. Function Composition & Curry  -> See 1.24-currying.js, 1.25-function-composition.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is `typeof fn === "function"` while `fn instanceof Object === true`?
//     -> Functions are Objects that implement the internal `[[Call]]` slot, which
//        makes `typeof` report `"function"` instead of `"object"`.
//
// Q2: What is `((a, b = 1, c) => {}).length`?
//     -> `1`! `.length` only counts parameters before the first default parameter.
//
// Q3: What is the difference between a First-Class Function and a Higher-Order Function?
//     -> First-class is a language capability (functions are values); HOF is a
//        function that accepts and/or returns functions using that capability.
//
// Q4: What does `[function() {}, () => {}][1].name` evaluate to?
//     -> `""` (empty string — array elements don't trigger ES6 name inference).
//
// Q5: What bug happens in `setTimeout(greet(), 1000)` if `greet` returns `"Hi"`?
//     -> `greet()` executes immediately during argument evaluation and passes
//        `"Hi"` instead of the `greet` function reference!
//
// Q6 (Coding): Write a `once(fn)` utility that accepts a first-class function and
//     returns a new function that invokes `fn` at most once and caches its result.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const fnQ2 = (a, b = 1, c) => a + b + c;
  console.log("Q2 fnQ2.length:", fnQ2.length); // 1

  const fnQ4 = [function () {}, () => {}][1];
  console.log("Q4 array arrow .name:", JSON.stringify(fnQ4.name)); // ""

  function once(fn) {
    let called = false;
    let cachedResult;
    return function (...args) {
      if (!called) {
        called = true;
        cachedResult = fn.apply(this, args);
      }
      return cachedResult;
    };
  }

  let initRuns = 0;
  const initApp = once(() => {
    initRuns += 1;
    return `Initialized #${initRuns}`;
  });
  console.log("Q6 call 1:", initApp());
  console.log("Q6 call 2:", initApp());
  console.log("Q6 total runs:", initRuns); // 1
}
