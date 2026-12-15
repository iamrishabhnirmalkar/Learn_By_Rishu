/**
 * @Topic 1.6 Truthy and Falsy Values
 * @Summary Complete list of falsy values, surprising truthy values, boolean coercion,
 *          logical operators returning operands, and safe conditional checks.
 */

// ============================================================================
// Q1 (Conceptual): What are ALL the falsy values in JavaScript?
// ============================================================================
// Explanation:
// There are exact 8 falsy values in JavaScript (everything else is truthy):
// 1. `false`
// 2. `0` (and `-0`)
// 3. `0n` (BigInt zero)
// 4. `""` (empty string; also `''` and ``)
// 5. `null`
// 6. `undefined`
// 7. `NaN`
// (Plus `document.all` in browsers for legacy compatibility — not in Node.)
console.log("--- Q1: All Falsy Values ---");
{
  const falsyValues = [false, 0, -0, 0n, "", null, undefined, NaN];
  const results = falsyValues.map((v) => ({ value: String(v), bool: Boolean(v) }));
  console.log("All falsy checks:", results);
}

// ============================================================================
// Q2 (Tricky Output): Surprising Truthy Values
// ============================================================================
// Explanation:
// Common traps in interviews:
// - `"0"`, `"false"`, `" "` (space string) are non-empty strings -> TRUTHY!
// - `[]` and `{}` are objects -> ALWAYS TRUTHY (even if empty!).
// - `new Boolean(false)` and `new Number(0)` are wrapper OBJECTS -> TRUTHY!
console.log("--- Q2: Surprising Truthy Values ---");
{
  const tricky = ["0", "false", " ", [], {}, () => {}, new Boolean(false), Infinity, -1];
  tricky.forEach((item) => {
    console.log(
      typeof item === "object" && item !== null ? item.constructor.name : String(item),
      "=> Boolean:",
      Boolean(item)
    );
  });
}

// ============================================================================
// Q3 (Tricky Output): `Boolean(val)` vs `val == true`
// ============================================================================
// Explanation:
// Just because a value is *truthy* (`Boolean(val) === true`) does NOT mean
// `val == true`!
// Why? `==` converts `true` to Number `1`, then compares numerically:
// - `Boolean("hello")` is `true`, but `"hello" == true` -> `NaN == 1` -> `false`!
// - `Boolean(2)` is `true`, but `2 == true` -> `2 == 1` -> `false`!
console.log("--- Q3: Truthy Does Not Mean `== true` ---");
{
  for (const val of ["hello", 2, [], [1], "1"]) {
    console.log(
      `val=${JSON.stringify(val)} | Boolean(val)=${Boolean(val)} | val == true => ${val == true}`
    );
  }
}

// ============================================================================
// Q4 (Conceptual + Output): What do `&&`, `||`, and `??` actually return?
// ============================================================================
// Explanation:
// In JS, `&&` and `||` do NOT always return booleans! They return the actual
// operand that determined the result:
// - `a || b`: returns `a` if `a` is truthy, else `b`.
// - `a && b`: returns `a` if `a` is falsy, else `b`.
// - `a ?? b`: returns `a` unless `a` is `null` or `undefined` (safer for `0` / `""`).
console.log("--- Q4: Return Values of &&, ||, and ?? ---");
{
  console.log('"" || "fallback":', "" || "fallback"); // "fallback"
  console.log('"first" && "second":', "first" && "second"); // "second"
  console.log("0 || 100:", 0 || 100); // 100 (bug if 0 is valid!)
  console.log("0 ?? 100:", 0 ?? 100); // 0 (correct!)
  console.log("!!'hello':", !!"hello"); // true (double NOT idiom for boolean cast)
}

// ============================================================================
// Q5 (Practical Coding): Pitfall of `if (count)` when `0` is a valid input
// ============================================================================
// Explanation:
// Checking `if (!value)` treats `0`, `""`, and `false` the same as `undefined`.
// Demonstrate safe defaults and array filtering with `Boolean`.
console.log("--- Q5: Safe Validation vs Falsy Traps ---");
{
  function formatDiscount(discount) {
    // Buggy: `const d = discount || 10;` would turn 0% discount into 10%!
    const safeDiscount = discount ?? 10;
    return `${safeDiscount}% off`;
  }

  console.log("discount = 0 ->", formatDiscount(0)); // "0% off"
  console.log("discount = undefined ->", formatDiscount(undefined)); // "10% off"

  // Cleaning an array of falsy values using `Boolean` as predicate
  const messy = [0, 1, "", "JS", null, undefined, false, NaN, true];
  console.log("Filtered truthy:", messy.filter(Boolean)); // [1, "JS", true]
}

// ============================================================================
// Q6 (Practical Coding): Implementing `compact` vs preserving `0` and `false`
// ============================================================================
// Explanation:
// A practical utility separating "missing/empty" (`null`, `undefined`, `""`)
// from meaningful falsy values like `0` and `false`.
console.log("--- Q6: Practical Meaningful-Value Filter ---");
{
  function keepDefinedAndNonEmpty(arr) {
    return arr.filter((v) => v !== null && v !== undefined && v !== "" && !Number.isNaN(v));
  }

  const payload = [0, false, "", null, undefined, NaN, "ok", 42];
  console.log("Cleaned preserving 0 & false:", keepDefinedAndNonEmpty(payload));
  // [0, false, "ok", 42]
}
