/**
 * @Topic 1.37 Object.freeze() vs Object.seal()
 * @Summary Comparing Object.preventExtensions(), Object.seal(), and
 *   Object.freeze() — shallow vs deep immutability and strict mode behavior.
 */

console.log("=== 1.37 Object.freeze() vs Object.seal() ===");

// -----------------------------------------------------------------------------
// Q1: Compare `Object.preventExtensions()`, `Object.seal()`, and
//     `Object.freeze()`.
// Answer:
// 1. `Object.preventExtensions(obj)`:
//    - Cannot ADD new properties.
//    - CAN modify existing values and CAN delete existing properties.
// 2. `Object.seal(obj)`:
//    - Cannot ADD or DELETE properties (sets `configurable: false` on all keys).
//    - CAN still MODIFY values of existing writable properties.
// 3. `Object.freeze(obj)`:
//    - Cannot ADD, DELETE, OR MODIFY existing properties (sets `writable: false`
//      and `configurable: false` on data properties).
// - All three are irreversible once applied!
// -----------------------------------------------------------------------------
const sealed = Object.seal({ name: "Rishu", age: 25 });
sealed.age = 26; // Allowed!
sealed.city = "Delhi"; // Ignored silently in sloppy mode
delete sealed.name; // Ignored silently in sloppy mode
console.log("Q1 sealed after edits:", sealed); // { name: 'Rishu', age: 26 }

const frozen = Object.freeze({ name: "Rishu", age: 25 });
frozen.age = 99; // Ignored silently in sloppy mode
frozen.city = "Delhi"; // Ignored
delete frozen.name; // Ignored
console.log("Q1 frozen after edits:", frozen); // { name: 'Rishu', age: 25 }

// -----------------------------------------------------------------------------
// Q2: What happens when you try to mutate a frozen/sealed object in `"use strict"`
//     mode vs sloppy mode?
// Answer:
// - In sloppy mode: invalid mutations/deletions fail SILENTLY (and `delete`
//   returns `false`).
// - In strict mode (`"use strict"`): invalid mutations, additions, or deletions
//   throw a `TypeError` immediately!
// -----------------------------------------------------------------------------
(function strictCheck() {
  "use strict";
  const cfg = Object.freeze({ port: 3000 });
  try {
    cfg.port = 8080;
  } catch (err) {
    console.log("Q2 strict freeze mutation error:", err.name, "-", err.message);
  }
})();

// -----------------------------------------------------------------------------
// Q3: Is `Object.freeze()` shallow or deep? How do you implement `deepFreeze`?
// Answer:
// - `Object.freeze()` is SHALLOW! Nested objects/arrays inside a frozen object
//   remain mutable unless recursively frozen.
// -----------------------------------------------------------------------------
const shallowFrozen = Object.freeze({ user: { role: "viewer" } });
shallowFrozen.user.role = "admin"; // Mutates nested object!
console.log("Q3 shallowFrozen nested role:", shallowFrozen.user.role); // "admin"

function deepFreeze(obj) {
  if (obj === null || typeof obj !== "object") return obj;
  Object.freeze(obj);
  for (const key of Reflect.ownKeys(obj)) {
    const val = obj[key];
    if (val !== null && (typeof val === "object" || typeof val === "function") && !Object.isFrozen(val)) {
      deepFreeze(val);
    }
  }
  return obj;
}

const immutableConfig = deepFreeze({ api: { retries: 3 }, tags: ["prod"] });
immutableConfig.api.retries = 10; // Ignored
console.log("Q3 deepFrozen retries:", immutableConfig.api.retries); // 3
console.log("Q3 isFrozen nested:", Object.isFrozen(immutableConfig.tags)); // true

// -----------------------------------------------------------------------------
// Q4: What is the difference between `const` and `Object.freeze()`?
// Answer:
// - `const` prevents REASSIGNING the variable binding (`obj = {}` throws
//   TypeError), NOT mutating the object's properties (`obj.a = 2` still works).
// - `Object.freeze()` prevents mutating the OBJECT's own properties, though a
//   `let` variable holding a frozen object can still be reassigned to a new object.
// -----------------------------------------------------------------------------
let holder = Object.freeze({ x: 1 });
holder = { x: 2 }; // `let` binding can still be reassigned
console.log("Q4 reassigned let holder:", holder);

// -----------------------------------------------------------------------------
// Q5: How do you check whether an object is frozen, sealed, or extensible, and
//     what does `Object.freeze(arr)` do to an Array?
// Answer:
// - Use `Object.isFrozen(obj)`, `Object.isSealed(obj)`, `Object.isExtensible(obj)`.
// - Note: a frozen object is ALSO sealed (`Object.isSealed(frozen) === true`)
//   and non-extensible (`Object.isExtensible(frozen) === false`).
// - Freezing an Array locks its indices AND its `length` property (`arr.push`
//   throws a `TypeError` even in sloppy mode because `push` tries to define
//   index/length!).
// -----------------------------------------------------------------------------
const frozenArr = Object.freeze([1, 2, 3]);
console.log("Q5 isFrozen / isSealed / isExtensible:", Object.isFrozen(frozenArr), Object.isSealed(frozenArr), Object.isExtensible(frozenArr));
try {
  frozenArr.push(4);
} catch (err) {
  console.log("Q5 push on frozen array:", err.name, "-", err.message);
}
