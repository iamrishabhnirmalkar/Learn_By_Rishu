/**
 * ============================================================================
 * 1.17 Pure vs Impure Functions — Complete Deep Explanation
 * ============================================================================
 *
 * Pure functions are the heart of predictable, testable, bug-resistant code
 * in functional programming, React state updates, Redux reducers, and testing.
 *
 * We will break this topic into 6 core concepts:
 *   1. The Two Strict Rules of Purity (Determinism & No Side Effects)
 *   2. Referential Transparency & Why Engines/Tests Love It
 *   3. Hidden Impurity Traps (In-Place Array Methods, Objects, Date/Random)
 *   4. Reading External Constants vs External Mutable State
 *   5. Structural Sharing & Immutable Updates (React / Redux Style)
 *   6. Managing Necessary Side Effects (Pure Core, Impure Shell)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.17-pure-vs-impure-functions.js
 */

// ============================================================================
// CONCEPT 1: The Two Strict Rules of Purity
// ============================================================================
// A function is PURE if and only if BOTH rules hold:
//
//   Rule 1 — Deterministic (Same Input -> Same Output):
//     Given the exact same arguments, it MUST always return the exact same value,
//     no matter how many times or when you call it.
//     Breaks determinism: reading `let` globals, `Math.random()`, `Date.now()`,
//     mutable object configs, or environment/network responses.
//
//   Rule 2 — No Observable Side Effects:
//     Calling the function must NOT change anything outside its own local scope.
//     Side effects include:
//       - Mutating input arguments (objects/arrays passed by reference)
//       - Mutating external/global variables
//       - Writing to DOM, files, databases, network, or even `console.log`!
//
// Mental Model:
//   Pure Function   = Sealed Vending Machine (coin + code in -> snack out;
//                     doesn't repaint the wall or change tomorrow's prices)
//   Impure Function = Reads a fluctuating chalkboard AND writes back onto it.

console.log("=== CONCEPT 1: Pure vs Impure Basics ===");
{
  // PURE: depends only on `a` and `b`, mutates nothing
  const add = (a, b) => a + b;
  console.log("Pure add(2, 3) twice:", add(2, 3), add(2, 3)); // 5, 5

  // IMPURE: reads AND mutates external `taxRate`
  let taxRate = 0.1;
  function calculateTotalImpure(price) {
    taxRate += 0.01; // Side effect!
    return Number((price * (1 + taxRate)).toFixed(2));
  }
  console.log("Impure call 1:", calculateTotalImpure(100)); // 111
  console.log("Impure call 2:", calculateTotalImpure(100)); // 112 (different!)
}

// ============================================================================
// CONCEPT 2: Referential Transparency & Memoization
// ============================================================================
// What is Referential Transparency?
//   An expression is referentially transparent if you can replace the function
//   call with its computed return value anywhere in the program without
//   changing the program's behavior!
//
//   Example:
//     `const result = add(2, 3) + add(2, 3);`
//     Can be safely replaced by:
//     `const result = 5 + 5;`
//
// Why this matters practically:
//   1. Safe Memoization: Since `f(x)` always gives the same output, you can cache
//      `(x -> result)` safely without stale data bugs.
//   2. Safe Reordering / Parallelism: Calling `f(a)` before `g(b)` produces the
//      exact same result as calling `g(b)` before `f(a)` when both are pure.
//   3. Zero-Mock Unit Testing: `expect(calcDiscount(100, 0.2)).toBe(80)` needs no
//      database stubs, fake clocks, or global teardown.

console.log("\n=== CONCEPT 2: Referential Transparency & Safe Memoization ===");
{
  function memoizePure(fn) {
    const cache = new Map();
    return function (arg) {
      if (cache.has(arg)) return cache.get(arg);
      const value = fn(arg);
      cache.set(arg, value);
      return value;
    };
  }

  let computations = 0;
  const squarePure = (n) => {
    computations += 1; // Counter just to observe cache hits in demo
    return n * n;
  };

  const fastSquare = memoizePure(squarePure);
  console.log("fastSquare(12) 1st:", fastSquare(12)); // 144 (computed)
  console.log("fastSquare(12) 2nd:", fastSquare(12)); // 144 (cached!)
  console.log("Actual computations:", computations); // 1
}

// ============================================================================
// CONCEPT 3: Hidden Impurity Traps in Everyday JavaScript
// ============================================================================
// Many JS developers accidentally write impure functions because objects and
// arrays are passed by REFERENCE (specifically, copy-of-reference) and several
// built-in Array methods mutate in place!
//
//   +------------------------+---------------------------------------------+
//   | Mutating (IMPURE!)     | Non-Mutating Alternative (PURE!)            |
//   +------------------------+---------------------------------------------+
//   | arr.push(x)            | [...arr, x]                                 |
//   | arr.pop()              | arr.slice(0, -1)                            |
//   | arr.splice(i, n, ...x) | arr.toSpliced(i, n, ...x) (ES2023) / slice  |
//   | arr.sort(cmp)          | arr.toSorted(cmp) / [...arr].sort(cmp)      |
//   | arr.reverse()          | arr.toReversed() / [...arr].reverse()       |
//   | obj.prop = val         | { ...obj, prop: val }                       |
//   +------------------------+---------------------------------------------+
//
// Also watch out for implicit non-determinism:
//   - `new Date()` / `Date.now()` inside a function -> depends on current clock!
//   - `Math.random()` inside a function -> depends on PRNG state!
//   Fix: Inject `now` or `rng` as an explicit parameter (`formatAge(birthYear, currentYear)`).

console.log("\n=== CONCEPT 3: In-Place Mutation Trap vs Pure Copy ===");
{
  function sortImpure(arr) {
    return arr.sort((a, b) => a - b); // Mutates caller's array!
  }

  function sortPure(arr) {
    // Use ES2023 `.toSorted()` when available, or `[...arr].sort(...)`
    return typeof arr.toSorted === "function"
      ? arr.toSorted((a, b) => a - b)
      : [...arr].sort((a, b) => a - b);
  }

  const original = [30, 10, 20];
  const pureSorted = sortPure(original);
  console.log("After sortPure   -> original:", original, "| pureSorted:", pureSorted);

  const impureSorted = sortImpure(original);
  console.log("After sortImpure -> original:", original, "| impureSorted:", impureSorted);
}

// ============================================================================
// CONCEPT 4: External Constants vs External Mutable State
// ============================================================================
// Common Misconception:
//   "A pure function cannot reference ANY variable outside its parameters."
//   -> NOT QUITE!
//
// If an external binding is truly constant and immutable (like `const PI = 3.14159`
// or `Object.freeze({ ... })`), reading it does NOT break purity because its
// value can NEVER change between calls.
//
// However, reading:
//   - an external `let` variable, OR
//   - a `const` object whose properties CAN still be mutated (`const cfg = { rate: 2 }`)
// BREAKS determinism and makes the function IMPURE!

console.log("\n=== CONCEPT 4: External Constant vs External Mutable Binding ===");
{
  const GST_RATE = 0.18; // Immutable primitive constant
  const calcGstPure = (amount) => Number((amount * GST_RATE).toFixed(2));

  const mutableConfig = { multiplier: 2 }; // `const` binding, MUTABLE object!
  const scaleImpure = (n) => n * mutableConfig.multiplier;

  console.log("calcGstPure(100):", calcGstPure(100)); // Always 18
  console.log("scaleImpure(5) before:", scaleImpure(5)); // 10
  mutableConfig.multiplier = 10;
  console.log("scaleImpure(5) after :", scaleImpure(5)); // 50 (Non-deterministic!)
}

// ============================================================================
// CONCEPT 5: Structural Sharing & Immutable Nested Updates (React / Redux)
// ============================================================================
// Why do React and Redux require pure state updates?
//   React compares references (`prevState === nextState`) to decide whether to
//   re-render. If you mutate `state.user.prefs.theme = "dark"` in place:
//     - `prevState === state` is STILL `true` -> React skips re-rendering!
//     - Time-travel debugging & undo/redo break because old state was overwritten.
//
// Structural Sharing Mental Model:
//   When updating `user.prefs.theme`, you only clone the path down to `theme`
//   (`root`, `user`, `prefs`) and REUSE unchanged sibling references!
//
//     oldState { user, items }       newState { user*, items }
//                 |    \                       |       /
//                 |     +-----> [shared items] <------+
//                 v                            v
//             oldUser { name, prefs }      newUser { name, prefs* }
//
//   (Notice `structuredClone()` clones everything deeply; spread cloning along
//   the changed path preserves unchanged references so memoized children stay fast!)

console.log("\n=== CONCEPT 5: Immutable Nested State Update (Structural Sharing) ===");
{
  const state = {
    user: { name: "Rishu", prefs: { theme: "light", alerts: true } },
    items: ["laptop", "mouse"],
  };

  function toggleThemePure(currState) {
    return {
      ...currState,
      user: {
        ...currState.user,
        prefs: {
          ...currState.user.prefs,
          theme: currState.user.prefs.theme === "light" ? "dark" : "light",
        },
      },
    };
  }

  const nextState = toggleThemePure(state);
  console.log("Old theme:", state.user.prefs.theme); // "light"
  console.log("New theme:", nextState.user.prefs.theme); // "dark"
  console.log("Root changed? :", state !== nextState); // true
  console.log("Items shared? :", state.items === nextState.items); // true (Structural sharing!)
}

// ============================================================================
// CONCEPT 6: Architecture — "Pure Core, Impure Shell"
// ============================================================================
// Real programs MUST have side effects (reading DB, rendering DOM, writing logs,
// sending HTTP requests) — otherwise they couldn't interact with the world!
//
// Professional engineering rule: **Functional Core, Imperative Shell**
//   - Keep business logic (validation, pricing, sorting, state transitions)
//     in PURE functions that are easy to test and reason about.
//   - Push side effects (I/O, timestamps, random IDs, logging) to the outer
//     edge ("shell") and pass their results into the pure core as arguments.
//
//   [Impure Shell: reads Date.now(), DB, console.log]
//          |  passes plain data in
//          v
//   [Pure Core: validateOrder, applyDiscounts, computeTotals]
//          |  returns new state / actions
//          v
//   [Impure Shell: saves to DB, sends response]

console.log("\n=== CONCEPT 6: Pure Core, Impure Shell (Cart Example) ===");
{
  // PURE CORE: no global reads, no input mutation
  function addItemPure(cart, item) {
    const existing = cart.find((entry) => entry.id === item.id);
    if (existing) {
      return cart.map((entry) =>
        entry.id === item.id ? { ...entry, qty: entry.qty + item.qty } : entry
      );
    }
    return [...cart, { ...item }];
  }

  function calculateSubtotalPure(cart) {
    return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  }

  // IMPURE SHELL: owns state transitions & printing
  const cart1 = [{ id: "book", qty: 1, price: 20 }];
  const cart2 = addItemPure(cart1, { id: "book", qty: 2, price: 20 });
  const cart3 = addItemPure(cart2, { id: "pen", qty: 3, price: 5 });

  console.log("cart1 (untouched):", cart1);
  console.log("cart3 (updated)  :", cart3);
  console.log("cart3 subtotal   :", calculateSubtotalPure(cart3)); // 75
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's compare an impure invoice generator (depends on clock & mutates input)
// refactored into a Pure Core + Impure Shell pipeline.
//
// Concept Summary Table:
//   +---------------------------+-------------------------------------------+
//   | Property                  | How Achieved in Final Design              |
//   +---------------------------+-------------------------------------------+
//   | Deterministic             | `issuedAt` & `discountPct` passed as args |
//   | No input mutation         | Returns new sorted lineItems via spread   |
//   | Referential transparency  | Same args always produce identical object |
//   | Separated I/O             | `console.log` lives only in outer shell   |
//   +---------------------------+-------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  // Pure Core
  function buildInvoice(items, discountPct, issuedAtIso) {
    const sortedItems = [...items].sort((a, b) => b.price - a.price);
    const gross = sortedItems.reduce((sum, x) => sum + x.price * x.qty, 0);
    const discount = Number(((gross * discountPct) / 100).toFixed(2));
    const net = Number((gross - discount).toFixed(2));

    return {
      issuedAt: issuedAtIso,
      lineItems: sortedItems,
      gross,
      discount,
      net,
    };
  }

  // Impure Shell
  const rawItems = [
    { name: "Notebook", price: 15, qty: 2 },
    { name: "Keyboard", price: 80, qty: 1 },
  ];
  const nowIso = new Date().toISOString();
  const invoice = buildInvoice(rawItems, 10, nowIso);

  console.log("Raw items still in original order:", rawItems.map((i) => i.name));
  console.log("Generated pure invoice totals:", {
    gross: invoice.gross,
    discount: invoice.discount,
    net: invoice.net,
    topItem: invoice.lineItems[0].name,
  });
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Shallow Copy vs Deep Copy     -> See 1.31-shallow-copy-vs-deep-copy.js
//   2. Array Immutability Methods    -> See 1.33-map-filter-reduce-find.js, 1.36-slice-vs-splice.js
//   3. Object.freeze vs Object.seal  -> See 1.37-object-freeze-vs-object-seal.js
//   4. Currying & Function Compose   -> See 1.24-currying.js, 1.25-function-composition.js
//   5. Closures (Private State)      -> See 1.13-closures.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Is `const logDouble = (x) => { console.log(x); return x * 2; }` pure?
//     -> NO! `console.log` performs external I/O (a side effect).
//
// Q2: Why does `function f(arr) { return arr.reverse(); }` break purity?
//     -> `.reverse()` mutates the caller's array in place! Use `[...arr].reverse()`
//        or `arr.toReversed()`.
//
// Q3: If a function reads a global `const TAX = 0.05`, is it still pure?
//     -> YES, as long as `TAX` is an immutable constant value.
//
// Q4: What does "referentially transparent" mean?
//     -> Replacing `fn(args)` with its return value leaves program behavior identical.
//
// Q5: Can a pure function create and mutate a local array inside itself before
//     returning it?
//     -> YES! Local mutations that never escape or affect external state are still pure!
//        (e.g., `const copy = []; copy.push(1); return copy;` is pure!)
//
// Q6 (Coding): Write a pure function `removeAtIndex(arr, index)` that removes
//     an element without mutating `arr` and handles negative/out-of-bounds indices.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function removeAtIndex(arr, index) {
    if (index < 0 || index >= arr.length) return [...arr];
    return [...arr.slice(0, index), ...arr.slice(index + 1)];
  }

  const nums = [10, 20, 30, 40];
  const updated = removeAtIndex(nums, 1);
  console.log("Q6 original:", nums); // [10, 20, 30, 40]
  console.log("Q6 removed :", updated); // [10, 30, 40]
  console.log("Q6 out-of-bounds:", removeAtIndex(nums, 99)); // [10, 20, 30, 40] (fresh copy)
}
