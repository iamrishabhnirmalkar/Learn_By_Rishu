/**
 * ============================================================================
 * 1.7 null vs undefined — Complete Deep Explanation
 * ============================================================================
 *
 * Both `null` and `undefined` represent "no value", yet JavaScript treats them
 * very differently in `typeof`, default parameters, JSON serialization, and
 * numeric coercion. Understanding those differences eliminates subtle API and
 * state-management bugs.
 *
 * We will break this topic into 6 core concepts:
 *   1. Semantic Difference & All Ways `undefined` Appears Naturally
 *   2. `typeof` Quirk (`"object"` vs `"undefined"`) & Undeclared vs `undefined`
 *   3. ES6 Default Parameters & Destructuring (`undefined` vs `null`)
 *   4. Numeric Coercion & Relational Comparison Traps (`null >= 0` vs `null == 0`)
 *   5. `JSON.stringify()` Behavior (Object Properties vs Array Elements)
 *   6. Engineering Conventions: When to Use `null` vs `undefined`
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.07-null-vs-undefined.js
 */

// ============================================================================
// CONCEPT 1: Semantic Meaning & Where `undefined` Appears
// ============================================================================
// - **`undefined`** = "No value has been provided / initialized yet." (System default)
//   JavaScript produces `undefined` automatically in 4 common situations:
//     1. Declared variable with no initializer: `let x;` -> `x === undefined`
//     2. Missing object property: `({}).missing` -> `undefined`
//     3. Missing function argument: `(function(a) { return a; })()` -> `undefined`
//     4. Function with no `return` (or bare `return;`) -> returns `undefined`
//
// - **`null`** = "Intentionally empty / explicitly cleared." (Developer choice)
//   JavaScript almost NEVER produces `null` automatically on variables — you (or
//   an API/DOM query like `document.getElementById("missing")` or `RegExp.exec`)
//   explicitly return `null` to say "nothing found / clear this field."

console.log("=== CONCEPT 1: Semantics & Natural Occurrences ===");
{
  let uninitialized;
  const user = { name: "Rishu" };
  function greet(msg) {
    return msg;
  }
  function doNothing() {}

  console.log("1. Uninitialized var :", uninitialized);
  console.log("2. Missing property  :", user.email);
  console.log("3. Missing argument  :", greet());
  console.log("4. Implicit return   :", doNothing());
  console.log("Explicit null        :", null);
}

// ============================================================================
// CONCEPT 2: `typeof` Quirk & Undeclared vs `undefined`
// ============================================================================
// 2.1 `typeof` Results:
//   - `typeof undefined` === `"undefined"`
//   - `typeof null`      === `"object"` (Famous 1995 C type-tag bug — NULL pointer
//     had tag `0`, same as object! Always check `val === null`, never `typeof`!)
//
// 2.2 `undefined` vs Undeclared:
//   - **Declared without value**: variable exists in scope with value `undefined`.
//   - **Undeclared**: variable does NOT exist in any scope along the scope chain.
//     Reading it directly throws `ReferenceError`!
//     Exception: `typeof neverDeclared` does NOT throw — it returns `"undefined"`!
//     (Historically used to feature-detect globals like `typeof window !== "undefined"`.)

console.log("\n=== CONCEPT 2: typeof Quirk & Undeclared Variables ===");
{
  let declaredOnly;
  console.log("typeof declaredOnly :", typeof declaredOnly); // "undefined"
  console.log("typeof null         :", typeof null); // "object" (bug!)
  console.log("typeof neverDeclared:", typeof neverDeclared); // "undefined" (safe!)

  try {
    console.log(eval("neverDeclared"));
  } catch (err) {
    console.log("Reading undeclared throws:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 3: Default Parameters & Destructuring (`undefined` vs `null`)
// ============================================================================
// Crucial ES6 Rule:
//   Default parameter values and destructuring defaults ONLY activate when the
//   incoming value is STRICTLY `=== undefined`!
//   Passing `null` does NOT trigger the default — `null` is treated as an
//   explicit value!
//
//   Contrast with `??` (Nullish Coalescing):
//     `val ?? "default"` triggers for BOTH `null` AND `undefined`!

console.log("\n=== CONCEPT 3: Default Parameters & Destructuring ===");
{
  function greetUser(name = "Guest") {
    return `Hello, ${name}`;
  }

  console.log("greetUser()         :", greetUser()); // "Hello, Guest"
  console.log("greetUser(undefined):", greetUser(undefined)); // "Hello, Guest"
  console.log("greetUser(null)     :", greetUser(null)); // "Hello, null"!

  const { theme = "light" } = { theme: null };
  console.log("Destructured theme when null:", theme); // null!
  console.log("With nullish coalescing     :", theme ?? "light"); // "light"
}

// ============================================================================
// CONCEPT 4: Numeric Coercion & Relational Comparison Traps
// ============================================================================
// Look at how `ToNumber` treats them differently:
//   - `Number(null)`      -> `0`
//   - `Number(undefined)` -> `NaN`
//
// Now watch how this creates one of JavaScript's most famous puzzles:
//   - `null == 0`  -> `false`! (Loose equality has a special rule: `null` ONLY
//                               equals `null` or `undefined`.)
//   - `null > 0`   -> `false`! (`>` coerces to number: `0 > 0` is `false`.)
//   - `null >= 0`  -> `true`!  (`>=` coerces to number: `0 >= 0` is `true`!)
//   - `undefined >= 0` -> `false` (`NaN >= 0` is `false`).

console.log("\n=== CONCEPT 4: Numeric Coercion & Comparison Traps ===");
{
  console.log("null + 1       :", null + 1); // 1
  console.log("undefined + 1  :", undefined + 1); // NaN

  console.log("null == 0      :", null == 0); // false
  console.log("null > 0       :", null > 0); // false
  console.log("null >= 0      :", null >= 0); // true!
  console.log("undefined >= 0 :", undefined >= 0); // false
}

// ============================================================================
// CONCEPT 5: `JSON.stringify()` Behavior
// ============================================================================
// JSON supports `null`, NOT `undefined`. Therefore `JSON.stringify` handles
// them differently depending on container type:
//   1. Object property with value `undefined` -> OMITTED completely from JSON!
//   2. Object property with value `null`      -> PRESERVED as `"key":null`!
//   3. Array element with value `undefined`   -> Converted to `null` (to keep indices intact)!

console.log("\n=== CONCEPT 5: JSON.stringify() Differences ===");
{
  const payload = {
    name: "Rishu",
    middleName: undefined,
    bio: null,
    items: ["a", undefined, null, "b"],
  };

  console.log("Serialized JSON:", JSON.stringify(payload));
  // {"name":"Rishu","bio":null,"items":["a",null,null,"b"]}
}

// ============================================================================
// CONCEPT 6: Engineering Conventions
// ============================================================================
// Summary Comparison:
//   +----------------------+--------------------+--------------------+
//   | Aspect               | undefined          | null               |
//   +----------------------+--------------------+--------------------+
//   | Meaning              | Missing / uninit   | Intentionally empty|
//   | typeof               | "undefined"        | "object"           |
//   | Number()             | NaN                | 0                  |
//   | Triggers `= default` | Yes                | No                 |
//   | Triggers `??`        | Yes                | Yes                |
//   | JSON object property | Stripped           | Kept as `null`     |
//   +----------------------+--------------------+--------------------+
//
// Practical Rule in REST / TypeScript:
//   - In PATCH updates: `undefined` means "do not touch this field";
//     `null` means "explicitly clear this field in the database".
//   - Never assign `x = undefined` manually when `null` better communicates
//     "intentionally cleared".

console.log("\n=== CONCEPT 6: Check Patterns ===");
{
  const values = [null, undefined, 0, ""];
  for (const v of values) {
    console.log(
      String(v).padEnd(10),
      "| v === null:",
      v === null,
      "| v === undefined:",
      v === undefined,
      "| v == null:",
      v == null
    );
  }
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's write a realistic User Profile PATCH handler demonstrating why the
// `null` vs `undefined` distinction matters in backend APIs:
//   - Fields set to `undefined` are ignored (existing DB value stays intact).
//   - Fields set to `null` explicitly clear the DB field.
//   - Fallback defaults use `??` only when displaying UI labels.
//
// Concept Map:
//   +----------------------------------+--------------------------------------+
//   | Behavior                         | Concept Applied                      |
//   +----------------------------------+--------------------------------------+
//   | Omit `undefined` keys in PATCH   | `undefined` = "no change requested"  |
//   | Keep `null` keys in PATCH        | `null` = "clear existing DB value"   |
//   | `profile.bio ?? "No bio added"`  | `??` handles both null & undefined   |
//   +----------------------------------+--------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function applyProfilePatch(existingProfile, patchInput) {
    const cleanPatch = Object.fromEntries(
      Object.entries(patchInput).filter(([, val]) => val !== undefined)
    );
    return { ...existingProfile, ...cleanPatch };
  }

  const dbUser = { name: "Asha", email: "asha@example.com", bio: "Backend Dev" };
  const patch = { name: undefined, bio: null }; // Keep name, clear bio!

  const updated = applyProfilePatch(dbUser, patch);
  console.log("Updated DB record:", updated);
  console.log("UI Bio fallback  :", updated.bio ?? "No bio provided");
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Data Types & typeof Quirk       (See 1.03-data-types-primitive-vs-non-primitive.js)
//   2. == vs === (`null == undefined`) (See 1.05-double-equals-vs-triple-equals.js)
//   3. Optional Chaining (`?.`)        (See 1.28-optional-chaining.js)
//   4. Nullish Coalescing (`??`)       (See 1.29-nullish-coalescing.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What does `((x = 10) => x)(null)` return?
//     -> `null`! Default parameters only trigger for `undefined`, not `null`.
//
// Q2: Why is `null >= 0` true while `null == 0` is false?
//     -> Relational `>=` coerces `null` via `ToNumber` -> `0 >= 0` (true),
//        whereas `==` has a special spec rule that `null` only equals `null` or `undefined`.
//
// Q3: What is `JSON.stringify({ a: undefined, b: null, c: [undefined] })`?
//     -> `'{"b":null,"c":[null]}'` (object `undefined` omitted; array `undefined` -> `null`).
//
// Q4: Does `typeof notDeclaredVar` throw a ReferenceError?
//     -> No, `typeof` safely returns `"undefined"` for undeclared identifiers
//        (though it DOES throw inside a `let`/`const` TDZ!).
//
// Q5: Write a function `compactNullish(arr)` that strips ONLY `null` and
//     `undefined` while keeping `0`, `""`, and `false`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1 default param with null:", ((x = 10) => x)(null));
  console.log("Q2 null >= 0, null == 0   :", null >= 0, null == 0);
  console.log("Q3 JSON.stringify         :", JSON.stringify({ a: undefined, b: null, c: [undefined] }));

  const compactNullish = (arr) => arr.filter((item) => item != null);
  console.log("Q5 compactNullish         :", compactNullish([0, null, "", undefined, false, "ok"]));
}
