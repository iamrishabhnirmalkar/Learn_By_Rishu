/**
 * @Topic 1.5 == vs ===
 * @Summary Abstract Equality (==) vs Strict Equality (===) vs Object.is(),
 *          spec conversion rules, and classic interview comparison puzzles.
 */

// ============================================================================
// Q1 (Conceptual): How do `==`, `===`, and `Object.is()` actually differ?
// ============================================================================
// Explanation:
// - `===` (Strict Equality): Checks type first. If types differ, returns `false`.
//   No coercion. Exceptions: `NaN === NaN` is `false`, `+0 === -0` is `true`.
// - `==` (Abstract/Loose Equality): If types match, behaves like `===`. If types
//   differ, applies spec coercion rules (prefers converting to Number!).
// - `Object.is(a, b)`: Same-value equality. Like `===`, except `Object.is(NaN, NaN)`
//   is `true` and `Object.is(+0, -0)` is `false`.
console.log("--- Q1: == vs === vs Object.is() ---");
{
  console.log('5 == "5":', 5 == "5"); // true (string -> number)
  console.log('5 === "5":', 5 === "5"); // false (different types)
  console.log("Object.is(5, '5'):", Object.is(5, "5")); // false
  console.log("Object.is(NaN, NaN):", Object.is(NaN, NaN)); // true
}

// ============================================================================
// Q2 (Conceptual + Output): What are the exact spec rules for `null == undefined`?
// ============================================================================
// Explanation:
// In the ECMAScript IsLooselyEqual specification:
// - `null == undefined` is `true` (and `undefined == null` is `true`).
// - `null` and `undefined` are NEVER loosely equal to anything else (`0`, `""`, `false`)!
// This is the ONE case where `==` is commonly used intentionally (`val == null`).
console.log("--- Q2: null & undefined Loose Equality Rules ---");
{
  console.log("null == undefined:", null == undefined); // true
  console.log("null === undefined:", null === undefined); // false
  console.log("null == 0:", null == 0); // false
  console.log("null == false:", null == false); // false
  console.log('undefined == "":', undefined == ""); // false
}

// ============================================================================
// Q3 (Tricky Output): Why is `[] == ![]` true?!
// ============================================================================
// Explanation:
// Step-by-step evaluation of `[] == ![]`:
// 1. `![]` is evaluated first (unary `!` has higher precedence). `[]` is truthy,
//    so `![]` becomes `false`. Expression is now: `[] == false`.
// 2. Boolean `false` is converted to Number: `[] == 0`.
// 3. Object `[]` is converted via ToPrimitive (`[].toString()`): `"" == 0`.
// 4. String `""` is converted to Number `0`: `0 == 0` -> `true`!
console.log("--- Q3: Classic [] == ![] Puzzle ---");
{
  console.log("[] == ![]:", [] == ![]); // true
  console.log("[] == false:", [] == false); // true
  console.log('"" == false:', "" == false); // true
  console.log('"0" == false:', "0" == false); // true
  console.log('"true" == true:', "true" == true); // false! (NaN == 1)
}

// ============================================================================
// Q4 (Tricky Output): Transitivity failure of `==`
// ============================================================================
// Explanation:
// Loose equality `==` is NOT transitive!
// `"" == 0` is true, `0 == "0"` is true, yet `"" == "0"` is false (both strings!).
console.log("--- Q4: Non-Transitivity of == ---");
{
  console.log('"" == 0:', "" == 0); // true
  console.log('0 == "0":', 0 == "0"); // true
  console.log('"" == "0":', "" == "0"); // false!
  console.log("[0] == 0:", [0] == 0); // true ([0].toString() -> "0" -> 0)
  console.log("[1, 2] == '1,2':", [1, 2] == "1,2"); // true
}

// ============================================================================
// Q5 (Tricky Output): Can `(a == 1 && a == 2 && a == 3)` ever be true?
// ============================================================================
// Explanation:
// Yes! Because `==` invokes `ToPrimitive` (`valueOf` / `Symbol.toPrimitive`)
// every time an object is compared against a primitive number.
console.log("--- Q5: Making (a == 1 && a == 2 && a == 3) True ---");
{
  const a = {
    current: 1,
    valueOf() {
      return this.current++;
    },
  };

  console.log("a == 1 && a == 2 && a == 3:", a == 1 && a == 2 && a == 3); // true
}

// ============================================================================
// Q6 (Practical Coding): Implementing a Polyfill for `Object.is()`
// ============================================================================
// Explanation:
// A favorite interview coding prompt: implement `strictIs(x, y)` behaving like
// `Object.is(x, y)` using only `===` and basic arithmetic.
console.log("--- Q6: Practical Object.is() Polyfill ---");
{
  function myObjectIs(x, y) {
    if (x === y) {
      // Distinguish +0 from -0: 1 / +0 === +Infinity, 1 / -0 === -Infinity
      return x !== 0 || 1 / x === 1 / y;
    }
    // Only NaN !== NaN is true when x !== y
    return x !== x && y !== y;
  }

  console.log("myObjectIs(NaN, NaN):", myObjectIs(NaN, NaN)); // true
  console.log("myObjectIs(+0, -0):", myObjectIs(+0, -0)); // false
  console.log("myObjectIs(-0, -0):", myObjectIs(-0, -0)); // true
  console.log('myObjectIs(5, "5"):', myObjectIs(5, "5")); // false
}
