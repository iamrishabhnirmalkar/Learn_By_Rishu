/**
 * ============================================================================
 * 1.19 Arrow Functions vs Normal Functions — Complete Deep Explanation
 * ============================================================================
 *
 * Arrow functions (`=>`, introduced in ES6) are NOT merely "shorter syntax"
 * for `function`. They have fundamentally different internal execution rules for
 * `this`, `arguments`, construction (`new`), and prototypes.
 *
 * We will break this topic into 6 core concepts:
 *   1. Syntax, Implicit Return & the Object-Literal Trap `x => ({ ... })`
 *   2. `this` Binding: Dynamic Call-Site vs Lexical Scope Capture
 *   3. Why `call()`, `apply()`, and `bind()` Cannot Rebind an Arrow's `this`
 *   4. `arguments` Object vs Rest Parameters (`...args`)
 *   5. Constructibility (`new`), `.prototype`, and Duplicate Parameters
 *   6. Choosing Right: When to Use Normal Functions vs Arrow Functions
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.19-arrow-functions-vs-normal-functions.js
 */

// ============================================================================
// CONCEPT 1: Syntax, Implicit Return & the Object-Literal Trap
// ============================================================================
// Arrow functions come in two body forms:
//   1. Concise Body (single expression, implicit `return`):
//        `const double = (n) => n * 2;`
//   2. Block Body (curly braces `{ ... }`, explicit `return` required):
//        `const double = (n) => { return n * 2; };`
//
// Classic Syntax Trap — Returning an Object Literal:
//   Writing `const makeUser = (id) => { id: id }` does NOT return `{ id }`!
//   The parser sees `{` right after `=>` and treats it as a **block body**
//   containing a JavaScript label `id:` and a statement `id;` — returning `undefined`!
//   Fix: Wrap the object literal in parentheses: `(id) => ({ id })`.
//
// Automatic Semicolon Insertion (ASI) Rule:
//   You CANNOT put a newline between parameters and `=>` (`(x)\n=> x` is a SyntaxError).

console.log("=== CONCEPT 1: Concise Body & Object Literal Trap ===");
{
  const brokenMake = (id) => {
    id: id; // Label `id:` inside a block! Returns undefined!
  };
  const fixedMake = (id) => ({ id });

  console.log("brokenMake(5):", brokenMake(5)); // undefined
  console.log("fixedMake(5) :", fixedMake(5)); // { id: 5 }
}

// ============================================================================
// CONCEPT 2: `this` Binding — Dynamic Call-Site vs Lexical Scope
// ============================================================================
// This is the #1 architectural difference between normal and arrow functions:
//
//   Normal Function:
//     Has its OWN dynamic `this` binding determined AT CALL TIME by *how* it
//     is invoked (`obj.fn()`, `new Fn()`, `fn.call(x)`, or standalone `fn()`).
//
//   Arrow Function:
//     Has NO `this` binding of its own! Instead, when `this` is referenced
//     inside an arrow function, JavaScript looks up `this` in the **enclosing
//     lexical scope** — just like looking up any normal closure variable!
//
// Mental Model:
//   Normal Function `this` -> "Who called me just now?"
//   Arrow Function `this`  -> "What was `this` in the room where I was born?"
//
// Classic Pitfall — Arrow Function as an Object Method:
//   Object literals `{ ... }` do NOT create a lexical `this` scope!
//   So `const obj = { count: 10, get: () => this.count }` captures the enclosing
//   module/global `this`, NOT `obj`!

console.log("\n=== CONCEPT 2: Dynamic `this` vs Lexical `this` ===");
{
  const counter = {
    count: 10,
    normalMethod() {
      return this.count; // `this` = `counter` at call time
    },
    arrowMethod: () => {
      // `this` comes from enclosing block/module scope, NOT `counter`!
      return this?.count;
    },
  };

  console.log("counter.normalMethod():", counter.normalMethod()); // 10
  console.log("counter.arrowMethod() :", counter.arrowMethod()); // undefined
}

// ============================================================================
// CONCEPT 3: Why `call()`, `apply()`, and `bind()` Do Not Rebind Arrow `this`
// ============================================================================
// Because an arrow function has no `[[ThisMode]]` slot for dynamic binding,
// calling `arrow.call(newObj, arg1)` or `arrow.bind(newObj)`:
//   - SILENTLY IGNORES `newObj` (no error thrown!)
//   - Still passes through the remaining arguments (`arg1`, ...)
//   - Always keeps the lexical `this` captured when the arrow was created.
//
// Wait: What if you want to change what `this` an arrow sees?
//   You must rebind the ENCLOSING normal function before it creates the arrow!

console.log("\n=== CONCEPT 3: `call/apply/bind` on Arrow Functions ===");
{
  function createGreeter() {
    // This arrow captures `createGreeter`'s `this` permanently
    return (prefix) => `${prefix}: ${this.label}`;
  }

  const arrow = createGreeter.call({ label: "LexicalParent" });
  console.log("Direct call                :", arrow("Direct")); // "Direct: LexicalParent"
  console.log("Attempt .call({Override})  :", arrow.call({ label: "Override" }, "Call")); // Still LexicalParent!
  console.log("Attempt .bind({Override})():", arrow.bind({ label: "Override" })("Bind")); // Still LexicalParent!
}

// ============================================================================
// CONCEPT 4: `arguments` Object vs Rest Parameters (`...args`)
// ============================================================================
// Normal Functions:
//   Automatically receive an array-like `arguments` object holding all arguments
//   passed at the call site.
//
// Arrow Functions:
//   Do NOT have their own `arguments` binding! Accessing `arguments` inside an
//   arrow function resolves lexically to the nearest enclosing NORMAL function's
//   `arguments` (or the Node CommonJS module wrapper `arguments`, or throws
//   `ReferenceError` in an ES Module / strict global scope).
//
// Modern Best Practice:
//   Always use Rest Parameters (`(...args) => ...`) which create a real Array
//   and work identically in both normal and arrow functions.

console.log("\n=== CONCEPT 4: `arguments` Inheritance Trap vs `...args` ===");
{
  function outer(a, b) {
    // Reads `outer`'s `arguments`, completely ignoring (999, 888)!
    const innerArrow = () => Array.from(arguments);
    return innerArrow(999, 888);
  }

  console.log("innerArrow(999, 888) reads outer's args:", outer(1, 2)); // [1, 2]

  const modernSum = (...nums) => nums.reduce((acc, n) => acc + n, 0);
  console.log("Rest params (...nums) sum:", modernSum(10, 20, 30)); // 60
}

// ============================================================================
// CONCEPT 5: Constructibility (`new`), `.prototype`, & Duplicate Parameters
// ============================================================================
// Under the Hood:
//   - Normal functions have internal `[[Construct]]` and a `.prototype` object,
//     so `new NormalFn()` creates an instance linked to `NormalFn.prototype`.
//   - Arrow functions lack `[[Construct]]` and have `arrowFn.prototype === undefined`.
//     Calling `new arrowFn()` throws `TypeError: arrowFn is not a constructor`.
//
// Other Spec Differences:
//   - Duplicate Parameters: `function f(a, a) {}` is allowed in sloppy normal
//     functions, but ALWAYS a `SyntaxError` in arrow functions (`(a, a) => a`).
//   - Generators / `yield`: Arrow functions CANNOT be generators (`*=>` does not exist).
//   - Hoisting: `function foo() {}` declarations hoist completely; arrow
//     functions assigned to `const`/`let` sit in the Temporal Dead Zone (TDZ).

console.log("\n=== CONCEPT 5: Constructors, `.prototype`, & Spec Rules ===");
{
  function NormalPerson(name) {
    this.name = name;
  }
  const ArrowPerson = (name) => {
    this.name = name;
  };

  console.log("NormalPerson.prototype exists?:", Boolean(NormalPerson.prototype)); // true
  console.log("ArrowPerson.prototype         :", ArrowPerson.prototype); // undefined

  const p = new NormalPerson("Rishu");
  console.log("new NormalPerson('Rishu'):", p.name);

  try {
    new ArrowPerson("Fail");
  } catch (err) {
    console.log("new ArrowPerson() throws :", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 6: Decision Guide — Normal vs Arrow Functions
// ============================================================================
//   USE NORMAL FUNCTIONS / METHOD SHORTHAND FOR:
//     1. Object methods (`{ greet() {} }`) & class methods
//     2. Constructors (`new Foo()`) & Prototype methods (`Foo.prototype.bar = ...`)
//     3. Dynamic `this` callbacks (DOM `btn.addEventListener("click", function() { this.disabled = true; })`)
//     4. Top-level named functions when hoisting or clear function declarations help
//     5. Generator functions (`function* gen() {}`)
//
//   USE ARROW FUNCTIONS FOR:
//     1. Array/Promise callbacks (`map`, `filter`, `reduce`, `.then`)
//     2. Nested callbacks inside methods/classes where you WANT to preserve
//        the outer `this` (replaces legacy `const self = this` or `.bind(this)`)
//     3. Short pure helpers, currying (`a => b => a + b`), and functional pipelines

console.log("\n=== CONCEPT 6: Arrow Callbacks Preserving Class `this` ===");
{
  class TaxCalculator {
    constructor(rate) {
      this.rate = rate;
    }
    applyToPrices(prices) {
      // Arrow callback lexically inherits `this` (the TaxCalculator instance)
      return prices.map((p) => Number((p * (1 + this.rate)).toFixed(2)));
    }
  }

  const calc = new TaxCalculator(0.18);
  console.log("Prices with 18% tax:", calc.applyToPrices([100, 200])); // [118, 236]
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a `TaskTimer` class where BOTH normal/class methods and arrow
// functions work in their ideal roles:
//   - Class methods use normal method semantics (`this` = instance)
//   - Nested `.map` / `.filter` callbacks use arrows (preserving `this.label`)
//   - Factory helper uses concise arrow returning an object literal `=> ({ ... })`
//
// Feature Comparison Table:
//   +------------------------+--------------------+--------------------+
//   | Feature                | Normal Function    | Arrow Function     |
//   +------------------------+--------------------+--------------------+
//   | `this` binding         | Dynamic (call-site)| Lexical (enclosing)|
//   | `call / apply / bind`  | Rebinds `this`     | `thisArg` ignored  |
//   | Own `arguments`        | Yes                | No (uses outer)    |
//   | `new` / `.prototype`   | Yes                | No (TypeError)     |
//   | Hoisted declaration    | Yes (`function x`) | No (expression)    |
//   | Duplicate params       | Sloppy mode only   | Never allowed      |
//   +------------------------+--------------------+--------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const makeTask = (title, mins) => ({ title, mins });

  class SprintPlanner {
    constructor(teamName, bufferMultiplier) {
      this.teamName = teamName;
      this.bufferMultiplier = bufferMultiplier;
    }

    // Normal method: needs dynamic `this` bound to the SprintPlanner instance
    estimateAll(...tasks) {
      // Arrow callback: inherits `this` from `estimateAll`, returns object via `({...})`
      return tasks.map((t) => ({
        team: this.teamName,
        title: t.title,
        bufferedMins: Math.round(t.mins * this.bufferMultiplier),
      }));
    }
  }

  const planner = new SprintPlanner("Core-UI", 1.25);
  console.log(
    "Estimated tasks:",
    planner.estimateAll(makeTask("Refactor auth", 40), makeTask("Write tests", 20))
  );
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. The `this` Keyword            -> See 1.20-the-this-keyword.js
//   2. call(), apply(), bind()       -> See 1.21-call-apply-bind.js
//   3. Rest & Spread Operators       -> See 1.26-rest-and-spread-operators.js
//   4. Anonymous Functions           -> See 1.18-anonymous-functions.js
//   5. Classes & Prototypes          -> See 1.38-prototype.js, 1.40-classes-and-inheritance.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `const f = x => { a: x }; f(10)` return?
//     -> `undefined` (`{ a: x }` is parsed as a block with label `a:`).
//
// Q2: What happens if you call `const fn = () => {}; new fn();`?
//     -> `TypeError: fn is not a constructor` (no `[[Construct]]`).
//
// Q3: If `const arrow = () => this.x` is created in strict/module scope where
//     `this` is `undefined`, what does `arrow.call({ x: 99 })` return?
//     -> Throws `TypeError` (reading `.x` of `undefined`) — `.call` cannot rebind arrow `this`!
//
// Q4: Inside `function outer(x) { return (() => arguments[0])(999); }`, what
//     does `outer(5)` return?
//     -> `5`! Arrow reads `outer`'s `arguments`.
//
// Q5: Does `const obj = { val: 42, getVal: () => this.val }` return `42`?
//     -> NO! Object literals do not create a `this` scope; `arrow` captures outer `this`.
//
// Q6 (Coding): Fix an object `timer` that currently loses `this` inside an inner
//     normal callback, using an arrow function cleanly.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function outer(x) {
    return (() => arguments[0])(999);
  }
  console.log("Q4 outer(5):", outer(5)); // 5

  const timer = {
    seconds: 15,
    formatAll(labels) {
      return labels.map((label) => `${label}: ${this.seconds}s`);
    },
  };
  console.log("Q6 timer:", timer.formatAll(["Warmup", "Run"]));
}
