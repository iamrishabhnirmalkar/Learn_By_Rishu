/**
 * @Topic 1.41 ES6+ Features Cheat Sheet
 * @Summary Practical runnable tour of key modern ECMAScript features from ES6
 *   (2015) through ES2024: Map/Set, Symbol, Generators, Proxy, BigInt,
 *   Object.groupBy, String/Array helpers, and Promise utilities.
 */

console.log("=== 1.41 ES6+ Features Cheat Sheet ===");

// -----------------------------------------------------------------------------
// Q1: ES6 (2015) Core Syntax — Template literals, enhanced object literals,
//     default params, `for...of`, `Map`, and `Set`.
// Answer:
// - `Set` stores unique values (O(1) lookup via `.has()`).
// - `Map` allows ANY key type (objects, functions), preserves insertion order,
//   and exposes `.size` directly (unlike plain objects).
// -----------------------------------------------------------------------------
const uniqueTags = new Set(["js", "es6", "js"]);
const metaMap = new Map();
const keyObj = { id: 1 };
metaMap.set(keyObj, "Object-keyed entry");
console.log("Q1 Set:", [...uniqueTags], "| Map get:", metaMap.get(keyObj));

// -----------------------------------------------------------------------------
// Q2: What are `Symbol`, `Symbol.iterator`, and Generators (`function*`)?
// Answer:
// - `Symbol("desc")` creates a guaranteed-unique primitive key (not returned by
//   `Object.keys` or `JSON.stringify`).
// - `function*` defines a lazy generator returning an iterator with `.next()`,
//   which integrates directly with `for...of` and `[...spread]`.
// -----------------------------------------------------------------------------
const secretId = Symbol("id");
const entity = { name: "Item", [secretId]: 42 };
console.log("Q2 Symbol hidden from Object.keys:", Object.keys(entity), "| value:", entity[secretId]);

function* idGen(start = 1) {
  let id = start;
  while (id <= start + 2) yield id++;
}
console.log("Q2 generator spread:", [...idGen(10)]); // [10, 11, 12]

// -----------------------------------------------------------------------------
// Q3: What are `WeakMap` and `WeakSet`, and when should you use them?
// Answer:
// - Keys in `WeakMap` and values in `WeakSet` MUST be objects (or unregistered
//   Symbols) and are held WEAKLY — if no other references exist, the garbage
//   collector can reclaim them, preventing memory leaks!
// - Because entries can vanish at GC time, neither is iterable (no `.size`, no
//   `for...of`).
// -----------------------------------------------------------------------------
const cache = new WeakMap();
let domNodeMock = { tag: "DIV" };
cache.set(domNodeMock, { clicks: 5 });
console.log("Q3 WeakMap has node:", cache.has(domNodeMock)); // true
domNodeMock = null; // Eligible for garbage collection automatically

// -----------------------------------------------------------------------------
// Q4: What is `Proxy`, and what is a classic interview use case for it?
// Answer:
// - `new Proxy(target, handler)` intercepts fundamental object operations
//   (`get`, `set`, `has`, `deleteProperty`, `apply`) via traps.
// - Powers Vue 3 reactivity, validation layers, and negative array indexing.
// -----------------------------------------------------------------------------
const validatedUser = new Proxy(
  { age: 20 },
  {
    set(target, prop, value) {
      if (prop === "age" && (typeof value !== "number" || value < 0)) {
        throw new RangeError("Age must be a non-negative number");
      }
      return Reflect.set(target, prop, value);
    },
  }
);
validatedUser.age = 27;
console.log("Q4 Proxy valid age:", validatedUser.age);
try {
  validatedUser.age = -5;
} catch (err) {
  console.log("Q4 Proxy trapped invalid age:", err.message);
}

// -----------------------------------------------------------------------------
// Q5: Highlight major ES2017–ES2024 additions interviewers expect you to know.
// Answer:
// - ES2017: `async/await`, `Object.entries/values`, `padStart/padEnd`
// - ES2018: Object rest/spread `{ ...a }`, `Promise.finally`
// - ES2019: `Array.flat/flatMap`, `Object.fromEntries`, `trimStart/trimEnd`
// - ES2020: `?.`, `??`, `BigInt` (`9007199254740993n`), `Promise.allSettled`, `globalThis`
// - ES2021: `??=`, `||=`, `&&=`, `String.replaceAll`, numeric separators `1_000_000`
// - ES2022: `Array.at(-1)`, `Object.hasOwn`, class `#private`, top-level `await` (ESM)
// - ES2023: `toSorted`, `toReversed`, `toSpliced`, `with`, `findLast`
// - ES2024: `Object.groupBy`
// -----------------------------------------------------------------------------
const big = 9007199254740991n + 2n; // Exceeds Number.MAX_SAFE_INTEGER cleanly
const million = 1_000_000;
const slug = "a b c".replaceAll(" ", "-");
const grouped = Object.groupBy(
  [
    { name: "Alice", dept: "eng" },
    { name: "Bob", dept: "sales" },
    { name: "Cara", dept: "eng" },
  ],
  (emp) => emp.dept
);

console.log("Q5 BigInt:", big, "| numeric sep:", million, "| replaceAll:", slug);
console.log("Q5 Object.groupBy:", grouped);
