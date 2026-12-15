/**
 * ============================================================================
 * 1.35 some() vs every() — Complete Deep Explanation
 * ============================================================================
 *
 * `some()` and `every()` are boolean predicate methods on `Array.prototype`
 * that short-circuit as soon as the answer is known. Mastering them lets you
 * replace clumsy flag variables + `forEach` loops with expressive, fast checks.
 *
 * We will break this topic into 6 core concepts:
 *   1. Core Semantics: Existential (`some` = OR) vs Universal (`every` = AND)
 *   2. Short-Circuiting Mechanics & Step-by-Step Execution Trace
 *   3. The Empty Array Trap — Mathematical Vacuous Truth (`[].every(...)`)
 *   4. De Morgan's Laws & Replacing `includes()` / Imperative Flag Loops
 *   5. Sparse Arrays, `thisArg`, & In-Flight Length Locking
 *   6. Writing Spec-Aware Polyfills (`mySome`, `myEvery`)
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.35-some-vs-every.js
 */

// ============================================================================
// CONCEPT 1: Core Semantics (`some` = Logical OR vs `every` = Logical AND)
// ============================================================================
// Both take `(element, index, array)` and coerce the callback result to a
// boolean (truthy / falsy). Neither mutates the array.
//
// Comparison Table:
//   +---------------+------------------------------+--------------------------+
//   | Feature       | `arr.some(fn)`               | `arr.every(fn)`          |
//   +---------------+------------------------------+--------------------------+
//   | Logic         | Existential (`∃`, OR)        | Universal (`∀`, AND)     |
//   | Returns true  | At least ONE passes `fn`     | ALL elements pass `fn`   |
//   | Short-circuits| On FIRST truthy result       | On FIRST falsy result    |
//   | Empty `[]`    | `false`                      | `true` (Vacuous Truth!)  |
//   +---------------+------------------------------+--------------------------+

console.log("=== CONCEPT 1: Core Semantics ===");
{
  const nums = [2, 4, 7, 8];
  console.log("some odd?  ", nums.some((n) => n % 2 !== 0)); // true (7 is odd)
  console.log("every even?", nums.every((n) => n % 2 === 0)); // false (7 fails)
}

// ============================================================================
// CONCEPT 2: Short-Circuiting Mechanics & Trace
// ============================================================================
// Why use `some`/`every` instead of `filter(...).length > 0`?
//   `arr.filter(fn).length > 0` ALWAYS scans the ENTIRE array and allocates a
//   new array, even if index 0 already matched!
//   `arr.some(fn)` stops immediately on the first match — O(1) best case!
//
// Execution Trace:
//   [1, 5, 10, 20].some(n => n >= 5)
//     idx 0: n = 1  -> false (keep going)
//     idx 1: n = 5  -> true  (STOP! Return `true`; indices 2 & 3 never checked!)
//
//   [2, 4, 5, 8].every(n => n % 2 === 0)
//     idx 0: n = 2  -> true  (keep going)
//     idx 1: n = 4  -> true  (keep going)
//     idx 2: n = 5  -> false (STOP! Return `false`; index 3 never checked!)

console.log("\n=== CONCEPT 2: Short-Circuit Proof ===");
{
  let someCalls = 0;
  const hasBig = [1, 5, 10, 20].some((n) => {
    someCalls++;
    return n >= 5;
  });

  let everyCalls = 0;
  const allEven = [2, 4, 5, 8].every((n) => {
    everyCalls++;
    return n % 2 === 0;
  });

  console.log("some result :", hasBig, "| checks:", someCalls); // true, 2
  console.log("every result:", allEven, "| checks:", everyCalls); // false, 3
}

// ============================================================================
// CONCEPT 3: The Empty Array Trap — Vacuous Truth
// ============================================================================
// Classic Interview Trap:
//   What does `[].every(x => x > 100)` return?
//   Answer: `true`! (And the callback runs ZERO times!)
//
// Why?
//   In predicate logic, "For ALL elements x in the empty set, P(x) is true"
//   is VACUOUSLY TRUE because there is NO counterexample element that makes
//   P(x) false.
//   Conversely, `[].some(P)` is `false` because there is no element to make it true.
//
// Real-World Production Bug Example:
//   `const canDeploy = checks.every(c => c.passed);`
//   If `checks` accidentally came back as `[]` (no tests ran!), `canDeploy`
//   would silently evaluate to `true`!
//   Fix: Always guard with length when at least one item is required:
//     `const canDeploy = checks.length > 0 && checks.every(c => c.passed);`

console.log("\n=== CONCEPT 3: Empty Array Vacuous Truth ===");
{
  let runs = 0;
  const emptyEvery = [].every(() => {
    runs++;
    return false;
  });
  const emptySome = [].some(() => true);

  console.log("[].every(() => false):", emptyEvery, "| callback runs:", runs); // true, 0
  console.log("[].some(() => true)  :", emptySome); // false

  const checks = [];
  const unsafeDeploy = checks.every((c) => c.passed);
  const safeDeploy = checks.length > 0 && checks.every((c) => c.passed);
  console.log("unsafeDeploy:", unsafeDeploy, "| safeDeploy:", safeDeploy); // true | false
}

// ============================================================================
// CONCEPT 4: De Morgan's Laws & Replacing `includes()` / `forEach()` Flags
// ============================================================================
// Logical Equivalence (De Morgan's Laws):
//   - `!arr.some(fn)`  === `arr.every(x => !fn(x))`   ("none match")
//   - `!arr.every(fn)` === `arr.some(x => !fn(x))`    ("at least one fails")
//
// When `some()` beats `includes()`:
//   `arr.includes(val)` only checks flat equality (`SameValueZero`) for
//   primitives or identical object references. `arr.some(item => item.id === 5)`
//   checks object properties cleanly!

console.log("\n=== CONCEPT 4: De Morgan Equivalence & Object Matching ===");
{
  const users = [
    { id: 1, verified: true },
    { id: 2, verified: false },
  ];

  const noneUnverifiedA = !users.some((u) => !u.verified);
  const noneUnverifiedB = users.every((u) => u.verified);
  console.log("De Morgan equal?", noneUnverifiedA === noneUnverifiedB, noneUnverifiedA); // true, false

  const hasId2 = users.some((u) => u.id === 2);
  console.log("Has user id 2?", hasId2); // true
}

// ============================================================================
// CONCEPT 5: Sparse Arrays, `thisArg`, & Length Locking
// ============================================================================
// Just like `map`, `filter`, and `forEach`:
//   - `some()` and `every()` SKIP empty slots in sparse arrays (`[1, , 3]`).
//   - Pitfall: `[1, , 3].every(x => x !== undefined)` returns `true` even though
//     `arr[1]` reads as `undefined`, because index `1` is skipped!
//   - Both accept optional `thisArg` as the 2nd argument.

console.log("\n=== CONCEPT 5: Sparse Arrays & thisArg ===");
{
  const sparse = [1, , 3];
  let visited = 0;
  const allNumbers = sparse.every((x) => {
    visited++;
    return typeof x === "number";
  });
  console.log("sparse.every(number):", allNumbers, "| visited:", visited); // true, 2

  const policy = {
    minAge: 18,
    allAdults(ages) {
      return ages.every(function (age) {
        return age >= this.minAge;
      }, this);
    },
  };
  console.log("allAdults([20, 25]):", policy.allAdults([20, 25])); // true
}

// ============================================================================
// CONCEPT 6: Writing Spec-Aware Polyfills (`mySome`, `myEvery`)
// ============================================================================
// Notice how clean the symmetry is:
//   - `mySome` returns `true` on first truthy hit, default `false`.
//   - `myEvery` returns `false` on first falsy miss, default `true`.
//   - Both lock `len = this.length` upfront and skip sparse holes (`i in this`).

console.log("\n=== CONCEPT 6: Polyfills mySome & myEvery ===");
{
  Array.prototype.mySome = function (cb, thisArg) {
    if (typeof cb !== "function") throw new TypeError(`${cb} is not a function`);
    const len = this.length;
    for (let i = 0; i < len; i++) {
      if (i in this && cb.call(thisArg, this[i], i, this)) return true;
    }
    return false;
  };

  Array.prototype.myEvery = function (cb, thisArg) {
    if (typeof cb !== "function") throw new TypeError(`${cb} is not a function`);
    const len = this.length;
    for (let i = 0; i < len; i++) {
      if (i in this && !cb.call(thisArg, this[i], i, this)) return false;
    }
    return true;
  };

  console.log("mySome (>3) :", [1, 2, 4].mySome((x) => x > 3)); // true
  console.log("myEvery (>0):", [1, 2, 4].myEvery((x) => x > 0)); // true
  console.log("[].myEvery  :", [].myEvery(() => false)); // true
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// A permission & form-validation engine combining `every()` (all required
// rules pass) and `some()` (at least one allowed role matches).
//
// Concept Summary Table:
//   +-----------------+-------------------+-------------------+------------------+
//   | Method          | Short-Circuits On | Empty `[]` Result | Sparse Holes     |
//   +-----------------+-------------------+-------------------+------------------+
//   | `arr.some(fn)`  | First truthy      | `false`           | Skipped          |
//   | `arr.every(fn)` | First falsy       | `true` (vacuous!) | Skipped          |
//   +-----------------+-------------------+-------------------+------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function canSubmitOrder(user, cartItems, rules) {
    const hasAccess = user.roles.some((role) => ["buyer", "admin"].includes(role));
    const nonEmptyCart = cartItems.length > 0;
    const allItemsValid =
      nonEmptyCart && cartItems.every((item) => item.qty > 0 && item.inStock);
    const passesRules = rules.length > 0 && rules.every((rule) => rule(user, cartItems));

    return hasAccess && allItemsValid && passesRules;
  }

  const ok = canSubmitOrder(
    { roles: ["guest", "buyer"], verified: true },
    [{ name: "Keyboard", qty: 1, inStock: true }],
    [(u) => u.verified]
  );
  console.log("Can submit order?", ok); // true
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. map, filter, reduce, find   (See 1.33-map-filter-reduce-find.js)
//   2. forEach vs map              (See 1.34-forEach-vs-map.js)
//   3. Short-Circuit Evaluation    (See 1.30-short-circuit-evaluation.js)
//   4. Object & Array Methods      (See 1.32-object-and-array-methods.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `[].every(x => x === 999)` return?
//     -> `true` (vacuous truth on an empty array).
//
// Q2: What does `[].some(x => true)` return?
//     -> `false`.
//
// Q3: If `arr = [10, 20, 30, 40]`, how many times does `arr.some(n => n === 20)`
//     invoke the callback?
//     -> 2 times (index 0 -> false, index 1 -> true, then stops).
//
// Q4: Which is faster on a 1,000,000-element array where index 0 matches:
//     `arr.filter(fn).length > 0` or `arr.some(fn)`?
//     -> `arr.some(fn)` (O(1) early exit + zero array allocation!).
//
// Q5: What does `[1, , 3].every(x => x !== undefined)` return?
//     -> `true` (sparse holes are skipped!).
//
// Q6 (Coding): Write `none(arr, predicate)` using `.some()` that returns `true`
//     only when NO element satisfies `predicate`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1 [].every:", [].every((x) => x === 999)); // true
  console.log("Q2 [].some :", [].some(() => true)); // false
  console.log("Q5 sparse  :", [1, , 3].every((x) => x !== undefined)); // true

  const none = (arr, predicate) => !arr.some(predicate);
  console.log("Q6 none([2,4,6], odd):", none([2, 4, 6], (n) => n % 2 !== 0)); // true
  console.log("Q6 none([2,5,6], odd):", none([2, 5, 6], (n) => n % 2 !== 0)); // false
}
