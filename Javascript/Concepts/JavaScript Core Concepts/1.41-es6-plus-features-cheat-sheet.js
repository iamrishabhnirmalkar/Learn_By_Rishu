/**
 * ============================================================================
 * 1.41 ES6+ Features Cheat Sheet — Complete Deep Explanation
 * ============================================================================
 *
 * Since ES6 (ES2015), JavaScript has evolved every year with major features that
 * eliminate boilerplate, prevent memory leaks, enable metaprogramming, and
 * make data transformations immutable by default.
 *
 * We will break this topic into 6 core concepts:
 *   1. Modern Collections: `Map` & `Set` vs Plain Objects & Arrays
 *   2. `Symbol`, Custom Iterables (`Symbol.iterator`), & Generators (`function*`)
 *   3. Memory-Safe Weak Collections: `WeakMap` & `WeakSet` (Garbage Collection)
 *   4. Metaprogramming with `Proxy` & `Reflect`
 *   5. ES2017–ES2024 Feature Timeline & Daily-Driver Helpers
 *   6. `BigInt`, Numeric Separators, `Object.groupBy`, & `Promise` Combinators
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.41-es6-plus-features-cheat-sheet.js
 */

// ============================================================================
// CONCEPT 1: Modern Collections — `Map` & `Set` vs `{}` & `[]`
// ============================================================================
// Why not just use `{}` and `[]` for everything?
//
//   +-------------------+--------------------------+-------------------------+
//   | Feature           | Plain Object `{}`        | `Map`                   |
//   +-------------------+--------------------------+-------------------------+
//   | Key types         | Strings & Symbols ONLY   | ANY value (objs, fns!)  |
//   | Prototype clashes | Has `toString`, etc.     | Zero inherited keys     |
//   | Size check        | `Object.keys(o).length`  | `map.size` (O(1))       |
//   | Iteration order   | Special int-key sorting  | Strict insertion order  |
//   | Frequent add/del  | Slower (shape churn)     | Optimized hash table    |
//   +-------------------+--------------------------+-------------------------+
//
// `Set` stores unique values (checked via `SameValueZero`, so `NaN` counts as
// equal to `NaN`!) with O(1) `.has(val)` lookup — far faster than `arr.includes()`.

console.log("=== CONCEPT 1: Map & Set ===");
{
  const uniqueTags = new Set(["js", "es6", "js", NaN, NaN]);
  console.log("Set deduplicates (even NaN!):", [...uniqueTags]); // ['js', 'es6', NaN]

  const meta = new Map();
  const userObj = { id: 1 };
  meta.set(userObj, { role: "admin" });
  meta.set("version", 2);

  console.log("Map object key lookup:", meta.get(userObj)); // { role: 'admin' }
  console.log("Map size:", meta.size); // 2
}

// ============================================================================
// CONCEPT 2: `Symbol`, Iterables (`Symbol.iterator`), & Generators (`function*`)
// ============================================================================
// 2.1 `Symbol("desc")`:
//   Creates a guaranteed-unique primitive identifier. Even `Symbol("a") === Symbol("a")`
//   is `false`! Symbols are ignored by `Object.keys()`, `for...in`, and
//   `JSON.stringify()`, making them ideal for collision-free metadata keys and
//   well-known engine hooks like `Symbol.iterator`.
//
// 2.2 Iteration Protocol & `function*` Generators:
//   Any object implementing `[Symbol.iterator]()` returning `{ next() { return { value, done }; } }`
//   works with `for...of`, `[...spread]`, and destructuring!
//   A generator (`function*`) automatically creates a lazy, pauseable iterator
//   using `yield` — values are computed ON DEMAND rather than all upfront in memory.

console.log("\n=== CONCEPT 2: Symbols, Custom Iterables, & Generators ===");
{
  const secretId = Symbol("id");
  const item = { name: "Laptop", [secretId]: 404 };
  console.log("Symbol === same desc?", Symbol("a") === Symbol("a")); // false
  console.log("Object.keys hides Symbol:", Object.keys(item), "| val:", item[secretId]);

  // Lazy generator (can even represent infinite sequences safely!)
  function* takeRange(start, end) {
    for (let i = start; i <= end; i++) {
      yield i;
    }
  }
  console.log("Spread generator [10..13]:", [...takeRange(10, 13)]); // [10, 11, 12, 13]

  // Custom iterable object
  const countdown = {
    from: 3,
    *[Symbol.iterator]() {
      for (let n = this.from; n >= 1; n--) yield n;
    },
  };
  console.log("Custom iterable:", [...countdown]); // [3, 2, 1]
}

// ============================================================================
// CONCEPT 3: `WeakMap` & `WeakSet` — Preventing Memory Leaks
// ============================================================================
// Normal `Map` holds STRONG references to its keys — if you store a DOM node
// or request object in a `Map` and forget `.delete()`, the garbage collector
// can NEVER free that memory!
//
// `WeakMap` (keys must be objects or unregistered Symbols) and `WeakSet`
// (values must be objects/unregistered Symbols) hold WEAK references:
//   - If no other variable references the key object, GC reclaims it
//     automatically along with its associated value!
//   - Tradeoff: Because keys can vanish unpredictably at GC time, `WeakMap` and
//     `WeakSet` have NO `.size`, NO `.keys()`, and are NOT iterable.
//   - Classic uses: private per-instance caches, DOM metadata, `deepClone` seen maps.

console.log("\n=== CONCEPT 3: WeakMap & WeakSet ===");
{
  const renderStats = new WeakMap();
  let component = { id: "Header" };
  renderStats.set(component, { renders: 3 });

  console.log("WeakMap get:", renderStats.get(component)); // { renders: 3 }
  component = null; // Original object now eligible for Garbage Collection!

  const visitedNodes = new WeakSet();
  const nodeA = { name: "A" };
  visitedNodes.add(nodeA);
  console.log("WeakSet has nodeA:", visitedNodes.has(nodeA)); // true
}

// ============================================================================
// CONCEPT 4: Metaprogramming with `Proxy` & `Reflect`
// ============================================================================
// `new Proxy(target, handler)` wraps an object and intercepts fundamental
// operations (`get`, `set`, `has`, `deleteProperty`, `apply`) via trap functions.
// Always forward default behavior inside traps using `Reflect.*` (`Reflect.get`,
// `Reflect.set`) so invariants and receiver `this` binding stay spec-compliant!
//
// Real-world uses: Vue 3 reactivity, runtime schema validation, negative array
// indexing, and API mocking.

console.log("\n=== CONCEPT 4: Proxy & Reflect Validation ===");
{
  const user = new Proxy(
    { name: "Rishu", age: 25 },
    {
      set(target, prop, value, receiver) {
        if (prop === "age" && (typeof value !== "number" || value < 0)) {
          throw new RangeError("age must be a non-negative number");
        }
        return Reflect.set(target, prop, value, receiver);
      },
      get(target, prop, receiver) {
        if (!(prop in target)) return `[missing:${String(prop)}]`;
        return Reflect.get(target, prop, receiver);
      },
    }
  );

  user.age = 26;
  console.log("Valid age:", user.age, "| missing key:", user.country);
  try {
    user.age = -1;
  } catch (err) {
    console.log("Proxy trapped invalid set:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 5: ES2017–ES2024 Timeline & Daily-Driver Highlights
// ============================================================================
//   - ES2017: `async`/`await`, `Object.entries`/`values`, `padStart`/`padEnd`
//   - ES2018: Object rest/spread (`{ ...a }`), `Promise.prototype.finally`
//   - ES2019: `Array.flat`/`flatMap`, `Object.fromEntries`, `trimStart`/`trimEnd`
//   - ES2020: `?.`, `??`, `BigInt`, `Promise.allSettled`, `globalThis`, `matchAll`
//   - ES2021: `??=`, `||=`, `&&=`, `String.replaceAll`, `1_000_000`, `Promise.any`
//   - ES2022: `arr.at(-1)`, `Object.hasOwn`, class `#private`, top-level `await` (ESM)
//   - ES2023: `toSorted`, `toReversed`, `toSpliced`, `with`, `findLast`
//   - ES2024: `Object.groupBy`, `Map.groupBy`, `Promise.withResolvers`

console.log("\n=== CONCEPT 5: Modern Syntax Highlights ===");
{
  console.log("padStart:", "42".padStart(5, "0")); // "00042"
  console.log("replaceAll:", "a b c".replaceAll(" ", "-")); // "a-b-c"
  console.log("globalThis === global (Node):", globalThis === global); // true
}

// ============================================================================
// CONCEPT 6: `BigInt`, Numeric Separators, `Object.groupBy`, & `Promise.withResolvers`
// ============================================================================
// - `BigInt`: JS `Number` loses integer precision above `Number.MAX_SAFE_INTEGER`
//   (`9007199254740991`). Append `n` (`9007199254740993n`) for arbitrary-precision
//   integers! (Note: you cannot mix `BigInt` and `Number` directly with `+`.)
// - Numeric Separators (`1_000_000`): Pure readability sugar, stripped by parser.
// - `Promise.withResolvers()` (ES2024): Cleanly extracts `{ promise, resolve, reject }`
//   without the awkward `new Promise((res, rej) => ...)` nesting!

console.log("\n=== CONCEPT 6: BigInt, groupBy, & Promise.withResolvers ===");
{
  const unsafe = 9007199254740991 + 2; // precision bug: 9007199254740992!
  const exact = 9007199254740991n + 2n; // 9007199254740993n
  const budget = 1_500_000;

  console.log("Number precision loss:", unsafe, "| BigInt exact:", exact, "| budget:", budget);

  const grouped = Object.groupBy(
    [
      { name: "Alice", dept: "eng" },
      { name: "Bob", dept: "sales" },
      { name: "Cara", dept: "eng" },
    ],
    (e) => e.dept
  );
  console.log("Object.groupBy:", grouped);

  const { promise, resolve } = Promise.withResolvers();
  resolve("resolved cleanly via ES2024 withResolvers!");
  promise.then((msg) => console.log("[CONCEPT 6 Async]", msg));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Combining `Set`, `Map`, `Object.groupBy`, `??=`, and a Generator ID sequence
// in a mini tagging/analytics engine.
//
// Concept Summary Table:
//   +--------------------+-----------------------------------------------------+
//   | Feature            | Best Use Case                                       |
//   +--------------------+-----------------------------------------------------+
//   | `Map` / `Set`      | Any-key hash maps & O(1) unique collections         |
//   | `WeakMap`/`WeakSet`| GC-safe object metadata without memory leaks        |
//   | `Symbol`/`function*`| Collision-free keys & lazy pauseable sequences      |
//   | `Proxy` + `Reflect`  | Interception, validation, & reactive layers         |
//   | `BigInt` / `groupBy` | Safe large ints & declarative grouping (ES2024)     |
//   +--------------------+-----------------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function* idSequence(prefix = "EVT") {
    let n = 1;
    while (true) yield `${prefix}-${String(n++).padStart(3, "0")}`;
  }

  const nextId = idSequence();
  const events = [
    { id: nextId.next().value, type: "signup", tags: ["web", "promo"] },
    { id: nextId.next().value, type: "purchase", tags: ["web", "vip"] },
    { id: nextId.next().value, type: "signup", tags: ["mobile"] },
  ];

  const uniqueTags = new Set(events.flatMap((e) => e.tags));
  const byType = Object.groupBy(events, (e) => e.type);

  console.log("Unique tags:", [...uniqueTags]);
  console.log("Signups    :", byType.signup.map((e) => e.id));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Object & Array Methods       (See 1.32-object-and-array-methods.js)
//   2. Optional Chaining & `??`     (See 1.28, 1.29)
//   3. Classes & Private Fields `#` (See 1.40-classes-and-inheritance.js)
//   4. CommonJS vs ES Modules       (See 1.42-modules-commonjs-vs-es-modules.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `Symbol("x") === Symbol("x")` evaluate to?
//     -> `false` (every `Symbol()` call creates a unique identity).
//
// Q2: Why does `WeakMap` have NO `.size` property and NO `.forEach()`?
//     -> Because keys can be garbage-collected at any time; exposing size or
//        iteration would expose non-deterministic GC timing.
//
// Q3: What happens if you run `10n + 5`?
//     -> Throws `TypeError: Cannot mix BigInt and other types, use explicit conversions`.
//
// Q4: What does `new Set([1, 1, NaN, NaN]).size` return?
//     -> `2` (`Set` uses `SameValueZero`, treating `NaN` as equal to `NaN`).
//
// Q5: What does `1_000 + 2_000` evaluate to?
//     -> `3000` (numeric separators are purely visual).
//
// Q6 (Coding): Write a `fibonacci(limit)` generator that yields Fibonacci
//     numbers <= `limit`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1 Symbol equality:", Symbol("x") === Symbol("x")); // false
  console.log("Q4 Set size w/ NaN:", new Set([1, 1, NaN, NaN]).size); // 2

  try {
    // eslint-disable-next-line no-unused-vars
    const bad = 10n + 5;
  } catch (err) {
    console.log("Q3 BigInt + Number:", err.name, "-", err.message);
  }

  function* fibonacci(limit) {
    let [a, b] = [0, 1];
    while (a <= limit) {
      yield a;
      [a, b] = [b, a + b];
    }
  }
  console.log("Q6 Fibonacci <= 25:", [...fibonacci(25)]); // [0, 1, 1, 2, 3, 5, 8, 13, 21]
}
