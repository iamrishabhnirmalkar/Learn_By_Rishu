/**
 * @Topic 1.43 Interview Rapid-Fire for Section 1
 * @Summary 14 high-frequency JavaScript Core Concepts rapid-fire questions,
 *   tricky output puzzles, concise explanations, and runnable verifications.
 */

console.log("=== 1.43 Interview Rapid-Fire for Section 1 ===");

// -----------------------------------------------------------------------------
// Q1: `var` inside a `for` loop with `setTimeout` vs `let` — what prints?
// Answer:
// - `var` is function-scoped (one shared `i` binding across iterations), so by
//   the time callbacks run, `i` is `3` -> prints `3, 3, 3`.
// - `let` is block-scoped (fresh `i` binding per iteration) -> prints `0, 1, 2`.
// -----------------------------------------------------------------------------
const varCaptured = [];
for (var i = 0; i < 3; i++) {
  varCaptured.push(() => i);
}
const letCaptured = [];
for (let j = 0; j < 3; j++) {
  letCaptured.push(() => j);
}
console.log("Q1 var closures:", varCaptured.map((fn) => fn())); // [3, 3, 3]
console.log("Q1 let closures:", letCaptured.map((fn) => fn())); // [0, 1, 2]

// -----------------------------------------------------------------------------
// Q2: What is `typeof null`, `typeof NaN`, `typeof []`, and `typeof (() => {})`?
// Answer:
// - `typeof null` === `"object"` (historic JS bug from 1995 type tags).
// - `typeof NaN` === `"number"` (Not-a-Number is still of numeric type!).
// - `typeof []` === `"object"` (use `Array.isArray()`).
// - `typeof (() => {})` === `"function"` (callable object subtype).
// -----------------------------------------------------------------------------
console.log("Q2 typeofs:", typeof null, typeof NaN, typeof [], typeof (() => {}));

// -----------------------------------------------------------------------------
// Q3: Tricky coercion: what are `[] == ![]`, `true + false`, and `"5" - 2` vs `"5" + 2`?
// Answer:
// - `[] == ![]` -> `true`! (`![]` is `false`; `[]` coerces to `""` -> `0`,
//   and `false` coerces to `0`, so `0 == 0` is `true`!).
// - `true + false` -> `1 + 0` = `1`.
// - `"5" - 2` -> `3` (`-` forces numeric coercion), while `"5" + 2` -> `"52"`
//   (`+` prefers string concatenation if either side is a string).
// -----------------------------------------------------------------------------
console.log("Q3 [] == ![]:", [] == ![]); // true
console.log("Q3 true + false:", true + false, "| '5'-2:", "5" - 2, "| '5'+2:", "5" + 2);

// -----------------------------------------------------------------------------
// Q4: What is the difference between `NaN === NaN`, `isNaN("abc")`, and
//     `Number.isNaN("abc")`?
// Answer:
// - `NaN === NaN` is `false` (only value in JS not equal to itself!).
// - Global `isNaN("abc")` coerces `"abc"` to `NaN` first -> `true` (misleading).
// - `Number.isNaN("abc")` checks WITHOUT coercion -> `false` (accurate!).
// -----------------------------------------------------------------------------
console.log("Q4 NaN===NaN:", NaN === NaN, "| isNaN('abc'):", isNaN("abc"), "| Number.isNaN('abc'):", Number.isNaN("abc"));

// -----------------------------------------------------------------------------
// Q5: What does the Temporal Dead Zone (TDZ) throw when accessing `let`/`const`
//     before initialization?
// Answer:
// - `let` and `const` ARE hoisted (the engine knows the binding exists in the
//   scope), but they remain uninitialized until their declaration line.
// - Accessing them in the TDZ throws a `ReferenceError` (NOT `undefined`).
// -----------------------------------------------------------------------------
try {
  // Shadowing outer `x` puts inner `x` in TDZ from block start
  let outerX = 10;
  {
    void outerX;
    let outerX = 20;
  }
} catch (err) {
  console.log("Q5 TDZ error:", err.name, "-", err.message);
}

// -----------------------------------------------------------------------------
// Q6: What is `this` inside an arrow function vs a regular method, and can
//     `.call()`/`.bind()` change an arrow function's `this`?
// Answer:
// - Regular function: `this` is dynamic, determined by HOW it is called.
// - Arrow function: `this` is LEXICAL (captured permanently from its enclosing
//   scope at creation time) — `.call()`, `.apply()`, and `.bind()` CANNOT override it!
// -----------------------------------------------------------------------------
const objThis = {
  val: 42,
  regular() {
    return this.val;
  },
  arrow: () => undefined, // Captures module-level `this` (no `val`)
};
const reboundArrow = objThis.arrow.bind({ val: 999 });
console.log("Q6 regular:", objThis.regular(), "| arrow bound:", reboundArrow()); // 42 | undefined

// -----------------------------------------------------------------------------
// Q7: Compare `call()`, `apply()`, and `bind()` in one line each.
// Answer:
// - `fn.call(ctx, a, b)` -> invokes immediately with comma-separated args.
// - `fn.apply(ctx, [a, b])` -> invokes immediately with an array of args.
// - `fn.bind(ctx, a)` -> returns a NEW permanently bound function for later.
// -----------------------------------------------------------------------------
function intro(greeting, punc) {
  return `${greeting}, ${this.name}${punc}`;
}
const ctx = { name: "Rishu" };
console.log("Q7 call/apply/bind:", intro.call(ctx, "Hi", "!"), "|", intro.apply(ctx, ["Hey", "."]), "|", intro.bind(ctx, "Yo")("?"));

// -----------------------------------------------------------------------------
// Q8: What is the difference between `??` and `||`, and what does `0 || 5` vs
//     `0 ?? 5` return?
// Answer:
// - `||` falls back on ANY falsy value (`0`, `""`, `false`, `NaN`, `null`, `undefined`).
// - `??` falls back ONLY on `null` or `undefined`.
// -----------------------------------------------------------------------------
console.log("Q8 0 || 5:", 0 || 5, "| 0 ?? 5:", 0 ?? 5); // 5 | 0

// -----------------------------------------------------------------------------
// Q9: How do you remove duplicates from an array in one line, and what about
//     an array of objects by `id`?
// Answer:
// - Primitives: `[...new Set(arr)]`.
// - Objects by key: `new Map(arr.map(item => [item.id, item])).values()`.
// -----------------------------------------------------------------------------
console.log("Q9 unique primitives:", [...new Set([1, 2, 2, 3, 1])]);
const dupObjs = [
  { id: 1, name: "A" },
  { id: 2, name: "B" },
  { id: 1, name: "A-dup" },
];
console.log("Q9 unique objects:", [...new Map(dupObjs.map((o) => [o.id, o])).values()]);

// -----------------------------------------------------------------------------
// Q10: What is `0.1 + 0.2 === 0.3`, and how do you compare floats safely?
// Answer:
// - `false`! IEEE-754 binary floating-point gives `0.30000000000000004`.
// - Compare with `Math.abs(a - b) < Number.EPSILON` (or work in integer cents).
// -----------------------------------------------------------------------------
console.log("Q10 0.1+0.2 === 0.3:", 0.1 + 0.2 === 0.3, "| epsilon check:", Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON);

// -----------------------------------------------------------------------------
// Q11: What does `[10, 2, 1].sort()` return, and why?
// Answer:
// - `[1, 10, 2]`! Without a comparator, `.sort()` converts elements to UTF-16
//   strings and sorts lexicographically (`"10" < "2"`). Also mutates in place!
// - Use `[...arr].sort((a, b) => a - b)` or `arr.toSorted((a, b) => a - b)`.
// -----------------------------------------------------------------------------
console.log("Q11 default sort:", [10, 2, 1].sort(), "| numeric toSorted:", [10, 2, 1].toSorted((a, b) => a - b));

// -----------------------------------------------------------------------------
// Q12: What is the difference between `Object.freeze()` and `const`?
// Answer:
// - `const` locks the variable binding (cannot reassign `x = ...`), while
//   properties of an object held by `const` CAN still be mutated.
// - `Object.freeze(obj)` locks the object's own top-level properties (shallow
//   immutability).
// -----------------------------------------------------------------------------
const cObj = Object.freeze({ a: 1 });
cObj.a = 2; // Ignored
console.log("Q12 frozen const:", cObj.a); // 1

// -----------------------------------------------------------------------------
// Q13: What does `[].every(fn)` return vs `[].some(fn)`?
// Answer:
// - `[].every(fn)` -> `true` (vacuous truth: no element failed).
// - `[].some(fn)` -> `false` (no element passed).
// -----------------------------------------------------------------------------
console.log("Q13 [].every / [].some:", [].every(() => false), [].some(() => true)); // true false

// -----------------------------------------------------------------------------
// Q14: What is the difference between `map()` + `filter()` vs `reduce()`, and
//      how does `slice()` differ from `splice()`?
// Answer:
// - `map()` transforms 1:1 into a new array; `filter()` subsets into a new
//   array; `reduce()` folds into any single value (object, number, array).
// - `slice(start, end)` is NON-MUTATING (returns shallow copy);
//   `splice(start, delCount, ...items)` MUTATES in place (returns deleted items).
// -----------------------------------------------------------------------------
const arr = [1, 2, 3, 4];
const totalEvenDoubled = arr.reduce((acc, n) => (n % 2 === 0 ? acc + n * 2 : acc), 0);
console.log("Q14 reduce even*2 sum:", totalEvenDoubled); // 12
console.log("Q14 slice(1,3):", arr.slice(1, 3), "| arr untouched:", arr);
