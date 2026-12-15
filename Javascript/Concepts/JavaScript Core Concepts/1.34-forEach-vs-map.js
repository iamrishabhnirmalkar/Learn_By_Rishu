/**
 * @Topic 1.34 forEach() vs map()
 * @Summary Key differences in return value, chainability, immutability intent,
 *   early termination (`break`/`return`), and async/await pitfalls.
 */

console.log("=== 1.34 forEach() vs map() ===");

// -----------------------------------------------------------------------------
// Q1: What are the primary differences between `forEach()` and `map()`?
// Answer:
// 1. Return value: `forEach()` ALWAYS returns `undefined`; `map()` returns a NEW
//    array of the same length containing transformed elements.
// 2. Chainability: `map()` can be chained (`.map().filter().reduce()`);
//    `forEach()` cannot.
// 3. Intent: Use `forEach()` for side effects (logging, mutating external
//    state/DOM); use `map()` for pure data transformation.
// -----------------------------------------------------------------------------
const numbers = [1, 2, 3];
const forEachReturn = numbers.forEach((n) => n * 2);
const mapReturn = numbers.map((n) => n * 2);

console.log("Q1 forEach return:", forEachReturn); // undefined
console.log("Q1 map return:", mapReturn); // [2, 4, 6]
console.log("Q1 original unchanged:", numbers); // [1, 2, 3]

// -----------------------------------------------------------------------------
// Q2: Can you `break` or `continue` inside `forEach()` or `map()`?
// Answer:
// - `break` and `continue` statements are ILLEGAL inside callbacks (SyntaxError).
// - `return` inside the callback only exits the current callback invocation
//   (acts like `continue`), NOT the outer loop!
// - To actually stop early, use `for...of`, `for`, `.some()`, `.every()`, or `.find()`.
// -----------------------------------------------------------------------------
const visited = [];
[10, 20, 30, 40].forEach((n) => {
  if (n === 20) return; // acts like `continue`, NOT `break`!
  visited.push(n);
});
console.log("Q2 return inside forEach:", visited); // [10, 30, 40]

const stoppedEarly = [];
for (const n of [10, 20, 30, 40]) {
  if (n === 30) break;
  stoppedEarly.push(n);
}
console.log("Q2 for...of with break:", stoppedEarly); // [10, 20]

// -----------------------------------------------------------------------------
// Q3: Does `forEach()` or `map()` wait for `async/await` callbacks?
// Answer:
// - NO! Neither `forEach` nor `map` awaits promises returned by an `async`
//   callback.
// - `forEach(async ...)` fires all callbacks synchronously and returns `undefined`
//   immediately (tasks run concurrently with no easy way to await them).
// - `map(async ...)` returns an array of Promises, which you CAN await using
//   `await Promise.all(arr.map(async ...))`.
// - For sequential async iteration, use `for...of` with `await`.
// -----------------------------------------------------------------------------
const delay = (ms, val) => new Promise((res) => setTimeout(() => res(val), ms));

async function demoAsync() {
  const inputs = [1, 2, 3];
  const results = await Promise.all(inputs.map(async (n) => delay(10, n * 10)));
  console.log("Q3 Promise.all with map:", results); // [10, 20, 30]
}
demoAsync();

// -----------------------------------------------------------------------------
// Q4: What happens if you mutate the array (push/pop) DURING `forEach()` or
//     `map()`?
// Answer:
// - The range of indices is determined BEFORE the first callback runs (based on
//   the initial `length`). Elements pushed during iteration are NOT visited.
// - Sparse holes (`[1, , 3]`) are skipped by both `forEach` and `map` (though
//   `map` preserves the hole in the output array).
// -----------------------------------------------------------------------------
const growing = [1, 2];
const seen = [];
growing.forEach((item) => {
  seen.push(item);
  if (item === 1) growing.push(99);
});
console.log("Q4 visited:", seen, "| growing after:", growing); // [1, 2] | [1, 2, 99]

const sparse = [1, , 3];
console.log("Q4 sparse map:", sparse.map((x) => x * 2)); // [2, <1 empty item>, 6]

// -----------------------------------------------------------------------------
// Q5: When is `map()` an anti-pattern?
// Answer:
// - Using `arr.map(x => doSideEffect(x))` and discarding the returned array
//   allocates a wasted array of `undefined`s and misleads readers. Use `forEach`
//   or `for...of` when you don't need the mapped array.
// -----------------------------------------------------------------------------
const log = [];
[1, 2].forEach((n) => log.push(`item-${n}`));
console.log("Q5 proper side-effect collection:", log);
