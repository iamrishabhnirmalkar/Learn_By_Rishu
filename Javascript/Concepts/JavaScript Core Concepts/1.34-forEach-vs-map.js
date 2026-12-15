/**
 * ============================================================================
 * 1.34 forEach() vs map() — Complete Deep Explanation
 * ============================================================================
 *
 * `forEach()` and `map()` both iterate over an array from left to right and
 * accept the exact same callback signature `(element, index, array)`. Yet
 * choosing the wrong one causes wasted allocations, broken chains, mutated
 * state, or subtle async/await bugs.
 *
 * We will break this topic into 6 core concepts:
 *   1. Core Differences: Return Value, Chainability & Semantic Intent
 *   2. Early Termination Trap: Why `break` Fails & `return` Acts Like `continue`
 *   3. `async/await` Pitfall: Why `forEach(async ...)` Never Awaits
 *   4. In-Flight Array Mutation, Length Locking & Sparse Array Holes
 *   5. Anti-Patterns & The Hidden Object-Mutation Trap Inside `map()`
 *   6. `thisArg` Parameter & Choosing the Right Iteration Tool
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.34-forEach-vs-map.js
 */

// ============================================================================
// CONCEPT 1: Return Value, Chainability & Semantic Intent
// ============================================================================
// Side-by-Side Comparison:
//   +-------------------+---------------------------+---------------------------+
//   | Feature           | `arr.forEach(cb)`         | `arr.map(cb)`             |
//   +-------------------+---------------------------+---------------------------+
//   | Return value      | Always `undefined`        | NEW array (same length)   |
//   | Chainable?        | No (`undefined.filter`!)  | Yes (`.map().filter()`)   |
//   | Primary intent    | Side effects (log/DOM/I/O)| Pure 1-to-1 transformation|
//   | Allocates array?  | No                        | Yes (length === arr.length|
//   | Breakable?        | No (except throwing)      | No (except throwing)      |
//   +-------------------+---------------------------+---------------------------+
//
// Mental Model:
//   - Reach for `map()` when you can finish the sentence:
//     "I have an array of X and I want a NEW array of Y."
//   - Reach for `forEach()` (or `for...of`) when you want to DO something with
//     each item and do NOT need a transformed array back.

console.log("=== CONCEPT 1: Return Value & Chainability ===");
{
  const nums = [1, 2, 3, 4];
  const fromForEach = nums.forEach((n) => n * 2); // return value of callback is ignored!
  const fromMap = nums.map((n) => n * 2);

  console.log("forEach return value:", fromForEach); // undefined
  console.log("map return value    :", fromMap); // [2, 4, 6, 8]
  console.log("Chained map->filter :", nums.map((n) => n * 10).filter((n) => n > 20)); // [30, 40]
}

// ============================================================================
// CONCEPT 2: Early Termination (`break`, `continue`, & `return`)
// ============================================================================
// Common Misconception:
//   "I'll put `return` inside `forEach` to stop the loop early."
//
// Why that fails:
//   1. `break` and `continue` inside a callback function are a `SyntaxError`
//      because `forEach` / `map` execute a regular JS function per element, NOT
//      a loop body!
//   2. `return` inside the callback ONLY exits that single callback invocation —
//      meaning it behaves like `continue` (skips the rest of the current item)
//      and moves right on to the next element!
//
// What to use when you actually need to stop early:
//   - `for...of` (supports `break`, `continue`, and `return` from outer fn)
//   - `.find()` / `.findIndex()` (stops at first match)
//   - `.some()` / `.every()` (stops on first `true` / `false`)

console.log("\n=== CONCEPT 2: return Inside forEach Acts Like continue ===");
{
  const visited = [];
  [10, 20, 30, 40].forEach((n) => {
    if (n === 20) return; // skips ONLY 20, does NOT stop loop!
    visited.push(n);
  });
  console.log("forEach with early return:", visited); // [10, 30, 40]

  const stopped = [];
  for (const n of [10, 20, 30, 40]) {
    if (n === 30) break; // actually terminates loop!
    stopped.push(n);
  }
  console.log("for...of with break     :", stopped); // [10, 20]
}

// ============================================================================
// CONCEPT 3: `async/await` Pitfall — Why `forEach` Does Not Await
// ============================================================================
// Internally, `Array.prototype.forEach` looks roughly like:
//   for (let i = 0; i < len; i++) {
//     if (i in this) callback.call(thisArg, this[i], i, this); // NO `await`!
//   }
//   return undefined;
//
// What happens when you pass an `async` callback to `forEach`?
//   1. Each `async` callback immediately returns a `Promise` — which `forEach`
//      completely ignores and throws away!
//   2. All async tasks start concurrently, and code AFTER `forEach(...)` runs
//      BEFORE any awaited work finishes!
//
// Solutions:
//   - Concurrent (run all, then wait for all):
//       `const results = await Promise.all(items.map(async (item) => ...))`
//   - Sequential (one after another, waiting between items):
//       `for (const item of items) { await processItem(item); }`

console.log("\n=== CONCEPT 3: async/await with map vs for...of ===");
{
  const delay = (ms, val) => new Promise((res) => setTimeout(() => res(val), ms));

  async function runAsyncComparison() {
    const inputs = [1, 2, 3];

    // Concurrent via `map` + `Promise.all`
    const concurrentResults = await Promise.all(inputs.map((n) => delay(5, n * 10)));

    // Sequential via `for...of`
    const sequentialResults = [];
    for (const n of inputs) {
      sequentialResults.push(await delay(5, n * 100));
    }

    console.log("[CONCEPT 3 Async] Promise.all(map):", concurrentResults);
    console.log("[CONCEPT 3 Async] Sequential for...of:", sequentialResults);
  }

  runAsyncComparison();
}

// ============================================================================
// CONCEPT 4: In-Flight Array Mutation & Sparse Holes
// ============================================================================
// Spec Guarantees for BOTH `forEach` and `map`:
//   1. `length` is read ONCE before iteration begins. Pushing new items inside
//      the callback will NEVER be visited by that `forEach`/`map` call.
//   2. Sparse empty slots (`[1, , 3]`) are SKIPPED — callback is NOT called for
//      holes (`forEach` skips them; `map` leaves the slot empty in the output).
//   3. If an unvisited future element is `pop()`ed or `delete`d before its
//      turn, it becomes absent and is skipped too!

console.log("\n=== CONCEPT 4: Length Snapshot & Sparse Holes ===");
{
  const growing = [1, 2];
  const seen = [];
  growing.forEach((n) => {
    seen.push(n);
    if (n === 1) growing.push(99); // pushed beyond initial length=2
  });
  console.log("Visited during push:", seen, "| growing now:", growing); // [1, 2] | [1, 2, 99]

  const sparse = [1, , 3];
  let mapRuns = 0;
  const sparseMapped = sparse.map((n) => {
    mapRuns++;
    return n * 2;
  });
  console.log("Sparse mapRuns:", mapRuns, "| sparseMapped:", sparseMapped); // 2 | [2, <1 empty item>, 6]
}

// ============================================================================
// CONCEPT 5: Anti-Patterns & The Hidden Object-Mutation Trap Inside `map()`
// ============================================================================
// Anti-Pattern 1 — Using `map()` for side effects and discarding the result:
//   `users.map(u => sendEmail(u))`
//   This allocates a pointless array of `undefined`s and signals to readers
//   that you intended a transformation. Use `forEach` or `for...of` instead.
//
// Anti-Pattern 2 — Mutating element objects inside `map()`:
//   `const updated = users.map(u => { u.active = true; return u; });`
//   `map()` creates a new OUTER array, NOT clones of the objects inside it!
//   Mutating `u.active` mutates the ORIGINAL `users` objects too!
//   Fix: return a new object `{ ...u, active: true }`.

console.log("\n=== CONCEPT 5: Immutable Object Transform Inside map() ===");
{
  const users = [{ name: "Rishu", active: false }];

  // SAFE: returns new object instead of mutating `u`
  const activated = users.map((u) => ({ ...u, active: true }));
  console.log("Original user intact :", users[0]); // { name: 'Rishu', active: false }
  console.log("New mapped user      :", activated[0]); // { name: 'Rishu', active: true }
}

// ============================================================================
// CONCEPT 6: `thisArg` Parameter & Choosing the Right Loop
// ============================================================================
// Both `forEach(cb, thisArg)` and `map(cb, thisArg)` accept an optional second
// argument `thisArg` that sets `this` inside regular callbacks (ignored by arrow
// functions because arrow `this` is lexical).
//
// Quick Selection Guide:
//   - Need transformed array of same length?         -> `map()`
//   - Need side effect for every item (sync)?        -> `forEach()` or `for...of`
//   - Need `break`, `continue`, or sequential `await`? -> `for...of`
//   - Need concurrent async results?                 -> `Promise.all(arr.map(...))`

console.log("\n=== CONCEPT 6: thisArg with Regular Callback ===");
{
  const multiplier = {
    factor: 3,
    scaleAll(arr) {
      return arr.map(function (n) {
        return n * this.factor;
      }, this);
    },
  };
  console.log("Scaled with thisArg:", multiplier.scaleAll([2, 4, 6])); // [6, 12, 18]
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Transform raw records cleanly with `map()`, then trigger side-effect logging
// with `forEach()`.
//
// Concept Summary Table:
//   +-------------------+----------------------------+-------------------------+
//   | Task              | Best Tool                  | Why                     |
//   +-------------------+----------------------------+-------------------------+
//   | Pure transform    | `arr.map(fn)`              | Returns chainable array |
//   | Sync side effect  | `arr.forEach` / `for..of`  | Avoids wasted allocation|
//   | Early break/exit  | `for..of` / `some` / `find`| `return` won't break!   |
//   | Concurrent async  | `Promise.all(arr.map(...))`| `forEach` ignores awaits|
//   | Sequential async  | `for (const x of arr)`     | Awaits one by one       |
//   +-------------------+----------------------------+-------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const rawLogs = [
    { user: "rishu", ms: 42 },
    { user: "alex", ms: 120 },
  ];

  // Step 1: Pure transformation (`map`)
  const formatted = rawLogs.map((entry, idx) => ({
    ...entry,
    label: `#${idx + 1} ${entry.user.toUpperCase()} (${entry.ms}ms)`,
  }));

  // Step 2: Side effect (`forEach`)
  const auditTrail = [];
  formatted.forEach((item) => auditTrail.push(item.label));

  console.log("Formatted objects :", formatted);
  console.log("Audit trail output:", auditTrail);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. map, filter, reduce, find   (See 1.33-map-filter-reduce-find.js)
//   2. some vs every               (See 1.35-some-vs-every.js)
//   3. Shallow vs Deep Copy        (See 1.31-shallow-copy-vs-deep-copy.js)
//   4. Pure vs Impure Functions    (See 1.17-pure-vs-impure-functions.js)
//   5. Arrow vs Regular `this`     (See 1.19-arrow-functions-vs-normal-functions.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `const x = [1, 2, 3].forEach(n => n * 10);` assign to `x`?
//     -> `undefined` (`forEach` always returns `undefined`).
//
// Q2: What does `[1, 2, 3].map((n) => { if (n === 2) return; return n * 2; })`
//     return?
//     -> `[2, undefined, 6]` (an empty `return;` returns `undefined` for index 1).
//
// Q3: If you push `4` onto `[1, 2, 3]` during `.forEach`, will `4` be logged?
//     -> No; initial `length` (3) is locked before the loop starts.
//
// Q4: Why can't you write `break;` inside `.forEach(...)`?
//     -> `SyntaxError: Illegal break statement` — callbacks are functions, not loops.
//
// Q5: How do you run an async function on every array item and wait for ALL of
//     them to finish?
//     -> `await Promise.all(arr.map(async (item) => ...))`.
//
// Q6 (Coding): Fix the mutation bug in `addTax(items)` so `original` is untouched.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1:", [1, 2, 3].forEach((n) => n * 10)); // undefined
  console.log(
    "Q2:",
    [1, 2, 3].map((n) => {
      if (n === 2) return;
      return n * 2;
    })
  ); // [2, undefined, 6]

  const original = [{ item: "Book", price: 100 }];
  const addTax = (items) =>
    items.map((x) => ({ ...x, priceWithTax: Number((x.price * 1.1).toFixed(2)) }));
  const taxed = addTax(original);
  console.log("Q6 original:", original[0], "| taxed:", taxed[0]);
}
