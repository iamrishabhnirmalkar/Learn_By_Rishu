/**
 * ============================================================================
 * 1.30 Short-Circuit Evaluation — Complete Deep Explanation
 * ============================================================================
 *
 * Short-circuit evaluation is one of the most misunderstood features in
 * JavaScript. Developers often assume `&&` and `||` return booleans, or mix up
 * `||` with `??` (nullish coalescing), causing subtle bugs with `0`, `""`, and
 * `false` — especially in React/JSX conditional rendering and config defaults.
 *
 * We will break this topic into 6 core concepts:
 *   1. What is Short-Circuit Evaluation & Value-Returning Semantics
 *   2. Internal Evaluation Rules: `&&` vs `||` vs `??` Decision Flow
 *   3. Operator Precedence & Grouping Traps (`!`, `&&`, `||`, `??`)
 *   4. Real-World Patterns & Common JSX / Guard Bugs (`0` Trap)
 *   5. Logical Assignment Operators (`&&=`, `||=`, `??=`) & Setter Skipping
 *   6. Short-Circuiting vs Eager Function Arguments & `?.`
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.30-short-circuit-evaluation.js
 */

// ============================================================================
// CONCEPT 1: What is Short-Circuit Evaluation & Value-Returning Semantics
// ============================================================================
// In JavaScript, logical operators (`&&`, `||`, `??`) evaluate operands from
// LEFT to RIGHT and stop ("short-circuit") the instant the final outcome is
// guaranteed. The right-hand operand is NEVER evaluated if unnecessary.
//
// Critical JavaScript Rule (vs languages like C/Java):
//   `&&` and `||` do NOT return `true` or `false` automatically!
//   They return the ACTUAL VALUE of the operand that decided the expression.
//
// Why?
//   Because JavaScript evaluates operands for truthiness/nullishness only to
//   decide *which* operand to return:
//     - `"hello" && 42`  -> `"hello"` is truthy, so `42` decides -> returns `42`
//     - `0 && "world"`   -> `0` is falsy, so `0` decides        -> returns `0`
//     - `"" || "guest"`  -> `""` is falsy, so `"guest"` decides -> returns `"guest"`
//     - `"Ada" || "guest"` -> `"Ada"` is truthy, so `"Ada"` decides -> returns `"Ada"`

console.log("=== CONCEPT 1: Value-Returning Semantics ===");
{
  console.log("'hello' && 42   ->", "hello" && 42); // 42
  console.log("0 && 'world'    ->", 0 && "world"); // 0
  console.log("'' || 'default' ->", "" || "default"); // "default"
  console.log("'first' || 'second' ->", "first" || "second"); // "first"
}

// ============================================================================
// CONCEPT 2: Internal Evaluation Rules (`&&` vs `||` vs `??`)
// ============================================================================
// How the ECMAScript engine evaluates `A <op> B`:
//
//   Operator   Evaluates A for...      Short-circuits when A is...   Otherwise returns
//   --------   ----------------------  ---------------------------   -----------------
//   A && B     Truthiness (ToBoolean)  Falsy  -> returns A           Evaluates & returns B
//   A || B     Truthiness (ToBoolean)  Truthy -> returns A           Evaluates & returns B
//   A ?? B     Nullishness             NOT null/undefined -> returns A  Evaluates & returns B
//
// Decision Flow Diagram:
//
//   [Evaluate A]
//        |
//        +--- (&&): Is ToBoolean(A) === false? --YES--> return A (SKIP B)
//        |                                       --NO---> evaluate & return B
//        |
//        +--- (||): Is ToBoolean(A) === true?  --YES--> return A (SKIP B)
//        |                                       --NO---> evaluate & return B
//        |
//        +--- (??): Is A !== null && A !== undefined? --YES--> return A (SKIP B)
//                                                     --NO---> evaluate & return B
//
// Reminder — The 8 Falsy Values in JavaScript:
//   `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`
//   (Plus `document.all` in browsers for legacy compatibility.)
//   Everything else (including `[]`, `{}`, `"0"`, `"false"`, `-1`) is TRUTHY!

console.log("\n=== CONCEPT 2: Short-Circuit Proof & Falsy vs Nullish ===");
{
  function trace(label, value) {
    console.log(`  [evaluated] ${label}`);
    return value;
  }

  console.log("1) true || trace(...):");
  const r1 = true || trace("OR right side", 123); // skipped!

  console.log("2) false && trace(...):");
  const r2 = false && trace("AND right side", 456); // skipped!

  console.log("3) 0 ?? trace(...):");
  const r3 = 0 ?? trace("Nullish right side", 789); // skipped! 0 is not null/undefined

  console.log("Results:", { r1, r2, r3 });
  console.log("0 || 10 ->", 0 || 10, "| 0 ?? 10 ->", 0 ?? 10);
  console.log("'' || 'fallback' ->", "" || "fallback", "| '' ?? 'fallback' ->", "" ?? "fallback");
}

// ============================================================================
// CONCEPT 3: Operator Precedence & Grouping Traps
// ============================================================================
// Precedence from HIGHEST to LOWEST:
//   1. `!`  (Logical NOT)          — binds tightest
//   2. `&&` (Logical AND)          — binds tighter than `||`
//   3. `||` (Logical OR)
//   4. `??` (Nullish Coalescing)   — lowest, AND cannot mix directly with `&&`/`||`
//
// Classic Interview Puzzle:
//   `true || false && false`
//   Because `&&` has HIGHER precedence than `||`, JS parses it as:
//     `true || (false && false)`  ->  `true`!
//   NOT `(true || false) && false` (which would be `false`).
//   In fact, `true` short-circuits the `||`, so `(false && false)` doesn't even run!
//
// SyntaxError Rule for `??`:
//   Mixing `??` directly with `&&` or `||` without parentheses (e.g. `a || b ?? c`)
//   throws a `SyntaxError` intentionally by the spec to prevent precedence ambiguity.
//   Always parenthesize: `(a || b) ?? c`.

console.log("\n=== CONCEPT 3: Precedence & Grouping ===");
{
  console.log("true || false && false   ->", true || (false && false)); // true
  console.log("(true || false) && false ->", (true || false) && false); // false
  console.log("!'' && 'ok' || 'no'      ->", (!"" && "ok") || "no"); // "ok"

  const a = false;
  const b = undefined;
  // `(false || undefined)` -> `undefined` -> `undefined ?? "default"` -> `"default"`
  console.log("(a || b) ?? 'default'    ->", JSON.stringify((a || b) ?? "default")); // "default"
  // `(undefined ?? "default")` -> `"default"` -> `false || "default"` -> `"default"`
  // Compare when b = "": `(false || "") ?? "default"` -> `""`, while `(null || "") || "default"` -> `"default"`
  console.log("(false || '') ?? 'def'  ->", JSON.stringify((false || "") ?? "def")); // ""
  console.log("(false || '') || 'def'  ->", JSON.stringify((false || "") || "def")); // "def"
}

// ============================================================================
// CONCEPT 4: Real-World Patterns & Common React / Guard Bugs
// ============================================================================
// Pattern 1 — Guard Clause (Safe Execution):
//   `user && user.isAdmin && deleteRecord()`
//   (Today `user?.isAdmin && deleteRecord()` is cleaner.)
//
// Pattern 2 — Conditional Rendering Bug (The JSX `0` Trap):
//   In React JSX: `{items.length && <ItemList items={items} />}`
//   When `items` is `[]`:
//     - `items.length` evaluates to `0`.
//     - `0` is falsy, so `&&` short-circuits and RETURNS `0`!
//     - React skips `false`, `null`, and `undefined`, but RENDERS the number `0`!
//   Fix:
//     - `items.length > 0 && <ItemList />` (returns `false`, not `0`)
//     - `Boolean(items.length) && <ItemList />`
//     - `items.length ? <ItemList /> : null`
//
// Pattern 3 — Replacing `if` Statements? Caution!
//   `isReady && saveData()` works, but `if (isReady) saveData()` is clearer for
//   statements with side effects. Reserve `&&`/`||`/`??` for expressions.

console.log("\n=== CONCEPT 4: Real-World Patterns & The 0 Trap ===");
{
  const items = [];
  const buggyRender = items.length && "<ItemList />"; // 0!
  const safeRenderA = items.length > 0 && "<ItemList />"; // false
  const safeRenderB = items.length ? "<ItemList />" : null; // null

  console.log("Buggy JSX output:", buggyRender); // 0
  console.log("Safe JSX outputs:", safeRenderA, safeRenderB); // false null

  // Guarded callback invocation
  function submit(onSuccess) {
    // Only invokes `onSuccess` if it's truthy/callable
    typeof onSuccess === "function" && onSuccess("Saved!");
  }
  submit(); // safe no-op
  submit((msg) => console.log("Callback received:", msg));
}

// ============================================================================
// CONCEPT 5: Logical Assignment Operators (`&&=`, `||=`, `??=`)
// ============================================================================
// Introduced in ES2021, logical assignments combine logical short-circuiting
// with assignment:
//
//   Expression    Meaning (Conceptually)            Writes to `a` ONLY when...
//   ----------    ------------------------------    --------------------------
//   a ||= b       a || (a = b)                      `a` is FALSY
//   a &&= b       a && (a = b)                      `a` is TRUTHY
//   a ??= b       a ?? (a = b)                      `a` is NULLISH (`null`/`undefined`)
//
// CRITICAL DIFFERENCE from `a = a || b`:
//   `a = a || b` ALWAYS executes the assignment `a = ...`, even when `a` was
//   already truthy!
//   `a ||= b` SHORT-CIRCUITS BEFORE ASSIGNING!
//   Why does that matter?
//     1. If `a` is an object property with a `set` accessor (setter), `a ||= b`
//        does NOT trigger the setter when `a` is truthy.
//     2. On a frozen object (`Object.freeze`), `obj.x ||= 1` does NOT throw in
//        strict mode if `obj.x` is already truthy (since no write occurs!).
//     3. Great for lazy initialization: `(groups[key] ??= []).push(item)`.

console.log("\n=== CONCEPT 5: Logical Assignment Operators & Setter Skipping ===");
{
  let setterRuns = 0;
  const settings = {
    _theme: "dark",
    get theme() {
      return this._theme;
    },
    set theme(val) {
      setterRuns++;
      this._theme = val;
    },
  };

  // `settings.theme` is truthy ("dark"), so `||=` skips the setter completely!
  settings.theme ||= "light";
  console.log("After ||= on truthy -> theme:", settings.theme, "| setterRuns:", setterRuns); // dark, 0

  // `settings.theme` is truthy, so `&&=` DOES assign:
  settings.theme &&= "midnight";
  console.log("After &&= on truthy -> theme:", settings.theme, "| setterRuns:", setterRuns); // midnight, 1

  // `??=` only assigns on null/undefined (preserves 0 and false):
  const opts = { retries: 0, timeout: undefined };
  opts.retries ??= 3; // stays 0!
  opts.timeout ??= 5000; // becomes 5000
  console.log("opts after ??=:", opts);
}

// ============================================================================
// CONCEPT 6: Short-Circuiting vs Eager Evaluation (`fn(a, b)` & `?.`)
// ============================================================================
// Common Misconception:
//   "Short-circuiting skips evaluating unused arguments everywhere."
//   FALSE! Normal function calls evaluate ALL arguments EAGERLY before the
//   function body runs:
//     `pickFirst(expensiveA(), expensiveB())` -> BOTH functions run!
//
// Compare lazy constructs in JS:
//   - `&&`, `||`, `??`  -> Lazy (right side skipped on short-circuit)
//   - `cond ? a : b`    -> Lazy (only chosen branch runs)
//   - `obj?.method()`   -> Short-circuits when `obj` is `null`/`undefined`
//                          (argument expressions inside `method(x)` are also
//                          skipped if `obj` is nullish!)
//   - `fn(a, b)`        -> Eager (all arguments evaluated before entering `fn`)

console.log("\n=== CONCEPT 6: Lazy vs Eager Evaluation ===");
{
  function eagerFallback(primary, fallback) {
    return primary ?? fallback;
  }

  function computeFallback() {
    console.log("  [computeFallback] ran!");
    return "fallback-val";
  }

  console.log("Calling eager helper (runs fallback even when unused!):");
  const a = eagerFallback("primary-val", computeFallback());

  console.log("Using ?? operator (skips fallback completely!):");
  const b = "primary-val" ?? computeFallback();

  console.log("Optional chaining short-circuit:");
  const user = null;
  const res = user?.greet(computeFallback()); // computeFallback() does NOT run!

  console.log("Results:", { a, b, res });
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a resilient `resolveRequestConfig(userOpts, env)` helper that
// combines `??`, `&&`, `||`, `??=`, and `?.` without tripping over `0` or `false`.
//
// Concept Summary Table:
//   +-------------------+----------------------------------+-------------------+
//   | Operator          | Short-Circuits When Left Is...   | Typical Use       |
//   +-------------------+----------------------------------+-------------------+
//   | `A && B`          | Falsy (`0`, `""`, `false`, null) | Guards / gating   |
//   | `A || B`          | Truthy                           | Legacy truthy def |
//   | `A ?? B`          | Non-nullish (keeps `0`, `false`) | Safe defaults     |
//   | `A &&= B`         | Falsy (skips write)              | Update if present |
//   | `A ||= B`         | Truthy (skips write)             | Fill if empty     |
//   | `A ??= B`         | Non-nullish (skips write)        | Init if missing   |
//   +-------------------+----------------------------------+-------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function resolveRequestConfig(userOpts = {}, env = {}) {
    const config = { ...userOpts };

    // Keep explicit 0 retries or false cache flag using `??=`
    config.retries ??= Number(env.DEFAULT_RETRIES ?? 2);
    config.cache ??= true;

    // Non-empty string required for baseUrl -> `||=` rejects ""
    config.baseUrl ||= env.API_URL || "https://api.example.com";

    // Normalize token only if a truthy token exists -> `&&=`
    config.token &&= config.token.trim();

    // Short-circuit optional logging hook
    config.debug && env.logger?.(`Resolved config for ${config.baseUrl}`);

    return config;
  }

  const finalCfg = resolveRequestConfig(
    { retries: 0, cache: false, baseUrl: "", token: "  abc-123  ", debug: true },
    { DEFAULT_RETRIES: "5", logger: (m) => console.log("LOG:", m) }
  );
  console.log("Final config:", finalCfg);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Truthy & Falsy Values       (See 1.06-truthy-and-falsy-values.js)
//   2. Null vs Undefined           (See 1.07-null-vs-undefined.js)
//   3. Optional Chaining (`?.`)    (See 1.28-optional-chaining.js)
//   4. Nullish Coalescing (`??`)   (See 1.29-nullish-coalescing.js)
//   5. Equality (`==` vs `===`)    (See 1.05-double-equals-vs-triple-equals.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `console.log(1 && 2 && 0 && 3)` print?
//     -> `0` (stops at the first falsy value and returns it).
//
// Q2: What does `console.log(null || 0 || "" || "JS" || "TS")` print?
//     -> `"JS"` (stops at the first truthy value and returns it).
//
// Q3: What does `false || true && false` evaluate to?
//     -> `false` (`&&` binds tighter: `false || (true && false)` -> `false || false` -> `false`).
//
// Q4: What does `"" ?? "default"` return vs `"" || "default"`?
//     -> `""` for `??` (not null/undefined), `"default"` for `||` (`""` is falsy).
//
// Q5: In strict mode, does `const obj = Object.freeze({ x: 10 }); obj.x ||= 20;`
//     throw a TypeError?
//     -> NO! Because `obj.x` is truthy, `||=` short-circuits BEFORE attempting
//        to assign `20`, whereas `obj.x = obj.x || 20` WOULD throw a TypeError!
//
// Q6 (Coding): Write `firstDefined(...values)` that returns the first argument
//     that is neither `null` nor `undefined` (or `undefined` if none).

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1:", 1 && 2 && 0 && 3); // 0
  console.log("Q2:", null || 0 || "" || "JS" || "TS"); // "JS"
  console.log("Q3:", false || (true && false)); // false
  console.log("Q4:", "" ?? "default", "|", "" || "default"); // "" | "default"

  (() => {
    "use strict";
    const frozen = Object.freeze({ x: 10 });
    frozen.x ||= 20; // short-circuits cleanly!
    console.log("Q5 frozen ||= did not throw, x =", frozen.x); // 10
  })();

  function firstDefined(...values) {
    for (const v of values) {
      if (v !== null && v !== undefined) return v;
    }
    return undefined;
  }
  console.log("Q6 firstDefined(null, undefined, 0, 42):", firstDefined(null, undefined, 0, 42)); // 0
}
