/**
 * @Topic 1.35 some() vs every()
 * @Summary Short-circuiting boolean predicates, vacuous truth on empty arrays,
 *   sparse array behavior, and replacing `forEach` early-exit patterns.
 */

console.log("=== 1.35 some() vs every() ===");

// -----------------------------------------------------------------------------
// Q1: What is the difference between `Array.prototype.some()` and
//     `Array.prototype.every()`?
// Answer:
// - `some(fn)`: returns `true` if AT LEAST ONE element satisfies `fn` (logical OR).
//   Short-circuits immediately on the first truthy callback result.
// - `every(fn)`: returns `true` if ALL elements satisfy `fn` (logical AND).
//   Short-circuits immediately on the first falsy callback result.
// - Both return a boolean and do not mutate the array.
// -----------------------------------------------------------------------------
const nums = [2, 4, 7, 8];
console.log("Q1 some odd:", nums.some((n) => n % 2 !== 0)); // true
console.log("Q1 every even:", nums.every((n) => n % 2 === 0)); // false

// -----------------------------------------------------------------------------
// Q2: Classic Interview Trap — What do `[].some(fn)` and `[].every(fn)` return
//     on an EMPTY array?
// Answer:
// - `[].some(fn)` -> `false` (there is no element that passes the test).
// - `[].every(fn)` -> `true`! (Vacuous truth: no element failed the test, and
//   the callback is never even invoked!)
// - Guard against empty arrays before `.every()` if your business logic expects
//   at least one item (`arr.length > 0 && arr.every(...)`).
// -----------------------------------------------------------------------------
console.log("Q2 [].some(x => x > 0):", [].some((x) => x > 0)); // false
console.log("Q2 [].every(x => x > 0):", [].every((x) => x > 0)); // true (vacuous truth!)

// -----------------------------------------------------------------------------
// Q3: Prove that both `some()` and `every()` short-circuit.
// Answer:
// - `some()` stops calling the predicate at the first `true`.
// - `every()` stops calling the predicate at the first `false`.
// -----------------------------------------------------------------------------
let someChecks = 0;
[1, 5, 10, 20].some((n) => {
  someChecks++;
  return n >= 5;
});

let everyChecks = 0;
[2, 4, 5, 8].every((n) => {
  everyChecks++;
  return n % 2 === 0;
});

console.log("Q3 someChecks (stopped at 5):", someChecks); // 2
console.log("Q3 everyChecks (stopped at 5):", everyChecks); // 3

// -----------------------------------------------------------------------------
// Q4: How do `some()` and `every()` relate to De Morgan's Laws and `includes()`?
// Answer:
// - `!arr.some(fn)` === `arr.every(x => !fn(x))`
// - `!arr.every(fn)` === `arr.some(x => !fn(x))`
// - Unlike `includes()` (which uses SameValueZero equality for primitives/refs),
//   `some()` accepts a predicate so it can match objects by property!
// -----------------------------------------------------------------------------
const users = [
  { id: 1, active: true },
  { id: 2, active: false },
];
const hasInactive = users.some((u) => !u.active);
const allActive = users.every((u) => u.active);
console.log("Q4 hasInactive === !allActive:", hasInactive === !allActive); // true

// -----------------------------------------------------------------------------
// Q5: How do `some()` and `every()` handle sparse arrays?
// Answer:
// - Just like `map`/`filter`/`forEach`, both SKIP empty slots in sparse arrays!
// - Pitfall: `[1, , 3].every(x => x !== undefined)` returns `true` because the
//   empty slot at index 1 is never passed to the callback.
// -----------------------------------------------------------------------------
const sparse = [1, , 3];
let visitedCount = 0;
const res = sparse.every((x) => {
  visitedCount++;
  return typeof x === "number";
});
console.log("Q5 sparse every result:", res, "| visitedCount:", visitedCount); // true, 2
