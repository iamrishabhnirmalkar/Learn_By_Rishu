/**
 * ============================================================================
 * 1.31 Shallow Copy vs Deep Copy — Complete Deep Explanation
 * ============================================================================
 *
 * Copying objects and arrays incorrectly is a top source of state-mutation bugs
 * in JavaScript, React, Redux, and Node.js applications. To choose the right
 * cloning technique, we need to understand how variables reference memory.
 *
 * We will break this topic into 6 core concepts:
 *   1. Memory Model: Reference Copy vs Shallow Copy vs Deep Copy
 *   2. Shallow Copy Techniques & The Nested Reference Mutation Trap
 *   3. `JSON.parse(JSON.stringify(obj))` — Why It Works & All Its Pitfalls
 *   4. Modern `structuredClone()` Internals, Capabilities & Limitations
 *   5. Custom Recursive `deepClone()` with `WeakMap` (Handling Circular Refs)
 *   6. Immutability & Structural Sharing in Real Apps
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.31-shallow-copy-vs-deep-copy.js
 */

// ============================================================================
// CONCEPT 1: Memory Model — Reference Copy vs Shallow Copy vs Deep Copy
// ============================================================================
// Primitives (`string`, `number`, `boolean`, `null`, `undefined`, `symbol`,
// `bigint`) are immutable values. Copying a primitive copies its value.
// Objects (plain `{}` objects, Arrays, Maps, Sets, Dates) live in the HEAP, and
// variables hold a REFERENCE (memory address) pointing to that heap object.
//
// Visual Memory Diagram for `original = { name: "Rishu", skills: ["JS"] }`:
//
//   1) Reference Copy (`const ref = original`):
//        original ----+
//                     +---> Heap#1 { name: "Rishu", skills: ---> Heap#2 ["JS"] }
//        ref      ----+
//      * Mutating `ref.name` ALSO mutates `original.name`.
//
//   2) Shallow Copy (`const shallow = { ...original }`):
//        original ---> Heap#1 { name: "Rishu", skills: --+
//                                                        +---> Heap#2 ["JS"]
//        shallow  ---> Heap#3 { name: "Rishu", skills: --+
//      * Top-level container is new (Heap#3), so `shallow.name = "Alex"` does
//        NOT affect `original.name`.
//      * BUT nested object/array `skills` STILL points to the SAME Heap#2!
//
//   3) Deep Copy (`const deep = structuredClone(original)`):
//        original ---> Heap#1 { name: "Rishu", skills: ---> Heap#2 ["JS"] }
//        deep     ---> Heap#4 { name: "Rishu", skills: ---> Heap#5 ["JS"] }
//      * Every nested level gets its own brand-new heap allocation!

console.log("=== CONCEPT 1: Reference vs Shallow vs Deep ===");
{
  const original = { name: "Rishu", skills: ["JS"] };
  const ref = original;
  const shallow = { ...original };

  ref.name = "ChangedViaRef";
  console.log("After ref.name edit -> original.name:", original.name); // "ChangedViaRef"

  shallow.name = "ChangedViaShallow";
  console.log("After shallow.name edit -> original.name:", original.name); // still "ChangedViaRef"

  shallow.skills.push("Node");
  console.log("After shallow.skills.push -> original.skills:", original.skills); // ["JS", "Node"]!
}

// ============================================================================
// CONCEPT 2: Shallow Copy Techniques & Common Misconceptions
// ============================================================================
// ALL standard JS spread/copy helpers are SHALLOW:
//   - Objects: `{ ...obj }`, `Object.assign({}, obj)`
//   - Arrays : `[...arr]`, `arr.slice()`, `Array.from(arr)`, `arr.concat()`
//
// Subtle Shallow Copy Gotchas:
//   1. `{ ...obj }` and `Object.assign({}, obj)` only copy OWN, ENUMERABLE
//      properties (including enumerable Symbol keys), NOT prototype methods or
//      getters/setters (getters are INVOKED and stored as plain values!).
//   2. Nested objects/arrays inside `[...arr]` are STILL shared references!

console.log("\n=== CONCEPT 2: Shallow Copy Methods & Getter Trap ===");
{
  const users = [{ id: 1, role: "viewer" }];
  const viaSpread = [...users];
  const viaSlice = users.slice();
  const viaArrayFrom = Array.from(users);

  viaSlice[0].role = "admin";
  console.log("All share the nested object:", {
    original: users[0].role,
    spread: viaSpread[0].role,
    arrayFrom: viaArrayFrom[0].role,
  }); // all "admin"!

  // Getter evaluated during spread
  const source = {
    _n: 10,
    get doubled() {
      return this._n * 2;
    },
  };
  const copied = { ...source };
  console.log("Descriptor of doubled on copy:", Object.getOwnPropertyDescriptor(copied, "doubled"));
}

// ============================================================================
// CONCEPT 3: `JSON.parse(JSON.stringify(obj))` — Pitfalls & Limits
// ============================================================================
// Historically, developers used `JSON.parse(JSON.stringify(obj))` as a quick
// deep clone. Why is it risky for general objects?
//
// 6 Major Data-Loss / Crash Traps:
//   1. `undefined`, Functions, and Symbol-keyed properties are SILENTLY DROPPED
//      (and `undefined` inside an array becomes `null`!).
//   2. `Date` objects turn into ISO strings (losing `.getTime()`, `.getFullYear()`).
//   3. `NaN`, `Infinity`, and `-Infinity` silently turn into `null`.
//   4. `RegExp`, `Map`, and `Set` become empty plain objects `{}`!
//   5. Circular references throw `TypeError: Converting circular structure to JSON`.
//   6. `BigInt` throws `TypeError: Do not know how to serialize a BigInt`.
//
// Only use the JSON trick when you KNOW the payload is pure JSON data
// (strings, numbers, booleans, null, plain objects, arrays).

console.log("\n=== CONCEPT 3: JSON.parse(JSON.stringify) Pitfalls ===");
{
  const tricky = {
    created: new Date("2026-01-01T00:00:00Z"),
    missing: undefined,
    fn: () => "lost",
    nanValue: NaN,
    inf: Infinity,
    regex: /abc/gi,
    tags: new Set(["js", "node"]),
    arrWithUndef: [1, undefined, 3],
  };

  const jsonClone = JSON.parse(JSON.stringify(tricky));
  console.log("JSON clone result:", jsonClone);
  console.log("created is Date?", jsonClone.created instanceof Date); // false (string!)
}

// ============================================================================
// CONCEPT 4: `structuredClone()` — Modern Built-In Deep Copy
// ============================================================================
// `structuredClone(value)` (HTML Structured Clone Algorithm, built into Node 17+
// and all modern browsers) solves most JSON-clone headaches:
//
//   +---------------------+------------------------+-------------------------+
//   | Feature / Type      | JSON.parse(stringify)  | structuredClone()       |
//   +---------------------+------------------------+-------------------------+
//   | Nested plain objs   | Cloned                 | Cloned                  |
//   | `undefined` props   | Dropped!               | Preserved               |
//   | `Date` / `RegExp`   | String / `{}`          | Preserved as instances! |
//   | `Map` / `Set`       | `{}` (data lost!)      | Preserved with entries! |
//   | `NaN` / `Infinity`  | `null`                 | Preserved!              |
//   | Circular references | Throws TypeError       | Handled cleanly!        |
//   | Functions / Symbols | Dropped                | Throws DataCloneError!  |
//   | Class prototypes    | Lost (plain object)    | Lost (plain object)     |
//   +---------------------+------------------------+-------------------------+
//
// Note: `structuredClone` can also transfer `ArrayBuffer` ownership via
// `{ transfer: [buf] }` for zero-copy messaging.

console.log("\n=== CONCEPT 4: structuredClone() Capabilities & Limits ===");
{
  const state = {
    createdAt: new Date("2026-05-01T00:00:00Z"),
    pattern: /hello-\d+/i,
    tags: new Set(["a", "b"]),
    meta: new Map([["env", "prod"]]),
    score: NaN,
    optional: undefined,
  };
  state.self = state; // circular reference!

  const cloned = structuredClone(state);
  cloned.tags.add("c");

  console.log("Circular preserved:", cloned.self === cloned && cloned !== state); // true
  console.log("Date preserved:", cloned.createdAt instanceof Date); // true
  console.log("RegExp preserved:", cloned.pattern instanceof RegExp); // true
  console.log("Set independent (orig has 'c'?):", state.tags.has("c")); // false
  console.log("NaN & undefined kept:", Number.isNaN(cloned.score), "optional" in cloned);

  try {
    structuredClone({ handler: () => {} });
  } catch (err) {
    console.log("Function clone error:", err.name, "-", err.message); // DataCloneError
  }
}

// ============================================================================
// CONCEPT 5: Custom Recursive `deepClone()` with `WeakMap`
// ============================================================================
// Why write a custom `deepClone` in interviews or libraries?
//   - You may need to handle Functions, Symbols, custom prototypes, or `Map`/`Set`
//     graphs cleanly without `DataCloneError`.
//
// How `WeakMap` prevents infinite recursion on circular references:
//   - Maintain `seen = new WeakMap()` mapping `originalObject -> clonedObject`.
//   - BEFORE recursing into `value`'s properties:
//       1. If `seen.has(value)` -> return `seen.get(value)` immediately!
//       2. Otherwise create the shell `clone` and call `seen.set(value, clone)`
//          FIRST, then recursively clone child properties into `clone`.
//   - Why `WeakMap` instead of `Map`? Keys are object references only and can
//     be garbage collected right after `deepClone` finishes.

console.log("\n=== CONCEPT 5: Custom Recursive deepClone with WeakMap ===");
{
  function deepClone(value, seen = new WeakMap()) {
    if (value === null || typeof value !== "object") {
      // Primitives and functions are returned as-is (functions are immutable/callable)
      return value;
    }
    if (seen.has(value)) return seen.get(value);
    if (value instanceof Date) return new Date(value.getTime());
    if (value instanceof RegExp) return new RegExp(value.source, value.flags);

    if (value instanceof Map) {
      const result = new Map();
      seen.set(value, result);
      for (const [k, v] of value.entries()) {
        result.set(deepClone(k, seen), deepClone(v, seen));
      }
      return result;
    }

    if (value instanceof Set) {
      const result = new Set();
      seen.set(value, result);
      for (const item of value.values()) {
        result.add(deepClone(item, seen));
      }
      return result;
    }

    const clone = Array.isArray(value)
      ? []
      : Object.create(Object.getPrototypeOf(value));
    seen.set(value, clone);

    for (const key of Reflect.ownKeys(value)) {
      clone[key] = deepClone(value[key], seen);
    }
    return clone;
  }

  const sym = Symbol("internalId");
  const node = {
    [sym]: 777,
    nested: { items: [1, 2] },
    fn: () => "still works",
    map: new Map([[{ k: 1 }, { v: 2 }]]),
  };
  node.self = node;

  const copy = deepClone(node);
  copy.nested.items.push(3);

  console.log("Symbol preserved:", copy[sym]); // 777
  console.log("Original items untouched:", node.nested.items); // [1, 2]
  console.log("Circular reference kept:", copy.self === copy && copy !== node); // true
  console.log("Function kept:", copy.fn()); // "still works"
}

// ============================================================================
// CONCEPT 6: Structural Sharing vs Deep Cloning in Real Apps
// ============================================================================
// Should you deep clone everything in React/Redux?
//   NO! Deep cloning a giant state tree on every keystroke is wasteful AND
//   breaks reference equality (`prev.user === next.user`) that `React.memo` and
//   selectors rely on for fast change detection!
//
// Instead, use STRUCTURAL SHARING (copy ONLY the changed path):
//   - Clone the root object and the specific nested branch you're modifying.
//   - Unchanged branches intentionally share the exact same reference so UI
//     components receiving unchanged branches skip re-rendering!

console.log("\n=== CONCEPT 6: Structural Sharing Pattern ===");
{
  const appState = {
    user: { name: "Rishu", prefs: { theme: "dark", fontSize: 14 } },
    notifications: [{ id: 1, read: false }],
  };

  // Update only `user.prefs.theme` without touching `notifications`
  const nextState = {
    ...appState,
    user: {
      ...appState.user,
      prefs: {
        ...appState.user.prefs,
        theme: "light",
      },
    },
  };

  console.log("Theme updated:", nextState.user.prefs.theme); // "light"
  console.log("Original theme intact:", appState.user.prefs.theme); // "dark"
  console.log(
    "Unchanged notifications branch shared?",
    nextState.notifications === appState.notifications
  ); // true (fast!)
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's compare Reference Copy, Shallow Copy, JSON Clone, and `structuredClone`
// side by side on the exact same nested object.
//
// Concept Summary Table:
//   +--------------------+---------------+------------------+-------------------+
//   | Technique          | Nested Refs   | Circular / Map?  | Functions/Symbols?|
//   +--------------------+---------------+------------------+-------------------+
//   | `const b = a`      | Shared (same) | N/A (same ref)   | Same ref          |
//   | `{...a}` / `slice` | Shared        | Top-level only   | Copied (own enum) |
//   | `JSON.parse(...)`  | Cloned        | Crashes / `{}`   | Dropped!          |
//   | `structuredClone`  | Cloned        | Supported!       | DataCloneError!   |
//   | Custom `WeakMap`   | Cloned        | Supported!       | Preserved!        |
//   +--------------------+---------------+------------------+-------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const base = {
    title: "Report",
    meta: { version: 1 },
    generatedAt: new Date("2026-01-01T00:00:00Z"),
  };

  const refCopy = base;
  const shallowCopy = { ...base };
  const deepCopy = structuredClone(base);

  deepCopy.meta.version = 99;
  shallowCopy.title = "Draft";

  console.log("Original:", { title: base.title, version: base.meta.version });
  console.log("Same top-level ref?  refCopy:", refCopy === base, "| shallow:", shallowCopy === base, "| deep:", deepCopy === base);
  console.log("Same nested meta?    shallow:", shallowCopy.meta === base.meta, "| deep:", deepCopy.meta === base.meta);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Primitive vs Non-Primitive Memory   (See 1.03-data-types-primitive-vs-non-primitive.js)
//   2. Rest & Spread Operators             (See 1.26-rest-and-spread-operators.js)
//   3. Object.freeze vs Object.seal        (See 1.37-object-freeze-vs-object-seal.js)
//   4. Prototypes & Object.create          (See 1.38-prototype.js, 1.39-prototypal-inheritance.js)
//   5. Garbage Collection & WeakMap        (See 1.41-es6-plus-features-cheat-sheet.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Does `const copy = [...arr]` create a deep copy of `[{ a: 1 }]`?
//     -> NO, it's a shallow copy; `copy[0] === arr[0]` is `true`.
//
// Q2: What happens to `{ a: undefined, b: NaN, c: new Date() }` after
//     `JSON.parse(JSON.stringify(obj))`?
//     -> `a` is deleted, `b` becomes `null`, and `c` becomes an ISO string.
//
// Q3: What happens if you call `structuredClone({ fn: () => 1 })`?
//     -> Throws `DataCloneError` (functions cannot be structured-cloned).
//
// Q4: Why must `seen.set(value, clone)` happen BEFORE recursing into child
//     properties inside a custom `deepClone`?
//     -> So that if a descendant points back to `value` (circular reference),
//        `seen.has(value)` hits immediately instead of causing infinite recursion
//        (RangeError: Maximum call stack size exceeded).
//
// Q5: What does `const b = Object.assign({}, a)` return when `a` has nested arrays?
//     -> A shallow clone where `b.nestedArr === a.nestedArr`.
//
// Q6 (Coding): Write `cloneWithFallback(obj)` that uses `structuredClone` when
//     possible and falls back gracefully if functions are present.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const arr = [{ a: 1 }];
  const copy = [...arr];
  console.log("Q1 copy[0] === arr[0]:", copy[0] === arr[0]); // true

  const jsonRes = JSON.parse(JSON.stringify({ a: undefined, b: NaN, c: new Date(0) }));
  console.log("Q2 JSON result:", jsonRes); // { b: null, c: "1970-01-01T00:00:00.000Z" }

  function safeDeepClone(val, seen = new WeakMap()) {
    if (val === null || typeof val !== "object") return val;
    if (seen.has(val)) return seen.get(val);
    if (val instanceof Date) return new Date(val.getTime());
    if (val instanceof RegExp) return new RegExp(val.source, val.flags);
    const out = Array.isArray(val) ? [] : Object.create(Object.getPrototypeOf(val));
    seen.set(val, out);
    for (const k of Reflect.ownKeys(val)) out[k] = safeDeepClone(val[k], seen);
    return out;
  }

  function cloneWithFallback(obj) {
    try {
      return structuredClone(obj);
    } catch {
      return safeDeepClone(obj);
    }
  }

  const withFn = { x: { y: 2 }, run: () => "ok" };
  const res = cloneWithFallback(withFn);
  res.x.y = 99;
  console.log("Q6 fallback kept fn & isolated nested:", withFn.x.y, res.x.y, res.run()); // 2 99 ok
}
