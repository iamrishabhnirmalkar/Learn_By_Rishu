/**
 * ============================================================================
 * 1.37 Object.freeze() vs Object.seal() — Complete Deep Explanation
 * ============================================================================
 *
 * JavaScript provides three built-in object locking levels:
 * `Object.preventExtensions()`, `Object.seal()`, and `Object.freeze()`.
 * Knowing how they change property descriptors (`writable`, `configurable`),
 * how they behave in strict vs sloppy mode, and why `freeze` is shallow
 * prevents false assumptions about immutability.
 *
 * We will break this topic into 6 core concepts:
 *   1. Three Locking Levels: `preventExtensions` vs `seal` vs `freeze`
 *   2. Property Descriptors Under the Hood & Strict vs Sloppy Mode Errors
 *   3. Shallow Nature of `Object.freeze()` & Writing `deepFreeze()`
 *   4. `const` vs `Object.freeze()` (Binding Lock vs Heap Object Lock)
 *   5. Special Cases: Frozen Arrays, Accessor Getters/Setters, & Symbols
 *   6. Checking Lock State (`isExtensible`, `isSealed`, `isFrozen`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.37-object-freeze-vs-object-seal.js
 */

// ============================================================================
// CONCEPT 1: Three Locking Levels Compared
// ============================================================================
// Each level strictly tightens restrictions and is IRREVERSIBLE once applied:
//
//   +---------------------------+----------+-----------+-------------+
//   | Operation                 | prevent  | seal()    | freeze()    |
//   |                           | Extensions|          |             |
//   +---------------------------+----------+-----------+-------------+
//   | Add new properties?       | NO       | NO        | NO          |
//   | Delete existing props?    | YES      | NO        | NO          |
//   | Modify existing values?   | YES      | YES       | NO          |
//   | Reconfigure descriptors?  | YES      | NO        | NO          |
//   | Change `[[Prototype]]`?   | NO       | NO        | NO          |
//   +---------------------------+----------+-----------+-------------+
//
// Hierarchy:
//   Normal Object -> preventExtensions() -> seal() -> freeze()
//   Every frozen object is ALSO sealed and non-extensible!

console.log("=== CONCEPT 1: preventExtensions vs seal vs freeze ===");
{
  const extLocked = Object.preventExtensions({ a: 1, b: 2 });
  extLocked.c = 3; // blocked
  delete extLocked.b; // allowed!
  extLocked.a = 10; // allowed!
  console.log("preventExtensions:", extLocked); // { a: 10 }

  const sealed = Object.seal({ name: "Rishu", age: 25 });
  sealed.age = 26; // allowed!
  sealed.city = "Delhi"; // blocked
  delete sealed.name; // blocked
  console.log("seal             :", sealed); // { name: 'Rishu', age: 26 }

  const frozen = Object.freeze({ name: "Rishu", age: 25 });
  frozen.age = 99; // blocked
  frozen.city = "Delhi"; // blocked
  delete frozen.name; // blocked
  console.log("freeze           :", frozen); // { name: 'Rishu', age: 25 }
}

// ============================================================================
// CONCEPT 2: Property Descriptors & Strict vs Sloppy Mode
// ============================================================================
// How do `seal` and `freeze` actually work internally?
//   - `Object.preventExtensions(obj)`: sets internal `[[Extensible]] = false`.
//   - `Object.seal(obj)`: sets `[[Extensible]] = false` AND flips
//     `configurable: false` on every own property (cannot delete or redefine).
//   - `Object.freeze(obj)`: does everything `seal()` does AND flips
//     `writable: false` on all own DATA properties!
//
// Sloppy Mode vs `"use strict"` (ESM & ES6 `class` bodies are ALWAYS strict!):
//   - In sloppy mode: invalid writes/additions/deletions FAIL SILENTLY!
//   - In strict mode: invalid writes/additions/deletions throw `TypeError`!

console.log("\n=== CONCEPT 2: Descriptors & Strict Mode TypeError ===");
{
  const sample = Object.freeze({ port: 3000 });
  console.log("Frozen descriptor:", Object.getOwnPropertyDescriptor(sample, "port"));
  // { value: 3000, writable: false, enumerable: true, configurable: false }

  (function runStrict() {
    "use strict";
    try {
      sample.port = 8080;
    } catch (err) {
      console.log("Strict mode mutation:", err.name, "-", err.message);
    }
  })();
}

// ============================================================================
// CONCEPT 3: `Object.freeze()` is Shallow + Cycle-Safe `deepFreeze()`
// ============================================================================
// Just like spread `{...obj}`, `Object.freeze()` ONLY freezes direct own
// properties! Nested objects and arrays remain completely mutable unless
// recursively frozen.
//
// In `deepFreeze(obj)`:
//   - Freeze the current object FIRST (or track via `Object.isFrozen` / `WeakSet`
//     to avoid infinite recursion on circular references!).
//   - Recurse using `Reflect.ownKeys(obj)` so Symbol-keyed nested objects are
//     frozen too!

console.log("\n=== CONCEPT 3: Shallow Trap & Cycle-Safe deepFreeze ===");
{
  const shallowFrozen = Object.freeze({ user: { role: "viewer" } });
  shallowFrozen.user.role = "admin"; // mutates nested object!
  console.log("Shallow frozen mutated nested:", shallowFrozen.user.role); // "admin"

  function deepFreeze(obj, seen = new WeakSet()) {
    if (obj === null || (typeof obj !== "object" && typeof obj !== "function")) {
      return obj;
    }
    if (seen.has(obj)) return obj;
    seen.add(obj);

    Object.freeze(obj);
    for (const key of Reflect.ownKeys(obj)) {
      deepFreeze(obj[key], seen);
    }
    return obj;
  }

  const config = { api: { retries: 3 }, tags: ["prod"] };
  config.self = config; // circular!
  deepFreeze(config);

  config.api.retries = 99; // ignored in sloppy mode
  console.log("deepFreeze retries intact:", config.api.retries); // 3
  console.log("deepFreeze nested tags   :", Object.isFrozen(config.tags)); // true
}

// ============================================================================
// CONCEPT 4: `const` vs `Object.freeze()` (Binding vs Value)
// ============================================================================
// Mental Model Diagram:
//
//   const obj = { count: 1 };          let obj = Object.freeze({ count: 1 });
//   +-------+                          +-------+
//   |  obj  | ==LOCKED==> { count: 1 } |  obj  | --rebindable--> { count: 1 }
//   +-------+             (MUTABLE!)   +-------+                   (LOCKED!)
//
// - `const` locks the VARIABLE BINDING (`obj = {}` throws `TypeError`), NOT
//   the object's properties (`obj.count = 2` succeeds!).
// - `Object.freeze()` locks the OBJECT in heap memory, NOT the variable (`let`
//   can still be reassigned to another object!).
// - Combine BOTH `const cfg = Object.freeze(...)` for true top-level safety.

console.log("\n=== CONCEPT 4: const vs Object.freeze() ===");
{
  const constMutable = { count: 1 };
  constMutable.count = 2; // works!
  console.log("const object mutated:", constMutable.count); // 2

  let letFrozen = Object.freeze({ count: 1 });
  letFrozen = { count: 99 }; // rebinding `let` works!
  console.log("let holding frozen reassigned:", letFrozen.count); // 99
}

// ============================================================================
// CONCEPT 5: Special Cases — Frozen Arrays, Accessors, & Symbols
// ============================================================================
// 1. Freezing an Array (`Object.freeze([1, 2])`):
//    Locks every numeric index AND locks `length` (`writable: false`)!
//    Calling `.push(3)` or `.pop()` throws `TypeError` EVEN in sloppy mode
//    because `Array.prototype.push` performs property definition internally.
// 2. Accessor Properties (`get` / `set`):
//    `Object.freeze` marks accessor properties `configurable: false`, NOT
//    `writable: false` (accessors don't have `writable`). A setter can STILL run
//    and mutate external/private closure state!
// 3. Symbol keys:
//    `Object.freeze` locks Symbol-keyed properties too.

console.log("\n=== CONCEPT 5: Frozen Arrays & Accessor Properties ===");
{
  const frozenArr = Object.freeze([1, 2, 3]);
  try {
    frozenArr.push(4);
  } catch (err) {
    console.log("push on frozen array (even sloppy!):", err.name, "-", err.message);
  }

  let internalCount = 0;
  const withSetter = Object.freeze({
    get count() {
      return internalCount;
    },
    set count(v) {
      internalCount = v; // accessor still runs even when frozen!
    },
  });
  withSetter.count = 42;
  console.log("Frozen object setter still ran:", withSetter.count); // 42
}

// ============================================================================
// CONCEPT 6: Checking Lock State (`isExtensible`, `isSealed`, `isFrozen`)
// ============================================================================
// Nuance: An EMPTY object `{}` that is non-extensible (`Object.preventExtensions({})`)
// is ALSO vacuously sealed AND frozen because it has zero properties that could
// be writable or configurable!

console.log("\n=== CONCEPT 6: Inspection & Vacuous Frozen Empty Object ===");
{
  const obj = Object.freeze({ x: 1 });
  console.log("obj -> extensible / sealed / frozen:", {
    isExtensible: Object.isExtensible(obj), // false
    isSealed: Object.isSealed(obj), // true
    isFrozen: Object.isFrozen(obj), // true
  });

  const emptyLocked = Object.preventExtensions({});
  console.log("empty preventExtensions isFrozen?:", Object.isFrozen(emptyLocked)); // true!
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Creating an immutable runtime environment registry combining `const` and
// cycle-safe `deepFreeze`.
//
// Concept Summary Table:
//   +--------------------+-------+--------+--------+-----------------------------+
//   | Lock               | Add?  | Delete?| Edit?  | Strict Mode Error           |
//   +--------------------+-------+--------+--------+-----------------------------+
//   | `const` (binding)  | Yes   | Yes    | Yes    | `TypeError` on reassignment |
//   | `preventExtensions`| No    | Yes    | Yes    | `TypeError` on add          |
//   | `Object.seal()`    | No    | No     | Yes    | `TypeError` on add/delete   |
//   | `Object.freeze()`  | No    | No     | No     | `TypeError` on any mutation |
//   +--------------------+-------+--------+--------+-----------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function freezeConfig(raw) {
    const visited = new WeakSet();
    const walk = (node) => {
      if (node && (typeof node === "object" || typeof node === "function") && !visited.has(node)) {
        visited.add(node);
        Object.freeze(node);
        for (const k of Reflect.ownKeys(node)) walk(node[k]);
      }
      return node;
    };
    return walk(raw);
  }

  const ENV = freezeConfig({
    mode: "production",
    endpoints: ["https://api.v1.local"],
    limits: { timeoutMs: 3000 },
  });

  (() => {
    "use strict";
    try {
      ENV.limits.timeoutMs = 100;
    } catch (err) {
      console.log("Protected nested config:", err.name, "-", err.message);
    }
  })();
  console.log("ENV still intact:", ENV);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. var, let, and const          (See 1.02-var-let-and-const.js)
//   2. Shallow Copy vs Deep Copy    (See 1.31-shallow-copy-vs-deep-copy.js)
//   3. Object & Array Methods       (See 1.32-object-and-array-methods.js)
//   4. Classes & Private `#` Fields (See 1.40-classes-and-inheritance.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Can you modify `obj.age` after `Object.seal(obj)`?
//     -> YES (if `age` was writable); `seal` blocks adding/deleting keys, not
//        updating existing writable values.
//
// Q2: Can you delete `obj.age` after `Object.preventExtensions(obj)`?
//     -> YES (`preventExtensions` only blocks adding new properties).
//
// Q3: What happens if you call `[1, 2].push(3)` on a frozen array?
//     -> Throws `TypeError` even outside strict mode.
//
// Q4: What does `Object.isSealed(Object.freeze({ a: 1 }))` return?
//     -> `true` (every frozen object is also sealed and non-extensible).
//
// Q5: What does `Object.isFrozen(Object.preventExtensions({}))` return?
//     -> `true` (empty non-extensible object has no mutable/configurable keys).
//
// Q6 (Coding): Write `cloneAndUpdateFrozen(frozenObj, patch)` that safely
//     produces a new frozen object with updated top-level keys without mutating
//     the original.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const sealedObj = Object.seal({ age: 20 });
  sealedObj.age = 21;
  console.log("Q1 sealed updated age:", sealedObj.age); // 21

  console.log("Q4 isSealed on frozen:", Object.isSealed(Object.freeze({ a: 1 }))); // true
  console.log("Q5 empty preventExtensions isFrozen:", Object.isFrozen(Object.preventExtensions({}))); // true

  function cloneAndUpdateFrozen(frozenObj, patch) {
    return Object.freeze({ ...frozenObj, ...patch });
  }
  const v1 = Object.freeze({ theme: "dark", retries: 3 });
  const v2 = cloneAndUpdateFrozen(v1, { retries: 5 });
  console.log("Q6 v1:", v1, "| v2 (frozen):", v2, Object.isFrozen(v2));
}
