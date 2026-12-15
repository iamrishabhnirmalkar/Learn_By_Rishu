/**
 * ============================================================================
 * 1.1 JavaScript Fundamentals — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand JavaScript from the perspective of a professional software
 * engineer, not just memorized interview definitions.
 *
 * We will break this topic into 7 core concepts:
 *   1. What is JavaScript?
 *   2. Single-Threaded Language & the Call Stack
 *   3. Dynamically Typed Language
 *   4. Interpreted vs JIT-Compiled Language
 *   5. Prototype-Based Language
 *   6. JavaScript Runtime Environments (Browser & Node.js)
 *   7. Execution Context — Creation Phase & Execution Phase (and Hoisting)
 *
 * Followed by:
 *   8. Putting Everything Together
 *   9. Connected Concepts & Study Roadmap
 *  10. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.01-javascript-fundamentals.js
 */

// ============================================================================
// CONCEPT 1: What is JavaScript?
// ============================================================================
// JavaScript is a high-level, dynamically typed, single-threaded,
// prototype-based programming language primarily used to build interactive
// and full-stack applications.
//
// Where JavaScript is used:
//   - Frontend web apps      -> React, Next.js, Angular, Vue
//   - Backend services       -> Node.js, Express.js, NestJS
//   - Mobile applications    -> React Native
//   - Desktop applications   -> Electron
//   - Server/cloud workloads -> REST/GraphQL APIs, auth, background workers
//
// JavaScript lets us define variables, create functions, manipulate objects,
// perform calculations, communicate over networks, and coordinate async work.

console.log("=== CONCEPT 1: What is JavaScript? ===");
{
  const name = "Rishabh";
  const age = 25;

  function introduce() {
    console.log(`My name is ${name} and I am ${age} years old.`);
  }

  introduce();
}

// ============================================================================
// CONCEPT 2: JavaScript is Single-Threaded & the Call Stack
// ============================================================================
// First, what is a Thread?
//   A thread is the smallest unit of execution within a process that can
//   independently execute instructions.
//
// Mental Model (Restaurant Chef Analogy):
//   - You are a single chef at one cooking station.
//   - Multiple orders arrive, but at that station you actively cook one task
//     at a time until the current step finishes.
//   - JavaScript executes synchronous code on ONE main thread with ONE Call Stack.
//
// ----------------------------------------------------------------------------
// 2.1 What is the Call Stack?
// ----------------------------------------------------------------------------
// The Call Stack is a LIFO (Last In, First Out) data structure that manages
// function execution. The last function pushed onto the stack is the first
// function popped off when it finishes.
//
// Call Stack Trace for `third()` -> `second()` -> `first()`:
//
//   Step 1: third() called        | third()  |
//   Step 2: second() called       | second() | -> | third() |
//   Step 3: first() called        | first()  | -> | second() | -> | third() |
//   Step 4: first() returns       | second() | -> | third() |
//   Step 5: second() returns      | third()  |
//   Step 6: third() returns       (empty)

console.log("\n=== CONCEPT 2.1: Call Stack (LIFO) ===");
{
  function first() {
    console.log("First function");
  }

  function second() {
    first();
    console.log("Second function");
  }

  function third() {
    second();
    console.log("Third function");
  }

  third();
  // Output order:
  // First function
  // Second function
  // Third function
}

// ----------------------------------------------------------------------------
// 2.2 Does Single-Threaded Mean JavaScript Cannot Perform Multiple Tasks?
// ----------------------------------------------------------------------------
// NO! This is a critical distinction:
//   - Synchronous JS code runs one statement at a time on the main Call Stack.
//   - The *runtime environment* (Browser or Node.js) provides asynchronous APIs
//     (timers, network requests, file I/O) backed by background threads/OS APIs.
//
// Step-by-step when `setTimeout(cb, 0)` runs:
//   1. JS executes `console.log("Start")`.
//   2. JS encounters `setTimeout(...)` and registers the timer with the runtime.
//   3. JS does NOT block the Call Stack; it continues to `console.log("End")`.
//   4. Once the timer expires, its callback becomes eligible in the Task Queue.
//   5. When the Call Stack is empty, the Event Loop moves the callback onto
//      the Call Stack for execution.
//
// Important Runtime Components:
//   +------------------+---------------------------------------------------+
//   | Component        | Responsibility                                    |
//   +------------------+---------------------------------------------------+
//   | Call Stack       | Executes synchronous JS functions (LIFO)          |
//   | Web / Node APIs  | Environment-provided async capabilities           |
//   | Callback Queue   | Holds eligible macrotask callbacks (setTimeout)   |
//   | Microtask Queue  | Holds Promise reactions & queueMicrotask          |
//   | Event Loop       | Coordinates moving queued tasks to Call Stack     |
//   +------------------+---------------------------------------------------+
//
// Key Interview Nuance:
//   The Event Loop itself does NOT execute callbacks — it coordinates *when*
//   eligible callbacks are pushed onto the Call Stack. And while JS execution
//   is single-threaded, the surrounding runtime (Browser/Node.js/libuv) uses
//   multiple internal threads!
//
// Interview Q: If JavaScript is single-threaded, how does it handle async work?
// Answer:
//   JS executes synchronous code on one main Call Stack. Its runtime provides
//   non-blocking async APIs (timers, network, I/O). When those finish, their
//   callbacks wait in task or microtask queues, and the Event Loop pushes them
//   onto the Call Stack once the stack is empty.

console.log("\n=== CONCEPT 2.2: Non-Blocking Async Scheduling ===");
{
  console.log("Start");

  // Microtask runs before macrotask (timer) once synchronous stack clears
  Promise.resolve().then(() => {
    console.log("Microtask (Promise.then) completed");
  });

  setTimeout(() => {
    console.log("Macrotask (setTimeout 0ms) completed");
  }, 0);

  console.log("End");
}

// ============================================================================
// CONCEPT 3: JavaScript is Dynamically Typed
// ============================================================================
// What is a data type?
//   A data type defines what kind of value is stored and what operations are
//   valid on it. JS has 8 types:
//     - 7 Primitives: String, Number, BigInt, Boolean, Undefined, Null, Symbol
//     - 1 Non-Primitive: Object (includes plain objects, arrays, functions, etc.)
//
// JavaScript is dynamically typed because types belong to *values* at runtime,
// not to variable declarations. One variable can hold different types over time.
//
// ----------------------------------------------------------------------------
// 3.1 Static Type Checking (TypeScript) vs Dynamic Typing (JavaScript)
// ----------------------------------------------------------------------------
//   +--------------------+---------------------+-------------------------------+
//   | Feature            | JavaScript          | TypeScript                    |
//   +--------------------+---------------------+-------------------------------+
//   | Typing model       | Dynamic             | Static type checking          |
//   | Type annotations   | Optional (none)     | Explicit / inferred types     |
//   | When checked       | Runtime             | Primarily compile-time        |
//   | Flexibility        | High                | More controlled               |
//   | Error detection    | Often at runtime    | Many bugs caught pre-runtime  |
//   +--------------------+---------------------+-------------------------------+
//   Note: TypeScript types are erased during compilation; JS runs the output.
//
// ----------------------------------------------------------------------------
// 3.2 Variable Binding vs Value (Important Mental Model)
// ----------------------------------------------------------------------------
// A variable itself does NOT "change its type". Rather:
//   - `value` is a binding (name).
//   - `100` is a number value; `"Hello"` is a string value.
//   - Reassigning `value = "Hello"` rebinds the name to a new value.
//
// ----------------------------------------------------------------------------
// 3.3 Why Dynamic Typing Can Be Dangerous (Implicit Type Coercion)
// ----------------------------------------------------------------------------
// Because JS has no compile-time type barrier, operators can silently coerce
// values:
//   - `"5" + 2` -> `"52"` (`+` triggers string concatenation if either side is string)
//   - `"5" - 2` -> `3`    (`-` always converts operands to numbers)
//   - `"Hello" * 5` -> `NaN`
// Experienced engineers defend against this with input validation, explicit
// conversions (`Number()`, `String()`), strict equality (`===`), and TypeScript.

console.log("\n=== CONCEPT 3: Dynamic Typing & Type Coercion ===");
{
  let value = 100;
  console.log("value = 100     ->", typeof value); // "number"

  value = "Hello";
  console.log('value = "Hello" ->', typeof value); // "string"

  value = true;
  console.log("value = true    ->", typeof value); // "boolean"

  function calculateTotal(price, quantity) {
    return price * quantity;
  }

  console.log("calculateTotal(100, 5):", calculateTotal(100, 5)); // 500
  console.log('calculateTotal("100", 5):', calculateTotal("100", 5)); // 500 (coerced)
  console.log('calculateTotal("Hello", 5):', calculateTotal("Hello", 5)); // NaN

  console.log('"5" + 2 =', "5" + 2); // "52"
  console.log('"5" - 2 =', "5" - 2); // 3
}

// ============================================================================
// CONCEPT 4: JavaScript is Interpreted AND JIT-Compiled
// ============================================================================
// Definitions:
//   - Interpreter: Executes instructions directly without ahead-of-time full
//     compilation to a standalone native binary:
//       Source Code -> Interpreter -> Execution
//   - Compiler: Translates source code into bytecode or native machine code:
//       Source Code -> Compiler -> Machine Code -> Execution
//   - JIT (Just-In-Time) Compilation: Compiles hot/frequently-executed code
//     into optimized native machine code *while the program is running*.
//
// How Modern V8 (Chrome & Node.js) Executes Your Code:
//   1. Source Code -> Received by V8.
//   2. Parsing     -> Scanner/Parser validates syntax and builds an AST
//                     (Abstract Syntax Tree).
//   3. Bytecode    -> Ignition interpreter generates and runs bytecode.
//   4. Profiling   -> Runtime profiler tracks "hot" functions & type shapes.
//   5. JIT Tiers   -> Sparkplug / Maglev / TurboFan compile hot paths into
//                     optimized native machine code using type assumptions.
//   6. Deoptimize  -> If an assumption breaks (e.g. `add(a, b)` previously got
//                     numbers, now gets strings), V8 bails out ("deoptimizes")
//                     back to bytecode safely.
//
// Better Interview Answer:
//   "JavaScript was historically called an interpreted language, but modern
//   engines like V8 combine interpretation and JIT compilation: they parse code
//   into an AST, interpret bytecode via Ignition, and JIT-compile hot paths
//   into optimized machine code via compilers like Maglev and TurboFan."

console.log("\n=== CONCEPT 4: Predictable Types Help JIT Optimization ===");
{
  function add(a, b) {
    return a + b;
  }

  // Monomorphic call site (consistent number inputs) stays JIT-friendly
  let sum = 0;
  for (let i = 0; i < 1000; i++) {
    sum += add(i, 1);
  }
  console.log("Hot numeric loop result:", sum);

  // Changing argument types mid-flight can trigger deoptimization in engines
  console.log("Polymorphic call with strings:", add("JS ", "Engine"));
}

// ============================================================================
// CONCEPT 5: JavaScript is Prototype-Based
// ============================================================================
// 5.1 Objects & Methods:
//   An object is a collection of key-value properties (data and methods).
//
// 5.2 What is a Prototype?
//   Every ordinary JS object has an internal link (`[[Prototype]]`) to another
//   object from which it inherits properties and methods.
//   For `{ name: "Rishabh" }`, its `[[Prototype]]` is `Object.prototype` —
//   which is why `user.toString()` works even though we never wrote `toString`.
//
// 5.3 Prototype Chain Lookup:
//   user { name: "Rishabh" }
//     --([[Prototype]])--> Object.prototype { toString, hasOwnProperty, ... }
//       --([[Prototype]])--> null (end of chain)
//
//   When accessing `user.toString`:
//     1. Check `user` own properties -> not found.
//     2. Follow `[[Prototype]]` to `Object.prototype` -> found!
//     3. If not found anywhere up to `null`, JS returns `undefined`.
//
// 5.4 Constructor Functions vs ES6 Classes:
//   Before ES6, constructor functions attached shared methods onto
//   `Person.prototype` so every instance reused one function in memory.
//   ES6 `class` is primarily syntactic sugar over that same prototype chain!
//
// Interview Q: Is JavaScript class-based or prototype-based?
// Answer:
//   JavaScript is fundamentally prototype-based. ES6 `class` provides cleaner
//   syntax, but methods and inheritance still operate via the prototype chain.

console.log("\n=== CONCEPT 5: Prototypes & ES6 Class Sugar ===");
{
  const user = { name: "Rishabh" };
  console.log("user.toString():", user.toString());
  console.log(
    "Prototype is Object.prototype?",
    Object.getPrototypeOf(user) === Object.prototype
  );

  // Constructor Function approach
  function PersonFn(name) {
    this.name = name;
  }
  PersonFn.prototype.greet = function () {
    return `Hello, I am ${this.name}`;
  };

  const p1 = new PersonFn("Rishabh");
  const p2 = new PersonFn("Amit");
  console.log("Shared prototype method?", p1.greet === p2.greet); // true

  // ES6 Class approach (still uses prototype chain underneath)
  class PersonClass {
    constructor(name) {
      this.name = name;
    }
    greet() {
      return `Hello from class, ${this.name}`;
    }
  }
  const c1 = new PersonClass("Rishabh");
  console.log(c1.greet());
  console.log(
    "Class method lives on PersonClass.prototype?",
    typeof PersonClass.prototype.greet === "function"
  );
}

// ============================================================================
// CONCEPT 6: JavaScript Runtime Environments (Browser vs Node.js)
// ============================================================================
// The ECMAScript specification defines the core language (variables, functions,
// objects, arrays, Promises, classes, closures). It does NOT define DOM, file
// systems, or HTTP servers — the *Runtime Environment* provides those APIs!
//
//   Browser Runtime = JS Language + Engine (V8) + Browser/Web APIs
//     - DOM (`document`), `fetch`, `setTimeout`, `localStorage`, `Web Workers`
//
//   Node.js Runtime = JS Language + Engine (V8) + Node.js APIs + libuv
//     - `fs`, `http`, `path`, `process`, `crypto`, `Buffer`
//     - Modern Node.js also includes Web-standard globals like `fetch`,
//       `AbortController`, and `structuredClone`.

console.log("\n=== CONCEPT 6: Runtime Environment Detection ===");
{
  const isBrowser =
    typeof window !== "undefined" && typeof document !== "undefined";
  const isNode =
    typeof process !== "undefined" && Boolean(process.versions?.node);

  console.log("Running in Browser?", isBrowser);
  console.log("Running in Node.js?", isNode);
  if (isNode) {
    console.log("Node.js version:", process.version);
  }
}

// ============================================================================
// CONCEPT 7: Execution Context (Creation Phase vs Execution Phase) & Hoisting
// ============================================================================
// Whenever JS runs code, it creates an Execution Context containing:
//   - Variable / Lexical Environment (variables, functions, outer scope link)
//   - `this` binding
//
// Three types of Execution Contexts:
//   1. Global Execution Context (GEC) — top-level code
//      * Browser classic script: top-level `var` attaches to `window`;
//        `let`/`const` do NOT attach to `window`.
//      * Node.js CommonJS module: top-level variables are module-scoped.
//   2. Function Execution Context (FEC) — created on every function call,
//      pushed onto the Call Stack, and popped when the function returns.
//   3. Eval Execution Context — code inside `eval()` (avoid in production).
//
// Two Conceptual Phases:
//   Phase 1 — Creation Phase (Environment Setup):
//     - `var` bindings are created and initialized to `undefined`.
//     - `let` / `const` bindings are created but left UNINITIALIZED (TDZ!).
//     - Function declarations are created and initialized with the function.
//   Phase 2 — Execution Phase:
//     - Statements run line by line; assignments (`name = "Rishabh"`) happen.
//     - Accessing `let`/`const` before their declaration line throws a
//       `ReferenceError` (Temporal Dead Zone).
//     - Calling a `var` function expression before its assignment line calls
//       `undefined()`, throwing `TypeError: fn is not a function`.
//
// Nested Function Execution Context Stack:
//   Global EC -> first() EC -> second() EC -> third() EC
//   (unwinds in reverse: third -> second -> first -> Global)

console.log("\n=== CONCEPT 7: Creation Phase, Execution Phase & Hoisting ===");
{
  // 1. `var` vs `let`/`const` hoisting in the same block scope
  console.log("var before assignment:", hoistedVar); // undefined
  var hoistedVar = "Rishabh";
  console.log("var after assignment :", hoistedVar); // "Rishabh"

  try {
    // Accessing `tdzLet` before `let tdzLet` is evaluated throws ReferenceError
    console.log(tdzLet);
  } catch (err) {
    console.log("let in TDZ throws:", err.name, "-", err.message);
  }
  let tdzLet = 10;
  console.log("let after declaration:", tdzLet);

  // 2. Function Declaration vs Function Expression
  console.log("Function declaration before line:", sayHi());
  function sayHi() {
    return "Hello Rishabh (hoisted function declaration)";
  }

  try {
    // `exprFn` exists as `undefined` from Creation Phase; calling it throws TypeError
    exprFn();
  } catch (err) {
    console.log("var function expression early call:", err.name, "-", err.message);
  }
  var exprFn = function () {
    return "Hello from expression";
  };
  console.log("Function expression after line:", exprFn());
}

// ============================================================================
// SECTION 8: Putting Everything Together
// ============================================================================
// Single program combining:
//   - Single-threaded Call Stack execution
//   - Dynamic typing & template literals
//   - Functions as values & Nested Function Execution Contexts
//   - Lexical Scope & Closure (`introduce` remembers `name` & `role`)

console.log("\n=== SECTION 8: Putting Everything Together ===");
{
  var company = "Cyfuture";

  function employee(name) {
    let role = "Software Engineer";

    function introduce() {
      console.log(`My name is ${name}, I work at ${company}`);
      console.log(`My role is ${role}`);
    }

    introduce();
  }

  employee("Rishabh");
}

// ============================================================================
// SECTION 9: Connected Concepts — What to Study Next
// ============================================================================
//   1. Call Stack & Execution Context  (See 1.08 - 1.12, 2.02)
//   2. Hoisting, var/let/const, TDZ    (See 1.02, 1.11, 1.12)
//   3. Scope Chain & Closures          (See 1.08, 1.09, 1.10, 1.13)
//   4. `this`, call, apply, bind       (See 1.20, 1.21)
//   5. Prototypes & Inheritance        (See 1.38, 1.39, 1.40)
//   6. Event Loop & Async/Await        (See 2.01 - 2.06)

// ============================================================================
// SECTION 10: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does single-threaded mean in JavaScript?
//     -> One main Call Stack executes synchronous JS one task at a time;
//        the runtime handles async I/O & timers via queues + Event Loop.
//
// Q2: What is the output of: `console.log(a); var a = 10;`?
//     -> `undefined` (created and initialized to undefined in Creation Phase).
//
// Q3: Where does an ordinary object's missing property lookup continue?
//     -> Up its `[[Prototype]]` chain until found or `null` is reached.
//
// Q4: What is JIT compilation?
//     -> Compiling hot code paths into optimized machine code at runtime.
//
// Q5: What happens when `let` is accessed before its declaration line?
//     -> Throws `ReferenceError` due to the Temporal Dead Zone (TDZ).
//
// Q6 (Bonus Coding): Write a reliable `getExactType(value)` helper that fixes
//     `typeof null === "object"` and distinguishes arrays, Dates, and NaN.

console.log("\n=== SECTION 10: Quiz Verification & Exact Type Helper ===");
{
  function getExactType(value) {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    if (Number.isNaN(value)) return "NaN";
    return Object.prototype.toString.call(value).slice(8, -1).toLowerCase();
  }

  console.log("Q6 null   ->", getExactType(null));
  console.log("Q6 []     ->", getExactType([1, 2]));
  console.log("Q6 NaN    ->", getExactType(NaN));
  console.log("Q6 Date   ->", getExactType(new Date()));
  console.log("Q6 Object ->", getExactType({}));
}
