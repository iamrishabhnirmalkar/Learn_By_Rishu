/**
 * ============================================================================
 * 1.27 Destructuring — Complete Deep Explanation
 * ============================================================================
 *
 * ES6 Destructuring Assignment lets you unpack values from arrays/iterables
 * and properties from objects into distinct variables using concise syntax
 * that mirrors the shape of the data.
 *
 * We will break this topic into 6 core concepts:
 *   1. Array Destructuring (Positional & Iterable Protocol) vs Object Destructuring
 *   2. Default Values Trap (Triggers ONLY on `=== undefined`, Not `null`!)
 *   3. Renaming, Deep Nesting & Computed Property Names
 *   4. Destructuring `null`/`undefined` Crashes & Safe Function Parameters (`= {}`)
 *   5. Reassigning Existing Variables (`({ a } = obj)`), Swapping & Loops
 *   6. Real-World Patterns (API Payloads, Regex/Split, Returning Multiple Values)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.27-destructuring.js
 */

// ============================================================================
// CONCEPT 1: Array vs Object Destructuring
// ============================================================================
//   +----------------------+-------------------------+------------------------+
//   | Aspect               | Array Destructuring     | Object Destructuring   |
//   +----------------------+-------------------------+------------------------+
//   | Matching rule        | By POSITION (index)     | By PROPERTY NAME       |
//   | Order matters?       | YES                     | NO                     |
//   | Works on             | ANY Iterable (Array,    | Objects (and boxed     |
//   |                      | String, Set, Map, Gen)  | primitives like String)|
//   | Skipping items       | Commas `[a, , c]`       | Simply omit the key    |
//   +----------------------+-------------------------+------------------------+
//
// Important Under-the-Hood Detail:
//   `const [a, b] = iterable` calls `iterable[Symbol.iterator]()` and pulls
//   the first two values lazily — so it works on `Set`, `Map`, `String`, etc.!

console.log("=== CONCEPT 1: Array (Iterable) vs Object Destructuring ===");
{
  const [first, , third] = [10, 20, 30, 40];
  const [ch1, ch2] = "JS"; // Works because String is iterable!
  const { role, name } = { name: "Rishu", role: "Engineer", age: 26 };

  console.log("Array skipped 2nd :", first, third); // 10, 30
  console.log("String iterable   :", ch1, ch2); // "J", "S"
  console.log("Object by key name:", name, role); // "Rishu", "Engineer"
}

// ============================================================================
// CONCEPT 2: Default Values Trap (`=== undefined` ONLY!)
// ============================================================================
// When does a default value `= fallback` actually kick in?
//   ONLY when the unpacked value is **strictly `undefined`** (`val === undefined`),
//   whether the property was missing or explicitly set to `undefined`!
//
// Classic Interview Trap:
//   - `null`  -> Does NOT trigger default! (`val` becomes `null`!)
//   - `0`     -> Does NOT trigger default!
//   - `false` -> Does NOT trigger default!
//   - `""`    -> Does NOT trigger default!
//
// Note: Default expressions are evaluated **lazily** (only when needed) and
// can even reference earlier variables in the same destructuring pattern!

console.log("\n=== CONCEPT 2: Default Value Rules (`=== undefined` Only) ===");
{
  const { a = 10, b = 20, c = 30, d = 40 } = {
    a: undefined,
    b: null,
    c: 0,
    d: false,
  };
  console.log("Result:", { a, b, c, d }); // { a: 10, b: null, c: 0, d: false }

  // Lazy evaluation + referencing earlier destructured binding:
  let fallbackRan = false;
  const { width = 100, height = ((fallbackRan = true), width * 2) } = { width: 50 };
  console.log("height:", height, "| fallbackRan:", fallbackRan); // 100, true
}

// ============================================================================
// CONCEPT 3: Renaming, Deep Nesting & Computed Keys
// ============================================================================
// Syntax Rule That Confuses Beginners:
//   `const { sourceKey: localVariableName = defaultValue } = obj;`
//   Notice: LEFT of `:` is the **property key in `obj`**; RIGHT of `:` is the
//   **new local variable name** (or another nested destructuring pattern!).
//
// Critical Pitfall With Nested Destructuring:
//   In `const { profile: { city } } = user;`, ONLY `city` is declared as a
//   variable — `profile` is **NOT** created as a variable!
//   (If you want both `profile` and `city`, destructure `profile` separately.)

console.log("\n=== CONCEPT 3: Renaming, Nesting & Computed Property Names ===");
{
  const payload = {
    id: 7,
    profile: { handle: "@rishu", stats: { followers: 500 } },
  };
  const dynamicField = "id";

  const {
    [dynamicField]: userId, // Computed key + rename
    profile: {
      handle: username, // Nested rename
      stats: { followers = 0, following = 10 }, // Deep default
    },
  } = payload;

  console.log("Extracted:", { userId, username, followers, following });
  // Verify `profile` was NOT created as a local variable:
  console.log("typeof profile:", typeof profile); // "undefined"
}

// ============================================================================
// CONCEPT 4: Destructuring `null`/`undefined` & Safe Function Parameters
// ============================================================================
// Destructuring `null` or `undefined` ALWAYS throws a `TypeError` because JS
// cannot coerce `null`/`undefined` to an object or call `[Symbol.iterator]`!
//
// Safe Function Parameter Pattern (`= {}`):
//   Look at the difference between these two signatures:
//     1. `function connect({ host = "localhost", port = 8080 })`
//        -> Calling `connect()` with NO arguments crashes (`TypeError`)!
//     2. `function connect({ host = "localhost", port = 8080 } = {})`
//        -> Outer `= {}` defaults the parameter when omitted (or `undefined`),
//           AND inner defaults fill missing keys!
//   Caveat: Passing `connect(null)` STILL throws `TypeError` because `null`
//   does NOT trigger parameter default `= {}`! Guard with `options ?? {}` if needed.

console.log("\n=== CONCEPT 4: Destructuring `null` Crash & Safe `= {}` Params ===");
{
  try {
    const { x } = null;
    console.log(x);
  } catch (err) {
    console.log("Destructuring null:", err.name, "-", err.message);
  }

  function connect({ host = "localhost", port = 8080 } = {}) {
    return `${host}:${port}`;
  }

  console.log("connect()              :", connect()); // "localhost:8080"
  console.log("connect({ port: 5000 }):", connect({ port: 5000 })); // "localhost:5000"
}

// ============================================================================
// CONCEPT 5: Variable Swapping, Reassignment `({ ... })` & `for..of` Loops
// ============================================================================
// 1. Variable Swapping without a temporary variable:
//    `[x, y] = [y, x];`
//
// 2. Reassigning EXISTING variables with Object Destructuring:
//    Writing `{ m, n } = { m: 1, n: 2 };` on its own line is a **SyntaxError**
//    because the parser interprets `{` at the start of a statement as a
//    **Block Statement**, not an object destructuring pattern!
//    Fix: Wrap the entire assignment in parentheses: `({ m, n } = obj);`
//
// 3. `for (const [key, val] of Object.entries(obj))` cleanly unpacks entries!

console.log("\n=== CONCEPT 5: Swapping, Reassignment Parens & Loops ===");
{
  let x = "first";
  let y = "second";
  [x, y] = [y, x];
  console.log("Swapped:", x, y); // "second", "first"

  let m, n;
  ({ m, n } = { m: 1, n: 2 }); // Parentheses required for standalone reassignment!
  console.log("Reassigned existing vars:", m, n); // 1, 2

  const scores = { Alice: 92, Bob: 87 };
  for (const [student, score] of Object.entries(scores)) {
    console.log(`  Loop entry -> ${student}: ${score}`);
  }
}

// ============================================================================
// CONCEPT 6: Real-World Patterns (API Responses, Splits, Multi-Return)
// ============================================================================
//   1. Clean URL / string parsing: `const [protocol, host] = url.split("://");`
//   2. Ignoring unneeded leading items: `const [, secondArg] = match;`
//   3. Returning named results from functions (order-independent!):
//      `const { error, data } = parseConfig(raw);`
//   4. Combining Array + Object destructuring:
//      `const [{ name: topUser }] = users;`

console.log("\n=== CONCEPT 6: Mixed Nested Array + Object Destructuring ===");
{
  const [protocol, domain] = "https://example.com".split("://");
  console.log("URL parts:", { protocol, domain });

  const leaderboard = [
    { name: "Rishu", points: 980 },
    { name: "Asha", points: 920 },
  ];
  const [{ name: winner, points: topScore }] = leaderboard;
  console.log("Winner:", winner, "with", topScore);
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's write an API Response Normalizer that unpacks nested API JSON with
// renaming, defaults, safe parameter destructuring, and rest collection.
//
// Concept Summary Table:
//   +--------------------------------------+---------------------------------+
//   | Pattern                              | Meaning                         |
//   +--------------------------------------+---------------------------------+
//   | `const [a, , b = 0] = arr`           | Positional, skip 2nd, default 0 |
//   | `const { id: userId = -1 } = obj`    | Rename `id` -> `userId`         |
//   | `const { [k]: val } = obj`           | Dynamic computed property key   |
//   | `function fn({ port = 3000 } = {})`  | Safe omitted options object     |
//   | `({ a, b } = obj)`                   | Reassign existing variables     |
//   +--------------------------------------+---------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function normalizeApiUser(
    {
      data: {
        id: userId,
        attributes: { fullName = "Anonymous", role = "viewer", ...extraMeta } = {},
      } = {},
      status = 200,
    } = {}
  ) {
    return { status, userId, fullName, role, extraMeta };
  }

  const apiPayload = {
    status: 200,
    data: {
      id: "u_42",
      attributes: {
        fullName: "Rishu",
        role: undefined, // Triggers default "viewer"!
        plan: "pro",
        verified: true,
      },
    },
  };

  console.log("Normalized API user:", normalizeApiUser(apiPayload));
  console.log("Empty fallback call:", normalizeApiUser());
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Rest & Spread Operators     -> See 1.26-rest-and-spread-operators.js
//   2. Optional Chaining (?.)      -> See 1.28-optional-chaining.js
//   3. Nullish Coalescing (??)     -> See 1.29-nullish-coalescing.js
//   4. Object & Array Methods      -> See 1.32-object-and-array-methods.js
//   5. ES6+ Features Cheat Sheet   -> See 1.41-es6-plus-features-cheat-sheet.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What is the output of `const { a = 5, b = 5 } = { a: null, b: undefined };`?
//     -> `a` is `null`, `b` is `5` (defaults ONLY trigger on `undefined`).
//
// Q2: In `const { user: { name } } = { user: { name: "Ada" } };`, what is `typeof user`?
//     -> `"undefined"`! `user` is just a path, not a created variable.
//
// Q3: Why does `let a, b; { a, b } = { a: 1, b: 2 };` fail with a SyntaxError?
//     -> `{` at statement start is parsed as a block. Wrap in parens: `({ a, b } = ...)`.
//
// Q4: What happens if you call `function f({ a = 1 } = {}) {}` with `f(null)`?
//     -> `TypeError`! `null` bypasses `= {}`, and destructuring `null` throws.
//
// Q5: What does `const [x, y] = new Set([100, 200, 300]);` assign?
//     -> `x = 100`, `y = 200` (Set is iterable!).
//
// Q6 (Coding): Swap `first` and `last` elements of `[1, 2, 3, 4]` in one line
//     using array destructuring without mutating the original array.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const { a = 5, b = 5 } = { a: null, b: undefined };
  console.log("Q1 { a, b }:", { a, b }); // { a: null, b: 5 }

  const [sx, sy] = new Set([100, 200, 300]);
  console.log("Q5 Set destructure:", sx, sy); // 100, 200

  function swapEnds(arr) {
    if (arr.length < 2) return [...arr];
    const copy = [...arr];
    [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
    return copy;
  }
  console.log("Q6 swapEnds([1,2,3,4]):", swapEnds([1, 2, 3, 4])); // [4, 2, 3, 1]
}
