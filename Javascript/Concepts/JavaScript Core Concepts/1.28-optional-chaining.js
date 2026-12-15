/**
 * @Topic 1.28 Optional Chaining (?.)
 * @Summary Safe property, bracket, and method access (`?.`, `?.[]`, `?.()`),
 *   short-circuiting behavior, and common pitfalls with undeclared variables.
 */

console.log("=== 1.28 Optional Chaining (?.) ===");

// -----------------------------------------------------------------------------
// Q1: What is Optional Chaining (`?.`), and what exact values does it check for?
// Answer:
// - Introduced in ES2020, `?.` checks whether the left-hand expression is
//   nullish (`null` or `undefined`).
// - If it IS `null` or `undefined`, evaluation short-circuits and returns
//   `undefined` instead of throwing a `TypeError`.
// - If it is any other falsy value (`0`, `""`, `false`, `NaN`), `?.` proceeds!
// -----------------------------------------------------------------------------
const user = {
  name: "Rishu",
  score: 0,
  address: null,
};

console.log("Q1 null branch:", user.address?.city); // undefined (no TypeError)
console.log("Q1 falsy 0 proceeds:", user.score?.toFixed(2)); // "0.00"

// -----------------------------------------------------------------------------
// Q2: What are the three syntactic forms of Optional Chaining?
// Answer:
// 1. Static property: `obj?.prop`
// 2. Dynamic/computed property or array index: `obj?.[expr]` or `arr?.[0]`
// 3. Optional function/method call: `fn?.(arg)` or `obj.method?.(arg)`
// -----------------------------------------------------------------------------
const apiResponse = {
  items: ["alpha", "beta"],
  getLabel: (i) => `Item #${i}`,
};
const key = "items";

console.log("Q2 dynamic bracket:", apiResponse?.[key]?.[1]); // "beta"
console.log("Q2 method call:", apiResponse.getLabel?.(1)); // "Item #1"
console.log("Q2 missing method:", apiResponse.missingMethod?.()); // undefined

// -----------------------------------------------------------------------------
// Q3: What does short-circuiting mean in `a?.b[c++]`?
// Answer:
// - When the left side of `?.` is `null` or `undefined`, EVERYTHING to the right
//   in that chaining expression is NOT evaluated at all (including side effects
//   like `c++` or function calls inside brackets/arguments).
// -----------------------------------------------------------------------------
let counter = 0;
const empty = null;
const res = empty?.[counter++];
console.log("Q3 res:", res, "| counter stayed:", counter); // undefined, 0

// -----------------------------------------------------------------------------
// Q4: What happens if `obj.method` exists as a non-function (e.g., a number)
//     and you call `obj.method?.()`?
// Answer:
// - `?.()` ONLY guards against `null` or `undefined`!
// - If `obj.method` is a number, string, or boolean, `?.()` still attempts to
//   call it and throws `TypeError: obj.method is not a function`.
// -----------------------------------------------------------------------------
const weird = { fn: 42 };
try {
  weird.fn?.();
} catch (err) {
  console.log("Q4 non-function with ?.():", err.name, "-", err.message);
}

// -----------------------------------------------------------------------------
// Q5: Can you use `?.` on an undeclared root variable, or on the left side of
//     an assignment, or with `delete`?
// Answer:
// 1. Undeclared root variable (`nonExistentVar?.prop`) STILL throws a
//    `ReferenceError`! The root binding must be declared (or check `globalThis?.x`).
// 2. Left-hand assignment (`obj?.a = 1`) is a `SyntaxError`.
// 3. `delete obj?.a` IS valid and returns `true` without throwing if `obj` is
//    nullish.
// -----------------------------------------------------------------------------
const target = { a: 1, b: 2 };
const nullTarget = null;
console.log("Q5 delete target?.a:", delete target?.a, target); // true { b: 2 }
console.log("Q5 delete nullTarget?.a:", delete nullTarget?.a); // true

try {
  // Eval used only to demonstrate undeclared root ReferenceError safely
  eval("undeclaredObj?.prop");
} catch (err) {
  console.log("Q5 undeclared root:", err.name, "-", err.message);
}

// -----------------------------------------------------------------------------
// Q6: How do `?.` and `??` pair together in production code?
// Answer:
// - `?.` safely navigates nested paths (returning `undefined` on missing links),
//   and `??` supplies a fallback only when the result is `null` or `undefined`.
// -----------------------------------------------------------------------------
const settings = { ui: { animations: false } };
const animationsEnabled = settings?.ui?.animations ?? true;
const fontSize = settings?.ui?.fontSize ?? 14;
console.log("Q6 paired ?. and ??:", { animationsEnabled, fontSize }); // { animationsEnabled: false, fontSize: 14 }
