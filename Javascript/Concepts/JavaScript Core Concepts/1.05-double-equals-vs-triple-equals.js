/**
 * ============================================================================
 * 1.5 Double Equals (==) vs Triple Equals (===) — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand JavaScript's equality operators by looking directly at the
 * ECMAScript specification algorithms (`IsLooselyEqual`, `IsStrictlyEqual`,
 * and `SameValue`), rather than repeating "double equals checks value, triple
 * equals checks value and type" (which is incomplete!).
 *
 * We will break this topic into 6 core concepts:
 *   1. `==`, `===`, and `Object.is()` — Three Flavors of Equality
 *   2. Under the Hood: `IsStrictlyEqual` vs `IsLooselyEqual` Step-by-Step
 *   3. The `null == undefined` Island (and the ONE Intentional `==` Pattern)
 *   4. Step-by-Step Breakdown of Classic Puzzles (`[] == ![]`, `"true" == true`)
 *   5. Non-Transitivity & Stateful `valueOf()` (`a == 1 && a == 2 && a == 3`)
 *   6. Engineering Rules & Implementing `Object.is()` From Scratch
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.05-double-equals-vs-triple-equals.js
 */

// ============================================================================
// CONCEPT 1: Three Flavors of Equality (`==`, `===`, `Object.is()`)
// ============================================================================
// Comparison Matrix:
//   +----------------------+-------------+-------------+------------------+
//   | Comparison           | == (Loose)  | === (Strict)| Object.is()      |
//   +----------------------+-------------+-------------+------------------+
//   | 5 vs "5"             | true        | false       | false            |
//   | null vs undefined    | true        | false       | false            |
//   | NaN vs NaN           | false       | false       | true             |
//   | +0 vs -0             | true        | true        | false            |
//   | {} vs {} (diff refs) | false       | false       | false            |
//   +----------------------+-------------+-------------+------------------+
//
// Important Clarification:
//   `===` does NOT forbid checking values — in fact, `===` checks types FIRST
//   (returning `false` immediately if types differ), and if types match, it
//   compares values! Meanwhile `==` ALSO checks types first — and if types
//   match, `==` literally delegates to `===`! The ONLY difference is what
//   happens when types DIFFER: `===` returns `false`, while `==` coerces!

console.log("=== CONCEPT 1: == vs === vs Object.is() ===");
{
  console.log('5 == "5"          :', 5 == "5"); // true
  console.log('5 === "5"         :', 5 === "5"); // false
  console.log("Object.is(5, '5') :", Object.is(5, "5")); // false
  console.log("NaN === NaN       :", NaN === NaN); // false
  console.log("Object.is(NaN,NaN):", Object.is(NaN, NaN)); // true
  console.log("+0 === -0         :", +0 === -0); // true
  console.log("Object.is(+0, -0) :", Object.is(+0, -0)); // false
}

// ============================================================================
// CONCEPT 2: Spec Algorithms — `IsStrictlyEqual` vs `IsLooselyEqual`
// ============================================================================
// 2.1 `IsStrictlyEqual(x, y)` (`x === y`):
//   1. If `Type(x) !== Type(y)`, return `false`.
//   2. If `Type(x)` is Number:
//        - If `x` is `NaN` or `y` is `NaN` -> `false`.
//        - If `+0` and `-0` -> `true`.
//        - Same numeric value -> `true`.
//   3. For `null`/`undefined` of same type -> `true`; for objects -> same ref.
//
// 2.2 `IsLooselyEqual(x, y)` (`x == y`) — Coercion Rules When Types Differ:
//   Rule A: `null == undefined` (and vice versa) -> `true`.
//   Rule B: Number vs String   -> `ToNumber(string)`, then re-compare!
//   Rule C: Boolean vs Any     -> `ToNumber(boolean)` (`true->1, false->0`), re-compare!
//   Rule D: Object vs Prim     -> `ToPrimitive(object)`, then re-compare!
//   Rule E: Anything else      -> `false`.
//
// Notice the golden pattern:
//   **`==` almost always pulls mismatched operands toward NUMBER!**
//   (Not boolean! That's why `"true" == true` is `false` -> `NaN == 1`!)

console.log("\n=== CONCEPT 2: Spec Rules in Action ===");
{
  console.log('"0" == 0      :', "0" == 0); // Rule B: 0 == 0 -> true
  console.log("false == 0    :", false == 0); // Rule C: 0 == 0 -> true
  console.log('"true" == true:', "true" == true); // Rule C -> "true" == 1 -> NaN == 1 -> false!
  console.log("[42] == 42    :", [42] == 42); // Rule D -> "42" == 42 -> 42 == 42 -> true
}

// ============================================================================
// CONCEPT 3: The `null == undefined` Island
// ============================================================================
// Per Rule A of `IsLooselyEqual`:
//   - `null == undefined` is `true`
//   - `undefined == null` is `true`
//   - Neither `null` nor `undefined` is loosely equal to ANY other value (`0`,
//     `""`, `false`, `NaN`, `{}`)!
//
// Why `val == null` is the ONE idiomatic use of `==`:
//   In professional JS, `if (val == null)` is a concise, spec-guaranteed check
//   for "is `val` null OR undefined?" without accidentally catching `0`, `""`,
//   or `false`. (Equivalent to `val === null || val === undefined`.)

console.log("\n=== CONCEPT 3: The null == undefined Island ===");
{
  console.log("null == undefined :", null == undefined); // true
  console.log("null === undefined:", null === undefined); // false
  console.log("null == 0         :", null == 0); // false!
  console.log("null == false     :", null == false); // false!
  console.log('undefined == ""   :', undefined == ""); // false!

  function hasValue(v) {
    return v != null; // True for 0, "", false; false ONLY for null/undefined
  }
  console.log("hasValue(0)       :", hasValue(0)); // true
  console.log("hasValue(null)    :", hasValue(null)); // false
}

// ============================================================================
// CONCEPT 4: Classic Tricky Puzzles Decoded Step-by-Step
// ============================================================================
// Puzzle 1: Why is `[] == ![]` TRUE?!
//   Step 1: `![]` runs first (unary `!` has higher precedence than `==`).
//           `[]` is an object -> truthy -> `![]` is `false`.
//           Now expression is: `[] == false`
//   Step 2: Rule C (Boolean -> Number): `false` becomes `0`.
//           Now expression is: `[] == 0`
//   Step 3: Rule D (Object -> ToPrimitive): `[].toString()` is `""`.
//           Now expression is: `"" == 0`
//   Step 4: Rule B (String -> Number): `Number("")` is `0`.
//           Now expression is: `0 == 0` -> `true`!
//
// Puzzle 2: Why is `[] == !{}` FALSE? Wait — `{}` is truthy too! So `!{}` is `false`,
//   and `[] == false` -> `true`! What about `{} == !{}`?
//   `!{}` -> `false` -> `0`. `({}).toString()` -> `"[object Object]"` -> `NaN` -> `false`!

console.log("\n=== CONCEPT 4: Step-by-Step Puzzles ===");
{
  console.log("[] == ![]  :", [] == ![]); // true
  console.log("({}) == ![]:", {} == ![]); // false ("[object Object]" -> NaN !== 0)
  console.log("[] == false:", [] == false); // true
  console.log('"" == false:', "" == false); // true
  console.log("[1,2] == '1,2':", [1, 2] == "1,2"); // true
}

// ============================================================================
// CONCEPT 5: Non-Transitivity & Stateful `valueOf()` Puzzle
// ============================================================================
// 5.1 `==` Is NOT Transitive!
//   In math, if A = B and B = C, then A = C.
//   With `==`:
//     `"" == 0`   -> `true` (string coerced to 0)
//     `0 == "0"`  -> `true` (string coerced to 0)
//     `"" == "0"` -> `false`! (both are strings -> direct string comparison!)
//
// 5.2 Making `(a == 1 && a == 2 && a == 3)` True:
//   Each `==` between an object and a number calls `ToPrimitive` (`Symbol.toPrimitive`
//   or `valueOf()`). If `valueOf()` increments an internal counter, each check
//   returns the next number!

console.log("\n=== CONCEPT 5: Non-Transitivity & Stateful valueOf ===");
{
  console.log('"" == 0   :', "" == 0); // true
  console.log('0 == "0"  :', 0 == "0"); // true
  console.log('"" == "0" :', "" == "0"); // false!

  const a = {
    current: 1,
    valueOf() {
      return this.current++;
    },
  };
  console.log("a == 1 && a == 2 && a == 3:", a == 1 && a == 2 && a == 3); // true
}

// ============================================================================
// CONCEPT 6: Engineering Rules & `Object.is()` Polyfill
// ============================================================================
// Rules for Production Code:
//   1. Always default to `===` and `!==`.
//   2. Use `x == null` / `x != null` ONLY if your team convention allows it for
//      checking both `null` and `undefined` (or write explicit `=== null || === undefined`).
//   3. Use `Object.is(a, b)` when `NaN` or `-0` distinction matters (e.g., React
//      state bailout checks use `Object.is`!).

console.log("\n=== CONCEPT 6: Object.is() Polyfill ===");
{
  function sameValue(x, y) {
    if (x === y) {
      // Distinguish +0 from -0: 1 / +0 is +Infinity, 1 / -0 is -Infinity
      return x !== 0 || 1 / x === 1 / y;
    }
    // Only NaN is not strictly equal to itself
    return x !== x && y !== y;
  }

  console.log("sameValue(NaN, NaN):", sameValue(NaN, NaN)); // true
  console.log("sameValue(+0, -0)  :", sameValue(+0, -0)); // false
  console.log("sameValue(-0, -0)  :", sameValue(-0, -0)); // true
  console.log('sameValue(5, "5")  :', sameValue(5, "5")); // false
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// A small state-change detector (modeled after React's `useState` bailout) that:
//   - Safely ignores `null`/`undefined` missing inputs using `== null`
//   - Uses `Object.is()` so setting `NaN` to `NaN` doesn't trigger pointless re-renders
//   - Uses `===` for strict role/permission checks
//
// Concept Map:
//   +---------------------------+--------------------------------------------+
//   | Piece of Code             | Equality Concept Applied                   |
//   +---------------------------+--------------------------------------------+
//   | `input == null`           | Intentional `null`/`undefined` check       |
//   | `Object.is(prev, next)`   | Same-Value check avoiding `NaN !== NaN`    |
//   | `role === "admin"`        | Strict check preventing coercion surprises |
//   +---------------------------+--------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function createStateStore(initialValue) {
    let state = initialValue;

    return {
      get: () => state,
      set(nextValue) {
        if (nextValue == null && state == null && nextValue !== state) {
          // Distinguishes null vs undefined intentionally
          state = nextValue;
          return { changed: true, state };
        }
        if (Object.is(state, nextValue)) {
          return { changed: false, state };
        }
        state = nextValue;
        return { changed: true, state };
      },
    };
  }

  const store = createStateStore(NaN);
  console.log("Set NaN again (Object.is skips):", store.set(NaN)); // changed: false
  console.log("Set 0                           :", store.set(0)); // changed: true
  console.log("Set -0 (+0 vs -0 detected)      :", store.set(-0)); // changed: true
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Type Coercion & ToPrimitive     (See 1.04-type-coercion-and-type-conversion.js)
//   2. Truthy and Falsy Values         (See 1.06-truthy-and-falsy-values.js)
//   3. null vs undefined               (See 1.07-null-vs-undefined.js)
//   4. Shallow vs Deep Equality        (See 1.03-data-types-primitive-vs-non-primitive.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Does `===` check value too, or only type?
//     -> It checks type FIRST; if types match, it checks value (with NaN false & +0/-0 true).
//
// Q2: What is the result of `null == 0` and `null == false`?
//     -> Both `false` (`null` only loosely equals `null` or `undefined`).
//
// Q3: What is the result of `[0] == false`?
//     -> `true`: `false -> 0`, `[0] -> "0" -> 0`, `0 == 0 -> true`.
//
// Q4: Why is `Object.is(+0, -0)` false while `+0 === -0` is true?
//     -> `Object.is` implements `SameValue`, which treats `+0` and `-0` as distinct.
//
// Q5: Can `a === 1 && a === 2` ever be true using `valueOf()`?
//     -> No! With `===`, `typeof a` is `"object"` and `typeof 1` is `"number"`, so
//        `===` returns `false` immediately without ever calling `valueOf()`!
//        (Unless `a` is a getter on `globalThis`, e.g. `Object.defineProperty(globalThis, 'a', ...)`.)

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q2 null == 0      :", null == 0);
  console.log("Q2 null == false  :", null == false);
  console.log("Q3 [0] == false   :", [0] == false);
  console.log("Q4 Object.is(+0,-0):", Object.is(+0, -0));

  const obj = { i: 1, valueOf() { return this.i++; } };
  console.log("Q5 obj === 1      :", obj === 1); // false, valueOf untouched!
  console.log("Q5 obj.i untouched:", obj.i); // 1
}
