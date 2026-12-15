/**
 * ============================================================================
 * 1.3 Data Types: Primitive vs Non-Primitive — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand JavaScript's type system at the memory and specification
 * level, so equality, mutation, copying, and parameter passing make complete
 * intuitive sense.
 *
 * We will break this topic into 7 core concepts:
 *   1. The 8 ECMAScript Data Types (7 Primitives + 1 Non-Primitive)
 *   2. Memory Model: Value Semantics vs Reference Semantics
 *   3. Primitive Immutability & Autoboxing (Temporary Wrapper Objects)
 *   4. Pass-by-Value vs Call-by-Sharing in Function Calls
 *   5. Equality & Edge Cases (`typeof null`, `NaN`, `+0/-0`, `Object.is`)
 *   6. Special Primitives: `Symbol` and `BigInt`
 *   7. Shallow References vs Deep Structural Equality
 *
 * Followed by:
 *   8. Putting Everything Together
 *   9. Connected Concepts — What to Study Next
 *  10. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.03-data-types-primitive-vs-non-primitive.js
 */

// ============================================================================
// CONCEPT 1: The 8 ECMAScript Data Types
// ============================================================================
// Every value in JavaScript belongs to exactly ONE of 8 data types defined by
// the ECMAScript specification:
//
// 1.1 The 7 Primitive Types (Atomic, Immutable, Compared by Value):
//   1. `string`    -> Textual UTF-16 character sequences ("hello", `hi`)
//   2. `number`    -> IEEE-754 double-precision 64-bit floats (42, 3.14, NaN, Infinity)
//   3. `bigint`    -> Arbitrary-precision integers (9007199254740993n)
//   4. `boolean`   -> Logical truth values (`true`, `false`)
//   5. `undefined` -> Declared/missing value not yet assigned
//   6. `null`      -> Intentional absence of an object/value
//   7. `symbol`    -> Unique, collision-free property identifier (`Symbol("id")`)
//
// 1.2 The 1 Non-Primitive Type (Composite, Mutable, Compared by Reference):
//   8. `object`    -> Collections of properties & behavior.
//                     Includes: plain `{}` objects, `Array`, `Function`, `Date`,
//                     `RegExp`, `Map`, `Set`, `Error`, `Promise`, etc.
//                     (Note: `typeof fn === "function"` is a special `typeof`
//                     tag for callable objects — functions are still objects!)

console.log("=== CONCEPT 1: All 8 Data Types & typeof ===");
{
  const samples = [
    ["string", "hello"],
    ["number", 42],
    ["bigint", 9007199254740991n],
    ["boolean", true],
    ["undefined", undefined],
    ["null (quirk!)", null],
    ["symbol", Symbol("id")],
    ["object", { role: "dev" }],
    ["array (object)", [1, 2, 3]],
    ["function (callable obj)", function greet() {}],
  ];

  for (const [label, val] of samples) {
    console.log(label.padEnd(24), "-> typeof:", typeof val);
  }
}

// ============================================================================
// CONCEPT 2: Memory Model — Value Semantics vs Reference Semantics
// ============================================================================
// Conceptual Memory Model (Stack vs Heap mental model):
//
// 2.1 Primitives (Value Semantics):
//   When you assign `let b = a`, JavaScript copies the VALUE itself.
//   Changing `b` has zero effect on `a`.
//
//     a = 10   ---> [ 10 ]
//     b = a    ---> [ 10 ]  (independent copy!)
//     b = 20   ---> a is still [ 10 ], b is [ 20 ]
//
// 2.2 Objects / Non-Primitives (Reference Semantics):
//   Variables do NOT store the object body directly; they store a REFERENCE
//   (memory pointer) to the object allocated on the Heap.
//   When you assign `const copyRef = original`, both variables hold a copy of
//   the SAME pointer!
//
//     original  ---\
//                   +---> Heap { name: "Rishu", level: 1 }
//     copyRef   ---/
//
//   Mutating `copyRef.level = 2` changes the shared Heap object seen by BOTH!
//
// Comparison Table:
//   +--------------------+-------------------------+--------------------------+
//   | Aspect             | Primitive               | Non-Primitive (Object)   |
//   +--------------------+-------------------------+--------------------------+
//   | Stored in variable | Direct value (concept.) | Reference (pointer)      |
//   | Mutability         | Immutable               | Mutable by default       |
//   | Assignment (`b=a`) | Copies the value        | Copies the reference     |
//   | `===` comparison   | Compares by value       | Compares by reference    |
//   +--------------------+-------------------------+--------------------------+

console.log("\n=== CONCEPT 2: Value Copy vs Reference Copy ===");
{
  // Value copy (Primitive)
  let scoreA = 100;
  let scoreB = scoreA;
  scoreB = 250;
  console.log("Primitives independent:", { scoreA, scoreB }); // 100, 250

  // Reference copy (Object)
  const userA = { name: "Rishu", level: 1 };
  const userB = userA; // Copies reference, NOT object!
  userB.level = 2;
  console.log("Objects share Heap target:", { userA, userB }); // Both level: 2
}

// ============================================================================
// CONCEPT 3: Primitive Immutability & Autoboxing (Wrapper Objects)
// ============================================================================
// Wait: if primitives have no properties or methods, why does `"hello".toUpperCase()`
// and `(42.567).toFixed(1)` work?!
//
// Answer: **Autoboxing (Implicit Object Wrapping)**!
// When you access a property or method on a primitive (`string`, `number`,
// `boolean`, `symbol`, `bigint`), JS temporarily creates a wrapper object:
//   1. `"hello".toUpperCase()`
//   2. Engine creates temporary `new String("hello")`
//   3. Calls `.toUpperCase()` -> returns NEW primitive string `"HELLO"`
//   4. Immediately discards the temporary wrapper object!
//
// Proof of Temporary Wrapper Destruction:
//   If you try `str.tag = "test"`, JS creates a temporary `String` wrapper,
//   sets `.tag` on that temporary wrapper (or throws `TypeError` in strict mode),
//   and immediately throws the wrapper away! Reading `str.tag` returns `undefined`.
//
// Note: NEVER write `new String("hi")` or `new Boolean(false)` in real code!
// `typeof new String("hi")` is `"object"`, and `Boolean(new Boolean(false))` is
// `true` because all objects are truthy!

console.log("\n=== CONCEPT 3: Primitive Immutability & Autoboxing ===");
{
  let greeting = "javascript";
  const upper = greeting.toUpperCase();
  console.log("Original primitive unchanged:", greeting, "| New value:", upper);

  // Sloppy mode silently writes to a temporary wrapper and discards it
  greeting.tempProp = "lost";
  console.log("greeting.tempProp:", greeting.tempProp); // undefined

  // Explicit wrapper object pitfall:
  const wrappedFalse = new Boolean(false);
  console.log("typeof new Boolean(false):", typeof wrappedFalse); // "object"
  console.log("Boolean(new Boolean(false)):", Boolean(wrappedFalse)); // true!
}

// ============================================================================
// CONCEPT 4: Pass-by-Value vs Call-by-Sharing in Function Calls
// ============================================================================
// Classic Debate: "Does JavaScript pass primitives by value and objects by reference?"
//
// Precise Answer:
//   JavaScript is ALWAYS **pass-by-value** (for objects, this is often called
//   **call-by-sharing**):
//     - For a primitive argument: the value is copied into the parameter.
//     - For an object argument: the *reference* (address) is copied into the
//       parameter by value!
//
// Why this distinction matters:
//   Inside `update(obj1, obj2)`:
//     - `obj1.count = 99` follows the copied address to the Heap -> mutates caller's object.
//     - `obj2 = { count: 999 }` ONLY rebinds the local parameter `obj2` to a new
//       Heap object -> caller's `o2` is completely unaffected!
//   In true pass-by-reference languages (like C++ `int&`), reassigning the
//   parameter WOULD overwrite the caller's variable. JavaScript cannot do that.

console.log("\n=== CONCEPT 4: Pass-by-Value & Call-by-Sharing ===");
{
  function mutateAndReassign(num, objToMutate, objToReassign) {
    num = num * 10; // Changes local primitive copy only
    objToMutate.count = 99; // Mutates shared Heap object
    objToReassign = { count: 999 }; // Rebinds local parameter ONLY
  }

  let n = 5;
  const o1 = { count: 1 };
  const o2 = { count: 2 };

  mutateAndReassign(n, o1, o2);
  console.log("After call:", { n, o1, o2 });
  // { n: 5, o1: { count: 99 }, o2: { count: 2 } }
}

// ============================================================================
// CONCEPT 5: Equality & Special Number Edge Cases
// ============================================================================
// 5.1 Primitive vs Reference Equality:
//   - `"js" === "js"` -> `true` (same primitive value)
//   - `[1, 2] === [1, 2]` -> `false` (two distinct Array objects in Heap!)
//   - `const a = [1, 2]; const b = a; a === b` -> `true` (same Heap reference)
//
// 5.2 Famous Quirks:
//   - `typeof null === "object"`: A 1995 bug from JS's first C implementation
//     where type tag `0` meant object and `null` was the NULL pointer (`0x00`).
//     Never fixed because changing it would break legacy websites.
//   - `NaN !== NaN`: Per IEEE-754 floating-point spec, `NaN` is never equal to
//     anything, even itself! Use `Number.isNaN(val)` or `Object.is(val, NaN)`.
//   - `+0 === -0` is `true`, whereas `Object.is(+0, -0)` is `false`.

console.log("\n=== CONCEPT 5: Equality & Number Edge Cases ===");
{
  console.log('"js" === "js":', "js" === "js"); // true
  console.log("[1, 2] === [1, 2]:", [1, 2] === [1, 2]); // false
  const shared = [1, 2];
  console.log("shared === shared:", shared === shared); // true

  console.log("NaN === NaN:", NaN === NaN); // false
  console.log("Number.isNaN(NaN):", Number.isNaN(NaN)); // true
  console.log("Object.is(NaN, NaN):", Object.is(NaN, NaN)); // true
  console.log("+0 === -0:", +0 === -0); // true
  console.log("Object.is(+0, -0):", Object.is(+0, -0)); // false
}

// ============================================================================
// CONCEPT 6: Modern Primitives — `Symbol` and `BigInt`
// ============================================================================
// 6.1 `Symbol` (ES6):
//   Creates a guaranteed-unique, non-colliding property key.
//   Symbols are skipped by `for..in`, `Object.keys()`, and `JSON.stringify()`,
//   making them ideal for internal metadata or library hooks (like `Symbol.iterator`).
//
// 6.2 `BigInt` (ES2020):
//   Standard JS `number` is 64-bit float, safe for integers only up to
//   `Number.MAX_SAFE_INTEGER` (`2^53 - 1 = 9007199254740991`).
//   Above that, numbers lose precision (`9007199254740992 === 9007199254740993`).
//   `BigInt` (`123n` or `BigInt("123")`) handles arbitrarily large integers
//   accurately, but cannot be mixed directly with `number` in `+` / `*` (throws
//   `TypeError`).

console.log("\n=== CONCEPT 6: Symbol & BigInt ===");
{
  const internalId = Symbol("id");
  const anotherId = Symbol("id");
  console.log("Symbols with same description equal?", internalId === anotherId); // false

  const record = { name: "Asha", [internalId]: 777 };
  console.log("Object.keys(record):", Object.keys(record)); // ["name"]
  console.log("record[internalId] :", record[internalId]); // 777

  const maxSafe = Number.MAX_SAFE_INTEGER;
  console.log("Number precision loss:", maxSafe + 1 === maxSafe + 2); // true!
  const exactBig = 9007199254740991n;
  console.log("BigInt exact check   :", exactBig + 1n === exactBig + 2n); // false

  try {
    console.log(10n + 5); // Cannot mix BigInt and Number
  } catch (err) {
    console.log("Mixing BigInt + Number throws:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 7: Shallow Copy vs Deep Structural Comparison
// ============================================================================
// Because `{ ...obj }` and `arr.slice()` only copy top-level properties, nested
// objects still share the SAME Heap references! That is a **shallow copy**.
// To copy nested plain data safely without sharing references, modern JS
// provides `structuredClone(value)`.

console.log("\n=== CONCEPT 7: Shallow Copy Trap vs structuredClone ===");
{
  const original = { user: "Asha", prefs: { theme: "dark" } };
  const shallow = { ...original };
  const deep = structuredClone(original);

  shallow.prefs.theme = "light"; // Mutates `original.prefs.theme` too!
  console.log("Original affected by shallow:", original.prefs.theme); // "light"
  console.log("Deep clone isolated         :", deep.prefs.theme); // "dark"
}

// ============================================================================
// SECTION 8: Putting Everything Together
// ============================================================================
// Let's build a clean type-inspector and safe immutable cart update utility
// combining:
//   - Accurate runtime type detection (fixing `typeof null` & arrays)
//   - Primitive vs non-primitive update semantics
//   - `BigInt` invoice IDs & `Symbol` internal audit metadata
//   - Immutability via `structuredClone` / spread without mutating caller input
//
// Concept Map:
//   +---------------------------+--------------------------------------------+
//   | Feature                   | Concept Applied                            |
//   +---------------------------+--------------------------------------------+
//   | `inspectType(val)`        | Handles `null`, `NaN`, arrays vs objects   |
//   | `Symbol("audit")`         | Hidden non-enumerable metadata key         |
//   | `BigInt` orderId          | Safe 64-bit+ integer ID without precision  |
//   | `addItemSafely(cart, ...)`| Avoids call-by-sharing mutation on caller  |
//   +---------------------------+--------------------------------------------+

console.log("\n=== SECTION 8: Putting Everything Together ===");
{
  const AUDIT_TAG = Symbol("audit");

  function inspectType(val) {
    if (val === null) return "null";
    if (Array.isArray(val)) return "array";
    if (Number.isNaN(val)) return "NaN";
    return typeof val;
  }

  function addItemSafely(cart, item) {
    const nextCart = structuredClone(cart);
    nextCart.items.push(item);
    nextCart[AUDIT_TAG] = `updated@${nextCart.items.length}`;
    return nextCart;
  }

  const initialCart = {
    orderId: 9007199254740995n,
    items: [{ sku: "JS-BOOK", qty: 1 }],
  };

  const updatedCart = addItemSafely(initialCart, { sku: "NODE-COURSE", qty: 1 });
  console.log("orderId type :", inspectType(updatedCart.orderId));
  console.log("items type   :", inspectType(updatedCart.items));
  console.log("Original len :", initialCart.items.length); // 1 (untouched!)
  console.log("Updated len  :", updatedCart.items.length); // 2
  console.log("Audit symbol :", updatedCart[AUDIT_TAG]);
}

// ============================================================================
// SECTION 9: Connected Concepts — What to Study Next
// ============================================================================
//   1. Type Coercion & Conversion      (See 1.04-type-coercion-and-type-conversion.js)
//   2. == vs === & Object.is           (See 1.05-double-equals-vs-triple-equals.js)
//   3. null vs undefined               (See 1.07-null-vs-undefined.js)
//   4. Shallow Copy vs Deep Copy       (See 1.31-shallow-copy-vs-deep-copy.js)
//   5. Object.freeze vs Object.seal    (See 1.37-object-freeze-vs-object-seal.js)

// ============================================================================
// SECTION 10: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why does `typeof null` return `"object"`?
//     -> Legacy bug from JS's original 1995 type-tag representation (`0` meant object).
//
// Q2: Why does `"abc".toUpperCase()` work if strings are primitives?
//     -> Autoboxing: JS creates a temporary `String` wrapper object, runs the
//        method, returns a new primitive string, and discards the wrapper.
//
// Q3: If `function f(o) { o = { x: 2 }; }` is called with `const obj = { x: 1 }; f(obj);`,
//     what is `obj.x` afterward?
//     -> `1`! JavaScript passes the reference by value (call-by-sharing); reassigning
//        `o` only rebinds the local parameter.
//
// Q4: What does `Object.is(NaN, NaN)` return vs `NaN === NaN`?
//     -> `Object.is(NaN, NaN)` is `true`; `NaN === NaN` is `false`.
//
// Q5: Are `Symbol` keys included in `JSON.stringify(obj)` or `Object.keys(obj)`?
//     -> No, both ignore Symbol-keyed properties.
//
// Q6 (Practical Coding): Implement `deepEqual(a, b)` for primitives, arrays,
//     and plain objects (handling `NaN` via `Object.is` and distinguishing `[]` vs `{}`).

console.log("\n=== SECTION 10: Quiz Verification (`deepEqual`) ===");
{
  function deepEqual(a, b) {
    if (Object.is(a, b)) return true;
    if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
      return false;
    }
    if (Array.isArray(a) !== Array.isArray(b)) return false;

    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;

    return keysA.every(
      (key) => Object.prototype.hasOwnProperty.call(b, key) && deepEqual(a[key], b[key])
    );
  }

  console.log("deepEqual nested equal :", deepEqual({ a: NaN, b: [1, { c: 2 }] }, { a: NaN, b: [1, { c: 2 }] })); // true
  console.log("deepEqual [] vs {}     :", deepEqual([], {})); // false
  console.log("deepEqual unequal      :", deepEqual({ a: 1 }, { a: 2 })); // false
}
