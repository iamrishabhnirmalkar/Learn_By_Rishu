/**
 * ============================================================================
 * 1.6 Truthy and Falsy Values — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand boolean coercion (`ToBoolean`) in JavaScript — why `if (...)`
 * accepts any value, which exact values are falsy, which truthy values surprise
 * experienced developers, and what logical operators (`&&`, `||`, `??`)
 * actually return.
 *
 * We will break this topic into 6 core concepts:
 *   1. How `ToBoolean` Works in Conditionals & Loops
 *   2. The Exact 8 Falsy Values (Complete Exhaustive List)
 *   3. Surprising Truthy Traps (`"0"`, `"false"`, `[]`, `{}`, `new Boolean(false)`)
 *   4. Critical Distinction: Truthy (`Boolean(v)`) vs Loose Equal (`v == true`)
 *   5. What `&&`, `||`, `!!`, and `??` Actually Return (Value Selection!)
 *   6. Real-World Pitfalls: Protecting `0`, `""`, and `false` in Validation
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.06-truthy-and-falsy-values.js
 */

// ============================================================================
// CONCEPT 1: How `ToBoolean` Works
// ============================================================================
// Unlike strictly typed languages where `if (count)` fails unless `count` is a
// `boolean`, JavaScript allows ANY value in a boolean context (`if`, `while`,
// `for`, ternary `? :`, `!`, `&&`, `||`).
//
// Behind the scenes, the engine invokes the internal spec operation
// `ToBoolean(value)`.
// Important: `ToBoolean` is a direct table lookup — it NEVER calls `valueOf()`
// or `toString()` on objects! ALL objects are unconditionally truthy.

console.log("=== CONCEPT 1: Conditional Coercion via ToBoolean ===");
{
  const username = "Rishu";
  if (username) {
    console.log(`Welcome, ${username}! (non-empty string coerced to true)`);
  }
}

// ============================================================================
// CONCEPT 2: The Exact 8 Falsy Values
// ============================================================================
// There are ONLY 8 falsy values in ECMAScript — memorize every single one,
// because EVERY other value in JavaScript is truthy!
//
//   +----+--------------+----------------------------------------------------+
//   | #  | Value        | Description                                        |
//   +----+--------------+----------------------------------------------------+
//   | 1  | false        | The boolean literal false                          |
//   | 2  | 0            | Positive zero (and `0.0`)                          |
//   | 3  | -0           | Negative zero                                      |
//   | 4  | 0n           | BigInt zero (`BigInt(0)`)                          |
//   | 5  | ""           | Empty string (`''`, `""`, ``)                      |
//   | 6  | null         | Intentional absence of value                       |
//   | 7  | undefined    | Unassigned / missing value                         |
//   | 8  | NaN          | Not-a-Number                                       |
//   +----+--------------+----------------------------------------------------+
//   (Browser legacy footnote: `document.all` is a special host object that
//    behaves as falsy in browsers for ancient IE compatibility; not in Node.)

console.log("\n=== CONCEPT 2: Verifying All 8 Falsy Values ===");
{
  const falsyValues = [false, 0, -0, 0n, "", null, undefined, NaN];
  const table = falsyValues.map((v) => ({
    repr: typeof v === "bigint" ? "0n" : String(v),
    type: typeof v,
    booleanResult: Boolean(v),
  }));
  console.log(table);
}

// ============================================================================
// CONCEPT 3: Surprising Truthy Values (Classic Traps)
// ============================================================================
// Because ONLY those 8 values are falsy, all of these are TRUTHY:
//   - `"0"`                -> non-empty string!
//   - `"false"`            -> non-empty string!
//   - `" "` (whitespace)   -> non-empty string (length 1)!
//   - `[]` (empty array)   -> object!
//   - `{}` (empty object)  -> object!
//   - `function() {}`      -> object!
//   - `-1`, `Infinity`     -> non-zero numbers!
//   - `new Boolean(false)` -> wrapper OBJECT, NOT primitive `false`!
//
// Common Bug:
//   `if (errors)` where `errors = []` is ALWAYS true! Check `errors.length > 0`.

console.log("\n=== CONCEPT 3: Surprising Truthy Values ===");
{
  const tricky = ["0", "false", " ", [], {}, () => {}, new Boolean(false), -1, Infinity];
  for (const item of tricky) {
    const label =
      typeof item === "object" && item !== null
        ? item.constructor.name
        : typeof item === "function"
        ? "function"
        : typeof item === "string"
        ? JSON.stringify(item)
        : String(item);
    console.log(label.padEnd(12), "-> Boolean():", Boolean(item));
  }
}

// ============================================================================
// CONCEPT 4: Truthy (`Boolean(val)`) vs Loose Equal (`val == true`)
// ============================================================================
// HUGE Misconception:
//   "If `if (x)` passes, then `x == true` must also be true!"
//   WRONG! Look at the two completely different algorithms:
//     - `if (x)` runs `ToBoolean(x)` -> checks if `x` is NOT in the 8 falsy values.
//     - `x == true` runs `IsLooselyEqual`: converts `true` to Number `1`, then
//       compares `ToNumber(x) == 1`!
//
// Trace `[]`:
//   - `Boolean([])` -> `true` (every object is truthy)
//   - `[] == true`  -> `[] == 1` -> `"" == 1` -> `0 == 1` -> `false`!
// Trace `"hello"`:
//   - `Boolean("hello")` -> `true`
//   - `"hello" == true`  -> `"hello" == 1` -> `NaN == 1` -> `false`!

console.log("\n=== CONCEPT 4: Boolean(val) vs val == true ===");
{
  for (const val of ["hello", "0", "1", 2, [], [1]]) {
    console.log(
      `${JSON.stringify(val).padEnd(8)} | Boolean: ${String(Boolean(val)).padEnd(5)} | == true: ${
        val == true
      }`
    );
  }
}

// ============================================================================
// CONCEPT 5: What `&&`, `||`, `!!`, and `??` Actually Return
// ============================================================================
// In JavaScript, logical operators `&&` and `||` are VALUE-SELECTION operators
// (with short-circuiting), NOT strictly boolean-returning operators!
//
//   - `a || b`: Evaluates `a`. If `a` is TRUTHY, returns `a` immediately; else `b`.
//   - `a && b`: Evaluates `a`. If `a` is FALSY, returns `a` immediately; else `b`.
//   - `a ?? b` (Nullish Coalescing, ES2020): Returns `a` unless `a` is `null`
//              or `undefined`; otherwise returns `b`.
//   - `!!x`: Double logical NOT forces `ToBoolean(x)` -> `true` or `false`
//            (identical to `Boolean(x)`).

console.log("\n=== CONCEPT 5: Return Values of &&, ||, ??, !! ===");
{
  console.log('"" || "default"   :', "" || "default"); // "default"
  console.log('"ok" && 42         :', "ok" && 42); // 42
  console.log("0 && 42           :", 0 && 42); // 0
  console.log("0 || 100          :", 0 || 100); // 100 (danger if 0 is valid!)
  console.log("0 ?? 100          :", 0 ?? 100); // 0 (preserves 0!)
  console.log('!!"non-empty"     :', !!"non-empty"); // true
}

// ============================================================================
// CONCEPT 6: Real-World Validation Pitfalls (`0`, `""`, `false`)
// ============================================================================
// Classic Production Bug:
//   `const discount = input.discount || 10;` -> A 0% discount silently becomes 10%!
//   `if (!req.body.age)` -> Rejects age `0` (newborn)!
//   `arr.filter(Boolean)` -> Great for dropping null/undefined/"" when `0` and
//   `false` are NOT valid items, but dangerous if `0` or `false` ARE valid!

console.log("\n=== CONCEPT 6: Safe Falsy-Preserving Checks ===");
{
  function formatDiscount(discount) {
    // Use `??` instead of `||` so 0 is respected!
    const safe = discount ?? 10;
    return `${safe}% off`;
  }

  console.log("discount=0         :", formatDiscount(0)); // "0% off"
  console.log("discount=undefined :", formatDiscount(undefined)); // "10% off"

  const mixed = [0, 1, "", "JS", null, undefined, false, NaN, true];
  console.log("filter(Boolean)    :", mixed.filter(Boolean)); // drops 0 and false!
  console.log(
    "keepDefinedNonEmpty:",
    mixed.filter((v) => v !== null && v !== undefined && v !== "" && !Number.isNaN(v))
  ); // preserves 0 and false!
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a resilient form/settings normalizer that distinguishes:
//   - Missing (`null`/`undefined`) -> uses fallback via `??`
//   - Meaningful falsy (`0`, `false`) -> preserved intentionally
//   - Empty strings/arrays -> explicitly checked with `.trim().length` / `.length`
//
// Concept Map:
//   +------------------------------+------------------------------------------+
//   | Part of Helper               | Concept Applied                          |
//   +------------------------------+------------------------------------------+
//   | `retries ?? 3`               | Nullish coalescing preserves `0` retries |
//   | `Boolean(debug)`             | Explicit boolean coercion                |
//   | `items.length > 0`           | Avoids truthy `[]` pitfall               |
//   +------------------------------+------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function normalizeConfig(raw = {}) {
    const retries = raw.retries ?? 3;
    const timeoutMs = raw.timeoutMs ?? 5000;
    const debug = raw.debug ?? false;
    const tags = Array.isArray(raw.tags) && raw.tags.length > 0 ? raw.tags : ["default"];
    const label = typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : "Untitled";

    return { retries, timeoutMs, debug: Boolean(debug), tags, label };
  }

  console.log("Zero retries & empty label:", normalizeConfig({ retries: 0, label: "   ", tags: [] }));
  console.log("Custom settings           :", normalizeConfig({ retries: 2, debug: "yes", tags: ["api"] }));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Type Coercion (`ToBoolean`)     (See 1.04-type-coercion-and-type-conversion.js)
//   2. == vs ===                       (See 1.05-double-equals-vs-triple-equals.js)
//   3. null vs undefined               (See 1.07-null-vs-undefined.js)
//   4. Nullish Coalescing (`??`)       (See 1.29-nullish-coalescing.js)
//   5. Short-Circuit Evaluation        (See 1.30-short-circuit-evaluation.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: List all 8 falsy values in JavaScript.
//     -> `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`.
//
// Q2: What is the output of `Boolean("0")` and `Boolean([])`?
//     -> Both `true`! Non-empty strings and all objects are truthy.
//
// Q3: What does `"hello" == true` evaluate to, and why?
//     -> `false`! `true` converts to `1`, `"hello"` converts to `NaN`, `NaN == 1` is `false`.
//
// Q4: What does `console.log(0 || "hi" && "bye")` output?
//     -> `"bye"` (`&&` has higher precedence than `||`: `0 || ("hi" && "bye")` -> `0 || "bye"` -> `"bye"`).
//
// Q5: Write a clean predicate `isBlank(val)` that returns `true` for `null`,
//     `undefined`, or whitespace-only strings, while returning `false` for `0` and `false`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log('Q2 Boolean("0"), Boolean([]):', Boolean("0"), Boolean([]));
  console.log('Q3 "hello" == true          :', "hello" == true);
  console.log('Q4 0 || "hi" && "bye"       :', 0 || ("hi" && "bye"));

  function isBlank(val) {
    if (val === null || val === undefined) return true;
    if (typeof val === "string") return val.trim().length === 0;
    return false;
  }

  console.log("Q5 isBlank(0)     :", isBlank(0)); // false
  console.log("Q5 isBlank(false) :", isBlank(false)); // false
  console.log('Q5 isBlank("   ") :', isBlank("   ")); // true
  console.log("Q5 isBlank(null)  :", isBlank(null)); // true
}
