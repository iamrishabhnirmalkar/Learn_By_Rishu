/**
 * ============================================================================
 * 1.29 Nullish Coalescing (`??`) — Complete Deep Explanation
 * ============================================================================
 *
 * Before ES2020, JavaScript developers used `a || b` for default values — which
 * silently broke whenever `0`, `""`, `false`, or `NaN` were legitimate values!
 * Nullish Coalescing (`??`) fixes that bug cleanly, with strict precedence and
 * short-circuit rules.
 *
 * We will break this topic into 6 core concepts:
 *   1. `??` vs `||` — Nullish (`null`/`undefined`) vs Falsy (All 8 Falsy Values)
 *   2. Short-Circuit Evaluation (Lazy Right-Hand Side)
 *   3. Operator Precedence & SyntaxError Mixing `??` Directly With `&&` / `||`
 *   4. Subtle Edge Cases (`NaN ?? x`, `-0 ?? x`, `"" ?? x`, `false ?? x`)
 *   5. Nullish Coalescing Assignment (`??=`) & Setter Short-Circuiting
 *   6. Choosing Between `??`, `||`, and Function Parameter Defaults (`=`)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.29-nullish-coalescing.js
 */

// ============================================================================
// CONCEPT 1: `??` vs `||` — Nullish vs Falsy
// ============================================================================
// What does "nullish" mean?
//   In JavaScript, ONLY TWO values are nullish: `null` and `undefined`.
//
// Comparison Table:
//   +------------+------------------+------------------+
//   | Left Input | `left || "def"`   | `left ?? "def"`  |
//   +------------+------------------+------------------+
//   | null       | "def"            | "def"            |
//   | undefined  | "def"            | "def"            |
//   | 0          | "def" (BUG!)     | 0                |
//   | -0         | "def" (BUG!)     | -0               |
//   | 0n         | "def" (BUG!)     | 0n               |
//   | ""         | "def" (BUG!)     | ""               |
//   | false      | "def" (BUG!)     | false            |
//   | NaN        | "def"            | NaN              |
//   +------------+------------------+------------------+
//
// Rule of Thumb:
//   Use `??` whenever `0`, `""`, or `false` is a **valid meaningful input**
//   (pagination page=0, port=0, retries=0, darkMode=false, empty filter="").

console.log("=== CONCEPT 1: `??` vs `||` Comparison ===");
{
  const retries = 0;
  const prefix = "";
  const isActive = false;

  console.log("retries (0)    -> ||:", retries || 3, "| ??:", retries ?? 3); // 3 | 0
  console.log("prefix ('')    -> ||:", JSON.stringify(prefix || "N/A"), "| ??:", JSON.stringify(prefix ?? "N/A")); // "N/A" | ""
  console.log("isActive(false)-> ||:", isActive || true, "| ??:", isActive ?? true); // true | false
}

// ============================================================================
// CONCEPT 2: Short-Circuit Evaluation
// ============================================================================
// Just like `||` and `&&`, `??` **short-circuits**:
//   - Evaluate the left operand.
//   - If it is NOT `null` and NOT `undefined`, return it IMMEDIATELY without
//     ever evaluating the right operand!
//   - Only if the left operand is `null` or `undefined` is the right operand
//     evaluated and returned.
//
// This makes `cachedValue ?? computeExpensiveDefault()` completely free when
// `cachedValue` is already present!

console.log("\n=== CONCEPT 2: Short-Circuiting ===");
{
  function expensiveFallback() {
    console.log("  -> expensiveFallback() RAN!");
    return "computed-default";
  }

  const cached = 0; // Not nullish!
  console.log("With cached=0:", cached ?? expensiveFallback()); // Fallback does NOT run

  const missing = undefined;
  console.log("With missing :", missing ?? expensiveFallback()); // Fallback runs
}

// ============================================================================
// CONCEPT 3: Precedence & Why Mixing `??` With `&&`/`||` Throws `SyntaxError`
// ============================================================================
// For safety against developer confusion, ECMAScript **explicitly forbids**
// chaining `??` directly with `&&` or `||` without grouping parentheses:
//
//   `a || b ?? c`   -->  SyntaxError!
//   `a && b ?? c`   -->  SyntaxError!
//   `a ?? b || c`   -->  SyntaxError!
//
// Why did TC39 add this rule?
//   Because programmers disagreed on whether `a || b ?? c` meant `(a || b) ?? c`
//   or `a || (b ?? c)`. Requiring explicit parentheses forces clear intent!
//
// Note: `??` has LOWER precedence than `?.`, `+`, `===`, etc., so:
//   `user?.age ?? 18` and `a + b ?? 0` parse fine without extra parens!

console.log("\n=== CONCEPT 3: Precedence & Explicit Grouping Rule ===");
{
  const flag = false;

  // Explicit parentheses make intent crystal clear (and yield different results!):
  console.log("(false ?? 'A') || 'B':", (flag ?? "A") || "B"); // "B"
  console.log("false ?? ('A' || 'B'):", flag ?? ("A" || "B")); // false

  try {
    new Function("return null || 'a' ?? 'b'");
  } catch (err) {
    console.log("Ungrouped mix throws:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 4: Subtle Edge Cases (`NaN ?? x`, Chained `??`, Function Returns)
// ============================================================================
//   1. `NaN ?? "fallback"` -> evaluates to `NaN`!
//      Why? `NaN` is falsy, yet it is NOT `null` or `undefined`!
//      (If `Number("abc")` yields `NaN`, `??` will NOT replace `NaN` with a default!)
//   2. Chaining multiple `??` IS valid:
//      `primary ?? secondary ?? fallback` returns the first non-nullish value!
//   3. `void 0 ?? "x"` -> `"x"` (`void 0` evaluates to `undefined`).

console.log("\n=== CONCEPT 4: `NaN` Edge Case & Chained `??` ===");
{
  const parsed = Number("not-a-number"); // NaN
  console.log("NaN || 'fallback':", parsed || "fallback"); // "fallback"
  console.log("NaN ?? 'fallback':", parsed ?? "fallback"); // NaN!

  const envPort = undefined;
  const cfgPort = null;
  const defaultPort = 3000;
  console.log("Chained ??:", envPort ?? cfgPort ?? defaultPort); // 3000
}

// ============================================================================
// CONCEPT 5: Nullish Coalescing Assignment (`??=`)
// ============================================================================
// Introduced in ES2021, `x ??= y` is a **logical assignment operator**.
//
// Subtle Internal Difference (Critical Interview Question!):
//   `obj.prop = obj.prop ?? y`   vs   `obj.prop ??= y`
//
//   - `obj.prop = obj.prop ?? y` ALWAYS performs a property write (`=`),
//     triggering any **setter** on `obj.prop` even when `obj.prop` is already set!
//   - `obj.prop ??= y` **short-circuits the assignment itself**! It is equivalent
//     to: `obj.prop ?? (obj.prop = y)`. If `obj.prop` is not nullish, NO write
//     and NO setter invocation happen at all!

console.log("\n=== CONCEPT 5: Nullish Coalescing Assignment (`??=`) ===");
{
  const options = { timeout: 0, retries: undefined };
  options.timeout ??= 3000; // Stays 0 (not nullish)
  options.retries ??= 3; // Becomes 3
  options.baseUrl ??= "https://api.example.com"; // Added as new property
  console.log("options after ??=:", options);

  // Demonstrating setter short-circuiting:
  let setterCalls = 0;
  const config = {
    _mode: "production",
    get mode() {
      return this._mode;
    },
    set mode(val) {
      setterCalls += 1;
      this._mode = val;
    },
  };

  config.mode ??= "dev"; // `_mode` is already "production", so setter NEVER runs!
  console.log("Setter calls after `config.mode ??= 'dev'`:", setterCalls); // 0
}

// ============================================================================
// CONCEPT 6: `??` vs `||` vs Function Parameter Defaults (`=`)
// ============================================================================
// Know which tool triggers on which values:
//
//   +-------------------------------+---------------------------------------+
//   | Mechanism                     | Triggers Fallback When Value Is...    |
//   +-------------------------------+---------------------------------------+
//   | Parameter default `fn(x = 5)` | `undefined` ONLY (`null` stays `null`)|
//   | Destructuring `{ x = 5 }`     | `undefined` ONLY (`null` stays `null`)|
//   | Nullish coalescing `x ?? 5`   | `null` OR `undefined`                 |
//   | Logical OR `x || 5`           | ANY of the 8 falsy values             |
//   +-------------------------------+---------------------------------------+
//
// That's why `options.retries ?? 3` is often safer than `{ retries = 3 }` when
// reading JSON APIs that explicitly return `{ "retries": null }`!

console.log("\n=== CONCEPT 6: Parameter Default vs `??` on `null` ===");
{
  function withParamDefault(limit = 10) {
    return limit;
  }
  function withNullish(limit) {
    return limit ?? 10;
  }

  console.log("Param default with null:", withParamDefault(null)); // null!
  console.log("Nullish ??    with null:", withNullish(null)); // 10
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's write a `normalizeServerConfig(raw)` helper using `?.`, `??`, and `??=`
// so `port: 0`, `debug: false`, and `prefix: ""` are respected while `null` and
// `undefined` gracefully fall back to defaults.
//
// Concept Summary Table:
//   +---------------------+----------------------------------------------+
//   | Operator / Rule     | Behavior                                     |
//   +---------------------+----------------------------------------------+
//   | `a ?? b`            | Returns `b` iff `a` is `null` or `undefined` |
//   | Short-circuit       | Skips evaluating `b` when `a` is non-nullish |
//   | `(a \|\| b) ?? c`   | Parens required when mixing with `&&`/`||`   |
//   | `a ??= b`           | Assigns `b` only if `a` is nullish           |
//   +---------------------+----------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function normalizeServerConfig(raw = {}) {
    const normalized = {
      host: raw?.host ?? "127.0.0.1",
      port: raw?.port ?? 8080,
      debug: raw?.debug ?? false,
      prefix: raw?.prefix ?? "/api",
      retries: raw?.retries ?? 3,
    };

    // Apply conditional fallback via `??=`
    normalized.logLevel ??= normalized.debug ? "verbose" : "warn";
    return normalized;
  }

  const incomingJson = {
    host: null, // Should fall back to "127.0.0.1"
    port: 0, // Valid ephemeral port -> MUST stay 0!
    debug: false, // Valid boolean -> MUST stay false!
    prefix: "", // Valid empty prefix -> MUST stay ""!
    retries: undefined, // Should fall back to 3
  };

  console.log("Normalized config:", normalizeServerConfig(incomingJson));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Optional Chaining (?.)        -> See 1.28-optional-chaining.js
//   2. Short-Circuit Evaluation      -> See 1.30-short-circuit-evaluation.js
//   3. Truthy and Falsy Values       -> See 1.06-truthy-and-falsy-values.js
//   4. null vs undefined             -> See 1.07-null-vs-undefined.js
//   5. Destructuring                 -> See 1.27-destructuring.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What do `0 || 100` and `0 ?? 100` return?
//     -> `100` and `0`.
//
// Q2: What does `NaN ?? 42` return?
//     -> `NaN` (because `NaN` is neither `null` nor `undefined`).
//
// Q3: Why does `null || "a" ?? "b"` throw a SyntaxError?
//     -> JS forbids mixing `??` directly with `&&` or `||` without parentheses.
//
// Q4: What does `let a = false; a ??= true; console.log(a);` print?
//     -> `false` (`false` is not nullish, so `??=` leaves `a` unchanged).
//
// Q5: If an API sends `{ count: null }`, what does `const { count = 5 } = data;`
//     set `count` to vs `const count = data.count ?? 5;`?
//     -> Destructuring sets `count = null`; `??` sets `count = 5`.
//
// Q6 (Coding): Write `firstDefined(...values)` using `??` / nullish checks that
//     returns the first non-nullish value (preserving `0`, `false`, `""`), or
//     `undefined` if all are nullish.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1 0 || 100 vs 0 ?? 100:", 0 || 100, "|", 0 ?? 100);
  console.log("Q2 NaN ?? 42           :", NaN ?? 42);

  let a = false;
  a ??= true;
  console.log("Q4 false ??= true      :", a); // false

  function firstDefined(...values) {
    for (const val of values) {
      if (val !== null && val !== undefined) return val;
    }
    return undefined;
  }

  console.log("Q6 firstDefined(null, undefined, 0, 5):", firstDefined(null, undefined, 0, 5)); // 0
  console.log("Q6 firstDefined(null, '', 'hi')       :", JSON.stringify(firstDefined(null, "", "hi"))); // ""
}
