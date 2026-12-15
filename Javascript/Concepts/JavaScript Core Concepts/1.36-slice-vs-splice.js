/**
 * @Topic 1.36 slice() vs splice()
 * @Summary Non-mutating extraction (`slice`) vs in-place mutation (`splice`),
 *   return values, negative indices, and ES2023 immutable `toSpliced()`.
 */

console.log("=== 1.36 slice() vs splice() ===");

// -----------------------------------------------------------------------------
// Q1: What is the core difference between `slice()` and `splice()`?
// Answer:
// - `arr.slice(start, end)`: NON-MUTATING. Returns a shallow copy of elements
//   from `start` up to (but NOT including) `end`. Original array is untouched.
// - `arr.splice(start, deleteCount, ...items)`: MUTATING! Removes/replaces/adds
//   elements IN PLACE and returns an array of the REMOVED elements.
// - Memory trick: "sLice" = Leaves original alone; "sPlice" = Modifies in Place.
// -----------------------------------------------------------------------------
const a = ["a", "b", "c", "d", "e"];
const sliced = a.slice(1, 4);
console.log("Q1 slice(1,4):", sliced, "| original a:", a); // ['b','c','d'] | ['a','b','c','d','e']

const b = ["a", "b", "c", "d", "e"];
const spliced = b.splice(1, 2, "X", "Y");
console.log("Q1 splice removed:", spliced, "| mutated b:", b); // ['b','c'] | ['a','X','Y','d','e']

// -----------------------------------------------------------------------------
// Q2: How do negative indices and omitted arguments work in `slice()` vs
//     `splice()`?
// Answer:
// - `arr.slice()` with no arguments creates a shallow clone of the whole array.
// - `arr.slice(-2)` returns the last 2 elements; `arr.slice(1, -1)` drops the
//   first and last elements.
// - `arr.splice(-2, 1)` starts 2 elements from the end and removes 1 element.
// - `arr.splice(2)` with NO `deleteCount` removes everything from index 2 onward!
// -----------------------------------------------------------------------------
const nums = [10, 20, 30, 40, 50];
console.log("Q2 slice(-2):", nums.slice(-2)); // [40, 50]
console.log("Q2 slice(1, -1):", nums.slice(1, -1)); // [20, 30, 40]

const copy = nums.slice();
const tailRemoved = copy.splice(-2); // omits deleteCount -> removes to the end
console.log("Q2 splice(-2) removed:", tailRemoved, "| remaining:", copy); // [40, 50] | [10, 20, 30]

// -----------------------------------------------------------------------------
// Q3: How can you insert elements at a specific index without deleting any
//     elements using `splice()`?
// Answer:
// - Pass `deleteCount = 0`: `arr.splice(index, 0, newItem1, newItem2)`.
// - Returns `[]` (empty array, since nothing was deleted).
// -----------------------------------------------------------------------------
const list = ["first", "third"];
const removed = list.splice(1, 0, "second");
console.log("Q3 insert with deleteCount=0:", list, "| returned:", removed); // ['first','second','third'] | []

// -----------------------------------------------------------------------------
// Q4: What is the modern immutable alternative to `splice()`?
// Answer:
// - ES2023 `arr.toSpliced(start, deleteCount, ...items)` behaves like `splice()`
//   EXCEPT it does NOT mutate `arr` and returns the NEW modified array (note:
//   `toSpliced` returns the new array, NOT the deleted items!).
// -----------------------------------------------------------------------------
const original = [1, 2, 3, 4];
const withoutTwo = original.toSpliced(1, 1, 99);
console.log("Q4 original intact:", original); // [1, 2, 3, 4]
console.log("Q4 toSpliced result:", withoutTwo); // [1, 99, 3, 4]

// -----------------------------------------------------------------------------
// Q5: Does `String.prototype.slice()` exist, and does `String` have `splice()`?
// Answer:
// - Strings have `.slice(start, end)` (returns a substring, supports negative
//   indices).
// - Strings are IMMUTABLE primitives, so `String.prototype.splice` does NOT exist!
// -----------------------------------------------------------------------------
console.log("Q5 string slice(-6):", "JavaScript".slice(-6)); // "Script"
console.log("Q5 typeof ''.splice:", typeof "".splice); // "undefined"
