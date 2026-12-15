/**
 * ============================================================================
 * 1.32 Object and Array Methods — Complete Deep Explanation
 * ============================================================================
 *
 * Mastering built-in `Object.*` and `Array` methods is the difference between
 * writing verbose, bug-prone loops and writing concise, readable, immutable
 * JavaScript.
 *
 * We will break this topic into 7 core concepts:
 *   1. Inspecting Objects: `keys`, `values`, `entries` vs `for...in` vs `Reflect.ownKeys`
 *   2. Safe Ownership & Object Transforms: `Object.hasOwn`, `fromEntries`, `assign`
 *   3. Grouping Data Cleanly: `Object.groupBy()` & `Map.groupBy()` (ES2024)
 *   4. Reliable Array Detection & Creation: `Array.isArray`, `Array.from`, `Array.of`
 *   5. Indexing, Flattening & Merging: `at()`, `flat()`, `flatMap()`, `concat()`
 *   6. ES2023 Non-Mutating Array Methods (`toSorted`, `toReversed`, `toSpliced`, `with`)
 *   7. Searching & Equality Nuances: `includes` vs `indexOf` (`NaN`!) & `findLast`
 *
 * Followed by:
 *   8. Putting Everything Together
 *   9. Connected Concepts — What to Study Next
 *  10. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.32-object-and-array-methods.js
 */

// ============================================================================
// CONCEPT 1: Object Inspection (`keys`/`values`/`entries` vs `for...in`)
// ============================================================================
// Not all object properties are treated equally! Properties vary on 3 axes:
//   1. Own vs Inherited (lives on the object vs on its `[[Prototype]]` chain)
//   2. Enumerable vs Non-Enumerable (`enumerable: true` vs `false`)
//   3. String-keyed vs Symbol-keyed
//
// Comparison Table:
//   +-----------------------------+------+-----------+------------+--------+
//   | Mechanism                   | Own? | Inherited | Non-Enum?  | Symbol |
//   +-----------------------------+------+-----------+------------+--------+
//   | `Object.keys/values/entries`| Yes  | No        | No         | No     |
//   | `for...in`                  | Yes  | YES!      | No         | No     |
//   | `Object.getOwnPropertyNames`| Yes  | No        | YES!       | No     |
//   | `Reflect.ownKeys(obj)`      | Yes  | No        | YES!       | YES!   |
//   +-----------------------------+------+-----------+------------+--------+
//
// Why `for...in` can bite you:
//   `for...in` walks up the prototype chain and emits inherited enumerable
//   properties! Always guard with `Object.hasOwn(obj, k)` or use `Object.keys`.

console.log("=== CONCEPT 1: Object Inspection Comparison ===");
{
  const proto = { inheritedProp: "fromProto" };
  const item = Object.create(proto);
  item.a = 1;
  item.b = 2;
  Object.defineProperty(item, "hidden", { value: 99, enumerable: false });
  const sym = Symbol("secret");
  item[sym] = "symVal";

  console.log("Object.keys(item)   :", Object.keys(item)); // ['a', 'b']
  console.log("Object.entries(item):", Object.entries(item)); // [['a', 1], ['b', 2]]

  const forInKeys = [];
  for (const k in item) forInKeys.push(k);
  console.log("for...in keys       :", forInKeys); // ['a', 'b', 'inheritedProp']
  console.log("Reflect.ownKeys     :", Reflect.ownKeys(item)); // ['a', 'b', 'hidden', Symbol(secret)]
}

// ============================================================================
// CONCEPT 2: `Object.hasOwn()`, `Object.fromEntries()`, & `Object.assign()`
// ============================================================================
// 2.1 Why `Object.hasOwn(obj, key)` (ES2022) replaced `obj.hasOwnProperty(key)`:
//   - Objects created via `Object.create(null)` (like dictionaries or Express
//     `req.body` prototypes) have NO `Object.prototype`, so `obj.hasOwnProperty`
//     throws `TypeError: obj.hasOwnProperty is not a function`!
//   - Also, an untrusted object might define its own `{ hasOwnProperty: () => false }`
//     shadowing the prototype method.
//   - `Object.hasOwn(obj, key)` is a static method on `Object`, so it works safely
//     on EVERY object.
//
// 2.2 `Object.fromEntries(iterable)`:
//   - The inverse of `Object.entries()`: converts `[key, value]` pairs (or a
//     `Map`) back into a plain object. Ideal for filtering/mapping objects!
//
// 2.3 `Object.assign(target, ...sources)`:
//   - Copies own enumerable string & symbol properties into `target` (mutating
//     `target`!) and returns `target`.

console.log("\n=== CONCEPT 2: Object.hasOwn & Object.fromEntries ===");
{
  const nullProto = Object.create(null);
  nullProto.token = "xyz";
  console.log("hasOwn on null-proto:", Object.hasOwn(nullProto, "token")); // true
  console.log("hasOwnProperty exists?", typeof nullProto.hasOwnProperty); // "undefined"

  const prices = { apple: 100, banana: 40, mango: 120 };
  const premiumDiscounted = Object.fromEntries(
    Object.entries(prices)
      .filter(([, price]) => price >= 100)
      .map(([name, price]) => [name, price * 0.9])
  );
  console.log("Transformed object via entries/fromEntries:", premiumDiscounted);

  const map = new Map([["host", "localhost"], ["port", 3000]]);
  console.log("Map -> Object:", Object.fromEntries(map));
}

// ============================================================================
// CONCEPT 3: Grouping Data Cleanly — `Object.groupBy()` & `Map.groupBy()`
// ============================================================================
// Before ES2024, grouping items required a `reduce()` boilerplate.
// Now, `Object.groupBy(items, callback)` groups any iterable by the string/symbol
// key returned from `callback(item, index)`:
//   - Note: `Object.groupBy` returns a null-prototype object (`Object.create(null)`),
//     meaning keys like `"toString"` or `"constructor"` won't collide with
//     `Object.prototype` methods!
//   - Use `Map.groupBy(items, callback)` when group keys are objects or booleans.

console.log("\n=== CONCEPT 3: Object.groupBy & Map.groupBy (ES2024) ===");
{
  const tasks = [
    { id: 1, status: "open", title: "Auth" },
    { id: 2, status: "done", title: "Setup" },
    { id: 3, status: "open", title: "Tests" },
  ];

  const byStatus = Object.groupBy(tasks, (t) => t.status);
  console.log("Grouped by status:", byStatus);
  console.log("Null-prototype?", Object.getPrototypeOf(byStatus) === null); // true

  const byCompletion = Map.groupBy(tasks, (t) => t.status === "done");
  console.log("Map.groupBy(true):", byCompletion.get(true));
}

// ============================================================================
// CONCEPT 4: Array Detection & Creation (`Array.isArray`, `Array.from`, `Array.of`)
// ============================================================================
// 4.1 Why `Array.isArray(val)` is the ONLY reliable array check:
//   - `typeof []` returns `"object"`.
//   - `val instanceof Array` can fail across browser `<iframe>`s or Node `vm`
//     realms because each realm has its own `Array` constructor!
//   - `Array.isArray(val)` checks internal `[[Array]]` exotic slot across realms.
//
// 4.2 `Array.from(iterableOrArrayLike, mapFn)` vs `Array.of(...items)`:
//   - `Array.from({ length: 4 }, (_, i) => i + 1)` builds sequences cleanly.
//   - `new Array(3)` creates `[ <3 empty items> ]` (sparse trap!), whereas
//     `Array.of(3)` creates `[3]` consistently.

console.log("\n=== CONCEPT 4: Array.isArray, Array.from, Array.of ===");
{
  console.log("typeof []:", typeof [], "| Array.isArray([]):", Array.isArray([]));
  console.log("Array.of(3):", Array.of(3), "| new Array(3):", new Array(3));

  const range = Array.from({ length: 5 }, (_, idx) => (idx + 1) * 10);
  console.log("Array.from range:", range); // [10, 20, 30, 40, 50]
  console.log("Array.from Set:", Array.from(new Set(["a", "b", "a"])));
}

// ============================================================================
// CONCEPT 5: Indexing (`at`), Flattening (`flat`, `flatMap`), & `concat`
// ============================================================================
// - `arr.at(index)`: Accepts negative indices (`arr.at(-1)` returns the last
//   element; much cleaner than `arr[arr.length - 1]`).
// - `arr.flat(depth = 1)`: Flattens nested arrays up to `depth` (use `Infinity`
//   for arbitrary nesting) AND removes sparse empty slots!
// - `arr.flatMap(fn)`: Runs `.map(fn)` then `.flat(1)` in one pass — ideal for
//   1-to-many (splitting sentences) or 1-to-0 (filtering + mapping together).

console.log("\n=== CONCEPT 5: at(), flat(), flatMap() ===");
{
  const items = ["first", "middle", "last"];
  console.log("items.at(-1):", items.at(-1), "| items.at(-2):", items.at(-2));

  const nested = [1, [2, [3, [4]]]];
  console.log("flat(1):", nested.flat(1));
  console.log("flat(Infinity):", nested.flat(Infinity));

  // flatMap for 1-to-0 / 1-to-many without intermediate array
  const orders = [
    { paid: true, tags: ["js", "book"] },
    { paid: false, tags: ["draft"] },
    { paid: true, tags: ["node"] },
  ];
  const paidTags = orders.flatMap((o) => (o.paid ? o.tags : []));
  console.log("Paid order tags via flatMap:", paidTags); // ['js', 'book', 'node']
}

// ============================================================================
// CONCEPT 6: ES2023 Non-Mutating Array Methods & The `.sort()` Trap
// ============================================================================
// Legacy array methods (`sort`, `reverse`, `splice`) MUTATE the array in place!
// That caused countless bugs in React/Redux when developers wrote `items.sort()`.
//
// Also: `arr.sort()` WITHOUT a comparator converts elements to UTF-16 strings
// and sorts lexicographically (`[10, 2, 1].sort()` -> `[1, 10, 2]`)!
//
// ES2023 Immutability Table (always returns a NEW shallow-copied array):
//   +-------------------------------+----------------------------------------+
//   | Mutating (Legacy)             | Non-Mutating (ES2023)                  |
//   +-------------------------------+----------------------------------------+
//   | `arr.sort(cmp)`               | `arr.toSorted(cmp)`                    |
//   | `arr.reverse()`               | `arr.toReversed()`                     |
//   | `arr.splice(i, del, ...add)`  | `arr.toSpliced(i, del, ...add)`        |
//   | `arr[i] = val`                | `arr.with(i, val)` (supports negative!)|
//   +-------------------------------+----------------------------------------+

console.log("\n=== CONCEPT 6: ES2023 Non-Mutating Methods & Sort Trap ===");
{
  const nums = [10, 2, 30, 5];
  console.log("Default lexicographic sort copy:", [...nums].sort()); // [10, 2, 30, 5]

  const sorted = nums.toSorted((a, b) => a - b);
  const reversed = nums.toReversed();
  const replaced = nums.with(-1, 99); // negative index supported!
  const spliced = nums.toSpliced(1, 2, 777);

  console.log("Original untouched:", nums); // [10, 2, 30, 5]
  console.log("toSorted  :", sorted); // [2, 5, 10, 30]
  console.log("toReversed:", reversed); // [5, 30, 2, 10]
  console.log("with(-1)  :", replaced); // [10, 2, 30, 99]
  console.log("toSpliced :", spliced); // [10, 777, 5]
}

// ============================================================================
// CONCEPT 7: Searching & Equality Nuances (`includes` vs `indexOf`, `findLast`)
// ============================================================================
// - `arr.indexOf(val)` uses STRICT equality (`===`), so `[NaN].indexOf(NaN)` is `-1`!
// - `arr.includes(val)` uses `SameValueZero`, so `[NaN].includes(NaN)` is `true`!
//   (Both treat `-0` and `+0` as equal.)
// - ES2023 `findLast(fn)` and `findLastIndex(fn)` scan from right-to-left
//   without reversing the array!

console.log("\n=== CONCEPT 7: includes vs indexOf (NaN) & findLast ===");
{
  const vals = [10, NaN, 30, 40];
  console.log("indexOf(NaN) :", vals.indexOf(NaN)); // -1
  console.log("includes(NaN):", vals.includes(NaN)); // true

  const events = [
    { id: 1, type: "click" },
    { id: 2, type: "scroll" },
    { id: 3, type: "click" },
  ];
  console.log("Last click event:", events.findLast((e) => e.type === "click")); // id: 3
}

// ============================================================================
// SECTION 8: Putting Everything Together
// ============================================================================
// Normalize, group, sort immutably, and summarize a product catalog.
//
// Concept Summary Table:
//   +---------------------------+----------------------------------------------+
//   | Method                    | Purpose                                      |
//   +---------------------------+----------------------------------------------+
//   | `Object.keys/entries`     | Inspect own enumerable string properties     |
//   | `Object.hasOwn(obj, k)`   | Safe own-key check (works on null-proto)     |
//   | `Object.fromEntries`      | Rebuild object from `[k, v]` pairs or Map    |
//   | `Object.groupBy` (ES2024) | Group iterable into null-proto object        |
//   | `Array.isArray`           | Realm-safe array type detection              |
//   | `toSorted` / `with`       | ES2023 non-mutating array transforms         |
//   | `includes` / `findLast`   | `NaN`-safe membership & reverse search       |
//   +---------------------------+----------------------------------------------+

console.log("\n=== SECTION 8: Putting Everything Together ===");
{
  const rawCatalog = {
    laptop: { price: 1200, cat: "tech", inStock: true },
    cable: { price: 15, cat: "tech", inStock: false },
    chair: { price: 250, cat: "furniture", inStock: true },
    monitor: { price: 400, cat: "tech", inStock: true },
  };

  const inStockList = Object.entries(rawCatalog)
    .filter(([, info]) => info.inStock)
    .map(([name, info]) => ({ name, ...info }))
    .toSorted((a, b) => b.price - a.price);

  const groupedByCat = Object.groupBy(inStockList, (p) => p.cat);
  const priceLookup = Object.fromEntries(inStockList.map((p) => [p.name, p.price]));

  console.log("Most expensive in-stock:", inStockList.at(0));
  console.log("Grouped by category    :", groupedByCat);
  console.log("Price lookup object    :", priceLookup);
}

// ============================================================================
// SECTION 9: Connected Concepts — What to Study Next
// ============================================================================
//   1. map, filter, reduce, find   (See 1.33-map-filter-reduce-find.js)
//   2. slice vs splice             (See 1.36-slice-vs-splice.js)
//   3. Object.freeze vs seal       (See 1.37-object-freeze-vs-object-seal.js)
//   4. Prototypes & Properties     (See 1.38-prototype.js)
//   5. ES6+ Map, Set & Collections (See 1.41-es6-plus-features-cheat-sheet.js)

// ============================================================================
// SECTION 10: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is `Object.hasOwn(obj, key)` safer than `obj.hasOwnProperty(key)`?
//     -> Fails safely even if `obj` was created with `Object.create(null)` or
//        shadows `hasOwnProperty`.
//
// Q2: What does `[10, 2, 1].toSorted()` return (with NO comparator)?
//     -> `[1, 10, 2]` (lexicographic string comparison!).
//
// Q3: What does `[NaN].indexOf(NaN)` return vs `[NaN].includes(NaN)`?
//     -> `-1` vs `true` (`indexOf` uses `===`; `includes` uses `SameValueZero`).
//
// Q4: What prototype does the object returned by `Object.groupBy()` have?
//     -> `null` (null-prototype object, avoiding collisions with `toString`, etc.).
//
// Q5: What does `new Array(3)` create vs `Array.of(3)`?
//     -> `[ <3 empty items> ]` (sparse length 3) vs `[3]`.
//
// Q6 (Coding): Write `omitKeys(obj, keysToDrop)` using `Object.entries` +
//     `Object.fromEntries` without mutating `obj`.

console.log("\n=== SECTION 10: Quiz Verification ===");
{
  console.log("Q2 toSorted():", [10, 2, 1].toSorted()); // [1, 10, 2]
  console.log("Q3 indexOf vs includes:", [NaN].indexOf(NaN), [NaN].includes(NaN)); // -1 true

  function omitKeys(obj, keysToDrop) {
    const dropSet = new Set(keysToDrop);
    return Object.fromEntries(
      Object.entries(obj).filter(([key]) => !dropSet.has(key))
    );
  }
  console.log("Q6 omitKeys:", omitKeys({ a: 1, password: "123", role: "user" }, ["password"]));
}
