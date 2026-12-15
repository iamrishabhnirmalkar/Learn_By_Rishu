/**
 * ============================================================================
 * 1.33 map(), filter(), reduce(), find() — Complete Deep Explanation
 * ============================================================================
 *
 * These four Higher-Order Array Methods form the backbone of declarative,
 * functional-style data processing in JavaScript. Knowing their exact specs,
 * return shapes, short-circuit rules, and edge-case traps makes your code
 * faster and bug-free.
 *
 * We will break this topic into 6 core concepts:
 *   1. Mental Model & Side-by-Side Comparison (`map`, `filter`, `find`, `reduce`)
 *   2. `map()` Internals & The Classic `["1", "2", "3"].map(parseInt)` Trap
 *   3. `filter()`, `find()`, & `findIndex()` — Early Exit vs Full Scan
 *   4. `reduce()` Deep Dive — Accumulator Rules, Empty Array Trap & Patterns
 *   5. Sparse Array Holes & In-Flight Length Locking
 *   6. Writing Spec-Aware Polyfills (`myMap`, `myFilter`, `myReduce`, `myFind`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.33-map-filter-reduce-find.js
 */

// ============================================================================
// CONCEPT 1: Mental Model & Side-by-Side Comparison
// ============================================================================
// All four methods take a callback, do NOT mutate the original array (unless
// your callback mutates objects inside it), and receive metadata arguments.
//
// Comparison Table:
//   +-------------+-------------------------------+-------------+---------------+
//   | Method      | Callback Arguments            | Output      | Short-Circuit |
//   +-------------+-------------------------------+-------------+---------------+
//   | `map`       | `(el, index, array)`          | Array (N)   | No            |
//   | `filter`    | `(el, index, array)`          | Array (0..N)| No            |
//   | `find`      | `(el, index, array)`          | Item / undef| YES (1st hit) |
//   | `findIndex` | `(el, index, array)`          | Index / -1  | YES (1st hit) |
//   | `reduce`    | `(acc, el, index, array)`     | Single value| No            |
//   +-------------+-------------------------------+-------------+---------------+
//
// Visual Pipeline:
//   [A, B, C, D]
//     |-- map(fn)    --> [fn(A), fn(B), fn(C), fn(D)]     (always length 4)
//     |-- filter(fn) --> [A, C]                           (length <= 4)
//     |-- find(fn)   --> B  (stops right after B matches!)
//     |-- reduce(fn) --> single summary value (number / object / array / Map)

console.log("=== CONCEPT 1: Core Comparison ===");
{
  const nums = [10, 25, 30, 45];
  console.log("map (x2)      :", nums.map((n) => n * 2));
  console.log("filter (>20)  :", nums.filter((n) => n > 20));
  console.log("find (>20)    :", nums.find((n) => n > 20)); // 25 (stops at index 1)
  console.log("findIndex(>20):", nums.findIndex((n) => n > 20)); // 1
  console.log("reduce (sum)  :", nums.reduce((acc, n) => acc + n, 0)); // 110
}

// ============================================================================
// CONCEPT 2: `map()` Internals & The `["1", "2", "3"].map(parseInt)` Trap
// ============================================================================
// Why does `["1", "2", "3"].map(parseInt)` return `[1, NaN, NaN]`?
//   Because `map` ALWAYS passes THREE arguments to its callback:
//     `callback(element, index, array)`
//   And `parseInt(string, radix)` accepts TWO arguments! So JS calls:
//     - index 0: `parseInt("1", 0, arr)` -> radix 0 defaults to base 10 -> `1`
//     - index 1: `parseInt("2", 1, arr)` -> radix 1 is invalid (< 2)   -> `NaN`
//     - index 2: `parseInt("3", 2, arr)` -> `"3"` invalid in base 2     -> `NaN`
//
// Lesson: Never pass a multi-argument function directly as a callback unless
// you know its 2nd/3rd parameters are safe! Wrap it: `s => parseInt(s, 10)` or
// use unary `Number`.

console.log("\n=== CONCEPT 2: The map(parseInt) Trap ===");
{
  console.log("['1','2','3'].map(parseInt):", ["1", "2", "3"].map(parseInt)); // [1, NaN, NaN]
  console.log("Safe arrow wrapper        :", ["1", "2", "3"].map((s) => parseInt(s, 10))); // [1, 2, 3]
  console.log("Using Number              :", ["1", "2", "3"].map(Number)); // [1, 2, 3]
}

// ============================================================================
// CONCEPT 3: `filter()`, `find()`, & `findIndex()` — Early Exit & Truthy Trick
// ============================================================================
// - `filter()` tests the callback return value for TRUTHINESS (not strictly `true`)
//   and visits every element.
//   * Handy idiom: `arr.filter(Boolean)` strips falsy values (`null`, `undefined`,
//     `0`, `""`, `false`, `NaN`). Warning: if `0` or `false` are valid data, use
//     `.filter((x) => x != null)` instead!
// - `find()` returns the FIRST element whose callback returns truthy, and STOPS
//   iterating immediately.
//   * Caveat: if the matching element IS `undefined` (e.g. `[undefined].find(() => true)`),
//     `find()` returns `undefined` — use `findIndex() !== -1` if distinguishing
//     "found `undefined`" from "not found".

console.log("\n=== CONCEPT 3: filter vs find Short-Circuiting ===");
{
  let findSteps = 0;
  const users = [
    { id: 1, role: "guest" },
    { id: 2, role: "admin" },
    { id: 3, role: "admin" },
  ];

  const firstAdmin = users.find((u) => {
    findSteps++;
    return u.role === "admin";
  });
  console.log("First admin:", firstAdmin, "| steps taken:", findSteps); // id 2, 2 steps!

  const mixed = [0, "hello", null, "", undefined, 42, false];
  console.log("filter(Boolean)   :", mixed.filter(Boolean)); // ['hello', 42]
  console.log("filter(!= null)   :", mixed.filter((x) => x != null)); // [0, 'hello', '', 42, false]
}

// ============================================================================
// CONCEPT 4: `reduce()` Deep Dive — Accumulator Rules & Single-Pass Patterns
// ============================================================================
// Signature: `arr.reduce((acc, current, index, array) => nextAcc, initialValue)`
//
// How `initialValue` changes execution internally:
//   - WITH `initialValue`:
//       `acc` starts as `initialValue`; loop starts at index `0`.
//       On an empty array `[]`, it simply returns `initialValue` without calling `fn`.
//   - WITHOUT `initialValue`:
//       `acc` starts as `arr[0]`; loop starts at index `1`!
//       On an EMPTY array `[]`, there is NO `arr[0]` -> throws `TypeError`!
//       On a 1-element array `[42]`, `fn` is NOT called and `42` is returned.
//
// Best Practice:
//   ALWAYS pass `initialValue` (especially when transforming to a different type
//   like `{}` or `[]` or summing objects `[].reduce((sum, item) => sum + item.price, 0)`!).
//
// Power Uses of `reduce`:
//   1. Building lookup dictionaries (`id -> object`) in O(N).
//   2. Grouping / counting frequencies.
//   3. Combining `filter` + `map` into a SINGLE pass (avoids intermediate array).

console.log("\n=== CONCEPT 4: reduce() Trap & Single-Pass Patterns ===");
{
  try {
    [].reduce((a, b) => a + b);
  } catch (err) {
    console.log("Empty reduce without init:", err.name, "-", err.message);
  }
  console.log("Empty reduce WITH init   :", [].reduce((a, b) => a + b, 0)); // 0

  const orders = [
    { id: "o1", cat: "books", total: 20 },
    { id: "o2", cat: "tech", total: 200 },
    { id: "o3", cat: "books", total: 35 },
  ];

  // Sum per category in one pass
  const totalsByCat = orders.reduce((acc, o) => {
    acc[o.cat] = (acc[o.cat] ?? 0) + o.total;
    return acc;
  }, {});
  console.log("Totals by category:", totalsByCat); // { books: 55, tech: 200 }

  // Single-pass filter + map
  const bigBookIds = orders.reduce((acc, o) => {
    if (o.cat === "books" && o.total > 25) acc.push(o.id);
    return acc;
  }, []);
  console.log("Big book IDs (1 pass):", bigBookIds); // ['o3']
}

// ============================================================================
// CONCEPT 5: Sparse Arrays & In-Flight Length Locking
// ============================================================================
// Two subtle ECMAScript spec behaviors shared by `map`, `filter`, `reduce`:
//   1. Sparse array holes (`[1, , 3]`, where index `1` does NOT exist):
//      - `map`, `filter`, and `reduce` SKIP holes (callback is NOT invoked for
//        index 1)! `map` preserves the hole; `filter` drops it.
//      - NOTE: `find` and `findIndex` DO NOT skip holes — they visit holes as
//        `undefined`!
//   2. Length is captured ONCE before the first iteration:
//      - Elements `.push()`ed inside the callback are NOT visited.

console.log("\n=== CONCEPT 5: Sparse Array Holes ===");
{
  const sparse = [1, , 3]; // index 1 is an empty slot (1 in sparse === false)
  let mapCalls = 0;
  const mapped = sparse.map((x) => {
    mapCalls++;
    return x * 2;
  });
  let findCalls = 0;
  sparse.find((x) => {
    findCalls++;
    return false;
  });

  console.log("mapCalls on [1, , 3]:", mapCalls, "| mapped:", mapped); // 2 | [2, <1 empty item>, 6]
  console.log("findCalls on [1, , 3]:", findCalls); // 3 (visits hole as undefined!)
}

// ============================================================================
// CONCEPT 6: Writing Spec-Aware Polyfills (`myMap`, `myFilter`, `myReduce`, `myFind`)
// ============================================================================
// Interviewers frequently ask you to implement `.map()`, `.filter()`, or
// `.reduce()` from scratch. Watch the 4 spec details that separate a senior
// answer from a junior one:
//   1. Validate `typeof cb === "function"`.
//   2. Support optional `thisArg` via `cb.call(thisArg, ...)`.
//   3. Check `i in this` (skip sparse holes for `myMap`/`myFilter`/`myReduce`).
//   4. Handle missing `initialValue` in `myReduce` using `arguments.length >= 2`
//      (so passing explicit `undefined` as `initialValue` still counts!).

console.log("\n=== CONCEPT 6: Spec-Aware Polyfills ===");
{
  Array.prototype.myMap = function (cb, thisArg) {
    if (typeof cb !== "function") throw new TypeError(`${cb} is not a function`);
    const len = this.length;
    const out = new Array(len);
    for (let i = 0; i < len; i++) {
      if (i in this) out[i] = cb.call(thisArg, this[i], i, this);
    }
    return out;
  };

  Array.prototype.myFilter = function (cb, thisArg) {
    if (typeof cb !== "function") throw new TypeError(`${cb} is not a function`);
    const len = this.length;
    const out = [];
    for (let i = 0; i < len; i++) {
      if (i in this && cb.call(thisArg, this[i], i, this)) out.push(this[i]);
    }
    return out;
  };

  Array.prototype.myReduce = function (cb, initialValue) {
    if (typeof cb !== "function") throw new TypeError(`${cb} is not a function`);
    const len = this.length;
    let acc = initialValue;
    let start = 0;
    if (arguments.length < 2) {
      while (start < len && !(start in this)) start++;
      if (start >= len) {
        throw new TypeError("Reduce of empty array with no initial value");
      }
      acc = this[start++];
    }
    for (let i = start; i < len; i++) {
      if (i in this) acc = cb(acc, this[i], i, this);
    }
    return acc;
  };

  Array.prototype.myFind = function (cb, thisArg) {
    if (typeof cb !== "function") throw new TypeError(`${cb} is not a function`);
    const len = this.length;
    for (let i = 0; i < len; i++) {
      if (cb.call(thisArg, this[i], i, this)) return this[i];
    }
    return undefined;
  };

  const total = [1, 2, 3, 4]
    .myMap((x) => x * 10)
    .myFilter((x) => x >= 20)
    .myReduce((a, b) => a + b, 0);
  console.log("Chained polyfills result:", total); // 20 + 30 + 40 = 90
  console.log("myFind >= 3:", [1, 2, 3, 4].myFind((x) => x >= 3)); // 3
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Real-world invoice processing pipeline combining `filter`, `map`, `find`,
// and `reduce`.
//
// Concept Summary Table:
//   +-------------+------------------------------+------------------------------+
//   | Method      | Role                         | Key Gotcha                   |
//   +-------------+------------------------------+------------------------------+
//   | `map`       | 1-to-1 transform (length N)  | Passes `(el, i, arr)` to fn  |
//   | `filter`    | Keep matching subset (0..N)  | Tests truthiness, skips holes|
//   | `find`      | First match (short-circuits) | Visits holes as `undefined`  |
//   | `reduce`    | Fold into any single value   | Always pass `initialValue`!  |
//   +-------------+------------------------------+------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const invoices = [
    { id: "INV-1", client: "Acme", amount: 500, paid: true },
    { id: "INV-2", client: "Beta", amount: 1200, paid: false },
    { id: "INV-3", client: "Acme", amount: 300, paid: true },
    { id: "INV-4", client: "Gamma", amount: 900, paid: true },
  ];

  const paidRevenue = invoices
    .filter((inv) => inv.paid)
    .map((inv) => inv.amount)
    .reduce((sum, amt) => sum + amt, 0);

  const firstUnpaid = invoices.find((inv) => !inv.paid);

  const clientTotals = invoices.reduce((acc, inv) => {
    acc[inv.client] = (acc[inv.client] ?? 0) + inv.amount;
    return acc;
  }, {});

  console.log("Paid revenue :", paidRevenue); // 1700
  console.log("First unpaid :", firstUnpaid?.id); // "INV-2"
  console.log("Client totals:", clientTotals); // { Acme: 800, Beta: 1200, Gamma: 900 }
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Higher-Order Functions       (See 1.15-higher-order-functions.js)
//   2. forEach() vs map()           (See 1.34-forEach-vs-map.js)
//   3. some() vs every()            (See 1.35-some-vs-every.js)
//   4. Object & Array Methods       (See 1.32-object-and-array-methods.js)
//   5. Function Composition         (See 1.25-function-composition.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `[{ a: 1 }, { a: 2 }].map(x => { x.a * 2 })` return?
//     -> `[undefined, undefined]`! Curly braces `{}` start a block, not an
//        object literal or implicit return — forgot `return`!
//
// Q2: What does `[10, 20, 30].reduce((acc, n) => acc + n)` return?
//     -> `60` (starts with `acc = 10`, loop starts at index 1).
//
// Q3: What happens on `[].reduce((acc, n) => acc + n)` (no initialValue)?
//     -> Throws `TypeError: Reduce of empty array with no initial value`.
//
// Q4: What does `[1, 2, 3].find(x => x > 10)` return vs `findIndex`?
//     -> `undefined` vs `-1`.
//
// Q5: How many times does the callback run in `[1, 2, 3, 4].find(x => x === 2)`?
//     -> 2 times (short-circuits at index 1!).
//
// Q6 (Coding): Implement `implementMapUsingReduce(arr, fn)` using ONLY `.reduce()`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1 missing return in braces:", [{ a: 1 }, { a: 2 }].map((x) => { x.a * 2; }));
  console.log("Q4 not found:", [1, 2, 3].find((x) => x > 10), [1, 2, 3].findIndex((x) => x > 10));

  function mapViaReduce(arr, fn) {
    return arr.reduce((acc, item, idx, src) => {
      acc.push(fn(item, idx, src));
      return acc;
    }, []);
  }
  console.log("Q6 mapViaReduce:", mapViaReduce([1, 2, 3], (n, i) => n + i)); // [1, 3, 5]
}
