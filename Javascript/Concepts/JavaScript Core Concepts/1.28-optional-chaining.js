/**
 * ============================================================================
 * 1.28 Optional Chaining (`?.`) — Complete Deep Explanation
 * ============================================================================
 *
 * Introduced in ES2020, Optional Chaining (`?.`) eliminates brittle chains like
 * `user && user.address && user.address.city` — and avoids `&&` bugs on falsy
 * values like `0` or `""`. Yet `?.` has sharp spec rules around short-circuiting,
 * non-function calls, undeclared variables, and assignments!
 *
 * We will break this topic into 6 core concepts:
 *   1. What `?.` Checks For (`null` / `undefined` ONLY, Not Other Falsy Values!)
 *   2. The 3 Syntactic Forms (`obj?.prop`, `obj?.[expr]`, `fn?.(args)`)
 *   3. Short-Circuiting Mechanics (`a?.b[c++]` & Grouping Parentheses)
 *   4. Non-Function Trap with `obj.fn?.()` (TypeError Still Happens!)
 *   5. Forbidden & Allowed Contexts (Undeclared Root, Assignments, `delete`)
 *   6. Pairing `?.` With `??` (and Why Overusing `?.` Can Hide Bugs)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.28-optional-chaining.js
 */

// ============================================================================
// CONCEPT 1: Nullish Guard (`null` or `undefined` Only — NOT Falsy!)
// ============================================================================
// Before ES2020, developers wrote:
//   `const len = user && user.bio && user.bio.length;`
// Problem with `&&`:
//   If `user.bio` is `""` (empty string) or `score` is `0`, `&&` short-circuits
//   and returns `""` or `0` instead of continuing!
//
// How `?.` Works:
//   `lhs?.rhs` evaluates `lhs`:
//     - If `lhs === null || lhs === undefined` -> short-circuits immediately
//       and evaluates the chain to `undefined`!
//     - Otherwise (including `0`, `""`, `false`, `NaN`) -> proceeds normally!
//
// Note: Even if the left side is `null`, `null?.prop` ALWAYS returns
// `undefined` (never `null`).

console.log("=== CONCEPT 1: Nullish Check vs Falsy Values ===");
{
  const user = {
    name: "Rishu",
    score: 0,
    bio: "",
    address: null,
  };

  console.log("user.address?.city :", user.address?.city); // undefined (safe!)
  console.log("user.score?.toFixed:", user.score?.toFixed(2)); // "0.00" (0 proceeds!)
  console.log("user.bio?.length   :", user.bio?.length); // 0 ("" proceeds!)
}

// ============================================================================
// CONCEPT 2: The 3 Syntactic Forms of Optional Chaining
// ============================================================================
// Notice the dot `.` is ALWAYS part of the operator in bracket/call forms!
// (A common syntax error is writing `arr?[0]` or `fn?(1)` — wrong!)
//
//   1. Static Property Access:   `obj?.prop`
//   2. Dynamic / Index Access:   `obj?.[expr]`  or  `arr?.[0]`
//   3. Optional Function/Method: `fn?.(arg)`    or  `obj.method?.(arg)`
//
// Why `?.[...]` and `?.(...)` need the extra dot:
//   Because `a ? [0] : ...` and `a ? (1) : ...` would otherwise be ambiguous
//   with the ternary conditional operator `? :`!

console.log("\n=== CONCEPT 2: The 3 Forms (`?.`, `?.[ ]`, `?.( )`) ===");
{
  const apiResponse = {
    items: ["alpha", "beta"],
    getLabel: (i) => `Item #${i}`,
  };
  const key = "items";
  const emptyList = null;

  console.log("1. Static property :", apiResponse?.items?.length); // 2
  console.log("2. Dynamic bracket :", apiResponse?.[key]?.[1]); // "beta"
  console.log("2b. Null array idx :", emptyList?.[0]); // undefined
  console.log("3. Method exists   :", apiResponse.getLabel?.(1)); // "Item #1"
  console.log("3b. Missing method :", apiResponse.missingMethod?.()); // undefined
}

// ============================================================================
// CONCEPT 3: Short-Circuiting Scope & Grouping Parentheses
// ============================================================================
// When `lhs` in `lhs?.restOfChain` is `null` or `undefined`:
//   NOTHING to the right inside that optional chain is evaluated — including
//   side effects (`counter++`), computed property keys, or function arguments!
//
// Subtle Boundary Rule — Parentheses Stop the Short-Circuit!
//   - `a?.b.c`     -> Short-circuits the whole chain (`undefined`).
//   - `(a?.b).c`   -> `(a?.b)` evaluates to `undefined`, THEN `.c` tries to
//                     read `undefined.c` -> throws `TypeError`!

console.log("\n=== CONCEPT 3: Short-Circuiting & Parentheses Boundary ===");
{
  let counter = 0;
  const empty = null;

  const res = empty?.[counter++].nested.fn(counter++);
  console.log("res:", res, "| counter stayed:", counter); // undefined, 0

  try {
    // Parentheses end the short-circuit scope, so `.c` runs on `undefined`:
    const broken = (empty?.b).c;
    console.log(broken);
  } catch (err) {
    console.log("(empty?.b).c throws:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 4: The Non-Function Trap with `obj.fn?.()`
// ============================================================================
// Common Misconception:
//   "Writing `obj.fn?.()` safely checks if `obj.fn` is a function before calling it."
//   -> FALSE!
//
// `obj.fn?.()` ONLY checks whether `obj.fn` is `null` or `undefined`!
// If `obj.fn` exists as a number (`42`), boolean (`true`), or plain object (`{}`),
// JS still tries to invoke it and throws `TypeError: obj.fn is not a function`!
//
// If a property might hold a non-function value, check `typeof obj.fn === "function"`.

console.log("\n=== CONCEPT 4: Non-Function Trap With `?.()` ===");
{
  const weird = { fn: 42 };
  try {
    weird.fn?.();
  } catch (err) {
    console.log("weird.fn?.() when fn=42:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 5: Forbidden & Allowed Contexts (Undeclared Root, `=`, `delete`)
// ============================================================================
//   1. Undeclared Root Variable -> STILL throws `ReferenceError`!
//      `nonExistentVar?.prop` crashes unless `nonExistentVar` was declared
//      (`let`/`const`/`var`) OR accessed on `globalThis?.nonExistentVar`.
//   2. Left-hand side of assignment -> `SyntaxError`!
//      `user?.name = "Rishu"` is illegal.
//   3. `new` constructor with optional chaining -> `SyntaxError`!
//      `new Foo?.()` is illegal (`new (Foo?.())` parses, though throws if undefined).
//   4. `delete obj?.prop` -> VALID!
//      Deletes `prop` if `obj` is non-nullish; returns `true` safely if nullish.

console.log("\n=== CONCEPT 5: Undeclared Roots, Assignments & `delete` ===");
{
  const target = { a: 1, b: 2 };
  const nullTarget = null;

  console.log("delete target?.a    :", delete target?.a, target); // true, { b: 2 }
  console.log("delete nullTarget?.a:", delete nullTarget?.a); // true (no crash)

  try {
    new Function("undeclaredObj?.prop")();
  } catch (err) {
    console.log("Undeclared root throws:", err.name, "-", err.message);
  }

  try {
    new Function("const o = {}; o?.a = 1;");
  } catch (err) {
    console.log("LHS assignment syntax :", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 6: Pairing `?.` With `??` & Avoiding Over-Chaining
// ============================================================================
// `?.` and `??` (Nullish Coalescing) were designed together in ES2020:
//   - `?.` safely traverses potentially missing links (returning `undefined`)
//   - `??` supplies a default ONLY if the final result is `null`/`undefined`
//
// Engineering Discipline — Don't Blindly Put `?.` Everywhere!
//   If `order.user.id` is REQUIRED by your contract and missing `user` means a
//   bug in upstream code, writing `order?.user?.id` silently turns a crash into
//   `undefined` and causes confusing bugs much later! Use `?.` only where
//   nullishness is legitimately expected (optional config, sparse API fields).

console.log("\n=== CONCEPT 6: Pairing `?.` and `??` ===");
{
  const settings = { ui: { animations: false, fontSize: 0 } };

  const animations = settings?.ui?.animations ?? true; // false preserved!
  const fontSize = settings?.ui?.fontSize ?? 14; // 0 preserved!
  const theme = settings?.ui?.theme ?? "system"; // missing -> "system"

  console.log("Resolved settings:", { animations, fontSize, theme });
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's write a resilient GraphQL/REST API Response Extractor that uses:
//   - `?.` property access, `?.[index]` array access, `?.()` optional hook
//   - Short-circuiting side-effect safety
//   - `??` fallback values for falsy-safe defaults
//
// Concept Summary Table:
//   +-------------------------+---------------------------------------------+
//   | Expression              | Behavior when LHS is null/undefined vs 0    |
//   +-------------------------+---------------------------------------------+
//   | `obj?.prop`             | `undefined` for null/undef; accesses for 0  |
//   | `arr?.[idx]`            | `undefined` for null/undef; skips `idx` eval|
//   | `fn?.(arg)`             | `undefined` for null/undef; TypeError if 42 |
//   | `delete obj?.prop`      | Returns `true` safely when `obj` is nullish |
//   | `a?.b ?? fallback`      | Fallback only on null/undefined (`0` kept!) |
//   +-------------------------+---------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function extractUserSummary(response, onFormat) {
    const primaryUser = response?.data?.users?.[0];
    const name = primaryUser?.profile?.displayName ?? "Guest";
    const credits = primaryUser?.billing?.credits ?? 0;
    const formatted = onFormat?.(name, credits) ?? `${name} (${credits} credits)`;

    return {
      found: Boolean(primaryUser),
      formatted,
    };
  }

  const okResponse = {
    data: {
      users: [
        {
          profile: { displayName: "Rishu" },
          billing: { credits: 0 }, // 0 must NOT fall back!
        },
      ],
    },
  };

  console.log("Valid user (0 credits):", extractUserSummary(okResponse));
  console.log("Empty response        :", extractUserSummary(null));
  console.log(
    "With custom formatter :",
    extractUserSummary(okResponse, (n, c) => `${n.toUpperCase()}: $${c}`)
  );
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Nullish Coalescing (??)        -> See 1.29-nullish-coalescing.js
//   2. Short-Circuit Evaluation       -> See 1.30-short-circuit-evaluation.js
//   3. null vs undefined              -> See 1.07-null-vs-undefined.js
//   4. Destructuring                  -> See 1.27-destructuring.js
//   5. Truthy and Falsy Values        -> See 1.06-truthy-and-falsy-values.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `null?.toString()` return?
//     -> `undefined` (even though left-hand side was `null`, `?.` always yields `undefined`).
//
// Q2: Given `let i = 0; const obj = null; obj?.[i++];`, what is `i` afterwards?
//     -> `0` (short-circuiting skips evaluating `i++`).
//
// Q3: What happens when running `const o = { run: "not-a-fn" }; o.run?.();`?
//     -> Throws `TypeError: o.run is not a function` (`?.()` only guards null/undefined).
//
// Q4: What does `const x = null; (x?.a).b;` do?
//     -> Throws `TypeError` because `(x?.a)` evaluates to `undefined`, and `.b`
//        is outside the parentheses!
//
// Q5: Is `obj?.a = 5` valid JavaScript?
//     -> NO, `SyntaxError: Invalid left-hand side in assignment`.
//
// Q6 (Coding): Safely read `config.plugins?.[index]?.init?.()` only if `init`
//     is actually a function (protecting against both nullish and non-function values).

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1 null?.toString():", null?.toString()); // undefined

  function safeInitPlugin(config, index) {
    const plugin = config?.plugins?.[index];
    return typeof plugin?.init === "function" ? plugin.init() : "No valid init";
  }

  const cfg = {
    plugins: [{ init: () => "Plugin-0 Ready" }, { init: "bad-value" }, null],
  };
  console.log("Q6 idx 0:", safeInitPlugin(cfg, 0)); // "Plugin-0 Ready"
  console.log("Q6 idx 1:", safeInitPlugin(cfg, 1)); // "No valid init"
  console.log("Q6 idx 2:", safeInitPlugin(cfg, 2)); // "No valid init"
}
