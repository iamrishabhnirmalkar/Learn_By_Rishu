/**
 * ============================================================================
 * 1.38 Prototype — Complete Deep Explanation
 * ============================================================================
 *
 * Unlike class-based languages (Java, C++) that copy blueprint definitions
 * into instances, JavaScript uses Prototypes — live delegation links between
 * objects. Understanding `[[Prototype]]` vs `.prototype` unlocks `new`,
 * `instanceof`, `class`, and property lookup bugs.
 *
 * We will break this topic into 6 core concepts:
 *   1. `[[Prototype]]` vs `.prototype` vs `__proto__` (The Prototype Triangle)
 *   2. Prototype Chain Lookup & Where It Ends (`Object.prototype` -> `null`)
 *   3. Property Shadowing & The Read-Only / Setter Prototype Trap
 *   4. Memory Efficiency: Prototype Methods vs Per-Instance Methods
 *   5. Special Cases: Arrow Functions, Primitives Boxing, & `Object.create(null)`
 *   6. Why Mutating Built-in Prototypes (`Array.prototype`) Is Dangerous
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.38-prototype.js
 */

// ============================================================================
// CONCEPT 1: `[[Prototype]]` vs `.prototype` vs `__proto__`
// ============================================================================
// This is the #1 confusion in JavaScript interviews:
//
//   1. `[[Prototype]]` (internal slot):
//      Every JS object has a hidden internal link `[[Prototype]]` pointing to
//      another object (or `null`) from which it inherits properties.
//      * Standard way to read it: `Object.getPrototypeOf(obj)`.
//      * `__proto__` is a legacy getter/setter on `Object.prototype` that reads
//        `[[Prototype]]` — avoid it in modern production code!
//
//   2. `Fn.prototype` (regular property on constructor functions):
//      ONLY constructor functions (and classes) have a `.prototype` property.
//      It is NOT `Fn`'s own prototype! Rather, it is the blueprint object that
//      becomes the `[[Prototype]]` of every instance created by `new Fn()`.
//
// The Prototype Triangle Diagram:
//
//   function Person(name) { this.name = name; }
//   const p1 = new Person("Rishu");
//
//     Person (constructor fn)            Person.prototype
//     +--------------------+             +-----------------------------+
//     | .prototype --------+-----------> | greet: function() {...}     |
//     | [[Prototype]]      |             | constructor: Person --------+--+
//     +--------------------+             | [[Prototype]]: Object.proto |  |
//               ^                        +-----------------------------+  |
//               |                                       ^                 |
//               +---------------------------------------+-----------------+
//                                                       |
//     p1 (instance)                                     |
//     +--------------------+                            |
//     | name: "Rishu"      |                            |
//     | [[Prototype]] -----+----------------------------+
//     +--------------------+

console.log("=== CONCEPT 1: [[Prototype]] vs Fn.prototype ===");
{
  function Person(name) {
    this.name = name;
  }
  Person.prototype.greet = function () {
    return `Hi, I'm ${this.name}`;
  };

  const p1 = new Person("Rishu");

  console.log(
    "Object.getPrototypeOf(p1) === Person.prototype:",
    Object.getPrototypeOf(p1) === Person.prototype
  ); // true
  console.log(
    "Person.prototype.constructor === Person:",
    Person.prototype.constructor === Person
  ); // true
  console.log(
    "Object.getPrototypeOf(Person) === Function.prototype:",
    Object.getPrototypeOf(Person) === Function.prototype
  ); // true!
  console.log("p1.greet():", p1.greet());
}

// ============================================================================
// CONCEPT 2: Prototype Chain Lookup & End of Chain (`null`)
// ============================================================================
// When you READ `p1.toString`:
//   Step 1: Check `p1`'s OWN properties -> not found.
//   Step 2: Follow `p1.[[Prototype]]` (`Person.prototype`) -> not found.
//   Step 3: Follow `Person.prototype.[[Prototype]]` (`Object.prototype`) -> FOUND!
//   Step 4: If you ask for `p1.unknownProp`, JS continues to
//           `Object.prototype.[[Prototype]]`, which is `null`, and returns `undefined`.
//
// Full Chain:
//   `p1` -> `Person.prototype` -> `Object.prototype` -> `null`

console.log("\n=== CONCEPT 2: Prototype Chain Lookup ===");
{
  function User(name) {
    this.name = name;
  }
  const u = new User("Alex");

  console.log("Own 'name'?       ", Object.hasOwn(u, "name")); // true
  console.log("Own 'toString'?   ", Object.hasOwn(u, "toString")); // false
  console.log("u.toString() works:", typeof u.toString); // "function" (from Object.prototype)
  console.log("Top of chain      :", Object.getPrototypeOf(Object.prototype)); // null
  console.log("Missing prop      :", u.doesNotExist); // undefined
}

// ============================================================================
// CONCEPT 3: Property Shadowing & The Read-Only / Setter Trap
// ============================================================================
// Normal Case (Writable data property on prototype):
//   - Reading `p2.species` resolves to `Person.prototype.species` ("Human").
//   - Assigning `p2.species = "Cyborg"` does NOT mutate `Person.prototype`!
//     Instead, it creates a NEW OWN property `"species"` on `p2` that SHADOWS
//     the prototype property. `p1.species` remains `"Human"`.
//
// Subtle Spec Trap (Non-writable or Setter property on prototype!):
//   - If `Proto.locked = "X"` is defined with `writable: false`, then writing
//     `child.locked = "Y"` does NOT create an own shadowing property! It fails
//     silently (or throws `TypeError` in strict mode)!
//   - If `Proto` has a `set prop(v)` accessor, `child.prop = v` invokes the
//     setter instead of creating an own property!

console.log("\n=== CONCEPT 3: Shadowing & Read-Only Prototype Trap ===");
{
  function Hero(name) {
    this.name = name;
  }
  Hero.prototype.universe = "Earth";

  const h1 = new Hero("Rishu");
  const h2 = new Hero("Nova");
  h2.universe = "Mars"; // shadows prototype property on h2 ONLY

  console.log("h2.universe:", h2.universe, "| own?", Object.hasOwn(h2, "universe")); // Mars | true
  console.log("h1.universe:", h1.universe, "| own?", Object.hasOwn(h1, "universe")); // Earth | false

  // Read-only prototype property prevents shadowing via `=`
  const proto = {};
  Object.defineProperty(proto, "fixed", { value: 100, writable: false });
  const child = Object.create(proto);
  child.fixed = 200; // fails silently in sloppy mode; does NOT shadow!
  console.log("After child.fixed = 200 -> child.fixed:", child.fixed, "| own?", Object.hasOwn(child, "fixed")); // 100 | false
}

// ============================================================================
// CONCEPT 4: Memory Efficiency (Prototype vs Constructor Methods)
// ============================================================================
// Bad (wastes memory):
//   function BadUser(name) {
//     this.name = name;
//     this.sayHi = function() { return this.name; }; // new closure per instance!
//   }
//   10,000 instances = 10,000 duplicate function objects in heap!
//
// Good (shared prototype method):
//   GoodUser.prototype.sayHi = function() { return this.name; };
//   10,000 instances = 1 shared function object, with `this` bound dynamically at
//   call time (`u1.sayHi()` -> `this` is `u1`).

console.log("\n=== CONCEPT 4: Shared Prototype Method vs Per-Instance ===");
{
  function BadUser(name) {
    this.name = name;
    this.sayHi = () => this.name;
  }
  function GoodUser(name) {
    this.name = name;
  }
  GoodUser.prototype.sayHi = function () {
    return this.name;
  };

  const b1 = new BadUser("A");
  const b2 = new BadUser("B");
  const g1 = new GoodUser("A");
  const g2 = new GoodUser("B");

  console.log("BadUser shares sayHi? ", b1.sayHi === b2.sayHi); // false
  console.log("GoodUser shares sayHi?", g1.sayHi === g2.sayHi); // true
}

// ============================================================================
// CONCEPT 5: Arrow Functions, Primitive Auto-Boxing, & `Object.create(null)`
// ============================================================================
// 1. Arrow Functions:
//    Arrow functions do NOT have a `.prototype` property (`arrow.prototype === undefined`)
//    and have no `[[Construct]]` internal method (`new arrow()` throws `TypeError`).
// 2. Primitive Auto-Boxing:
//    Why does `"hello".toUpperCase()` work if strings are primitives?
//    When accessing a property on a primitive (`"hello"`, `42`, `true`), JS
//    temporarily boxes it into `new String("hello")` -> looks up `String.prototype`
//    -> returns result -> discards the temporary wrapper!
// 3. `Object.create(null)`:
//    Creates a pure dictionary with `[[Prototype]] === null` — NO `toString`,
//    NO `hasOwnProperty`, NO `__proto__` pollution!

console.log("\n=== CONCEPT 5: Arrow Functions, Boxing, & Null-Prototype ===");
{
  const arrow = () => {};
  console.log("arrow.prototype:", arrow.prototype); // undefined

  console.log(
    "String proto matches String.prototype?",
    Object.getPrototypeOf("abc") === String.prototype
  ); // true (via auto-boxing)

  const safeDict = Object.create(null);
  safeDict["__proto__"] = "harmless value"; // stored as normal key!
  console.log("Null-proto dict prototype:", Object.getPrototypeOf(safeDict)); // null
  console.log("safeDict.toString        :", safeDict.toString); // undefined
}

// ============================================================================
// CONCEPT 6: Why Mutating Built-In Prototypes Is Dangerous
// ============================================================================
// Adding methods like `Array.prototype.myHelper = ...` ("monkey patching"):
//   1. Pollutes `for...in` loops across the entire app (unless made non-enumerable).
//   2. Can collide with future ECMAScript standards (e.g., MooTools broke `Array.prototype.flatten`,
//      forcing TC39 to rename it to `.flat()`!).
//   3. Hurts engine optimizations on shared prototypes.
//   Prefer standalone utility functions or subclasses instead.

console.log("\n=== CONCEPT 6: Safe Prototype Inspection Helper ===");
{
  function getPrototypeChain(obj) {
    const chain = [];
    let current = Object.getPrototypeOf(obj);
    while (current !== null) {
      chain.push(current.constructor?.name || "(null-proto / anonymous)");
      current = Object.getPrototypeOf(current);
    }
    chain.push("null");
    return chain;
  }

  console.log("Chain of [1, 2]:", getPrototypeChain([1, 2])); // ['Array', 'Object', 'null']
  console.log("Chain of {}    :", getPrototypeChain({})); // ['Object', 'null']
  console.log("Chain of /a/   :", getPrototypeChain(/a/)); // ['RegExp', 'Object', 'null']
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Modeling a lightweight `Logger` constructor with prototype-shared formatting
// and per-instance level shadowing.
//
// Concept Summary Table:
//   +---------------------------+----------------------------------------------+
//   | Concept                   | Key Rule                                     |
//   +---------------------------+----------------------------------------------+
//   | `Object.getPrototypeOf`   | Standard way to inspect `[[Prototype]]`      |
//   | `Fn.prototype`            | Blueprint linked to `new Fn()` instances     |
//   | Property shadowing        | `inst.x = v` creates own prop (unless RO)    |
//   | `Object.create(null)`     | Pure dictionary with no `Object.prototype`   |
//   +---------------------------+----------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function Logger(service) {
    this.service = service;
  }
  Logger.prototype.level = "INFO";
  Logger.prototype.log = function (msg) {
    return `[${this.level}] (${this.service}): ${msg}`;
  };

  const authLog = new Logger("Auth");
  const dbLog = new Logger("DB");
  dbLog.level = "DEBUG"; // shadows prototype default only for `dbLog`

  console.log(authLog.log("User signed in"));
  console.log(dbLog.log("Query took 4ms"));
  console.log("Shared log fn?", authLog.log === dbLog.log); // true
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Prototypal Inheritance & `new` (See 1.39-prototypal-inheritance.js)
//   2. ES6 Classes & `super`          (See 1.40-classes-and-inheritance.js)
//   3. The `this` Keyword             (See 1.20-the-this-keyword.js)
//   4. Object.hasOwn & `for...in`     (See 1.32-object-and-array-methods.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What is `Object.getPrototypeOf(Object.prototype)`?
//     -> `null` (the top/end of the prototype chain).
//
// Q2: What is `typeof (() => {}).prototype`?
//     -> `"undefined"` (arrow functions have no `.prototype`).
//
// Q3: If `A.prototype.x = 1` and `const a = new A(); a.x = 2;`, what happens to
//     `A.prototype.x`?
//     -> It stays `1`! `a.x = 2` creates an own shadowing property on `a`.
//
// Q4: What does `Object.getPrototypeOf(Array)` equal?
//     -> `Function.prototype` (because `Array` itself is a constructor function!).
//
// Q5: Why does `Object.create(null).hasOwnProperty("k")` throw a TypeError?
//     -> Its `[[Prototype]]` is `null`, so it does not inherit from `Object.prototype`.
//
// Q6 (Coding): Write `hasInheritedProperty(obj, prop)` that returns `true` ONLY
//     if `prop` exists on `obj`'s prototype chain and is NOT an own property.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1:", Object.getPrototypeOf(Object.prototype)); // null
  console.log("Q4:", Object.getPrototypeOf(Array) === Function.prototype); // true

  function hasInheritedProperty(obj, prop) {
    return prop in obj && !Object.hasOwn(obj, prop);
  }
  const arr = [1, 2];
  console.log("Q6 'map' inherited on []:", hasInheritedProperty(arr, "map")); // true
  console.log("Q6 'length' inherited on []:", hasInheritedProperty(arr, "length")); // false (own!)
}
