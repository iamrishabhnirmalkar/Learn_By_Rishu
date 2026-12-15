/**
 * ============================================================================
 * 1.36 slice() vs splice() — Complete Deep Explanation
 * ============================================================================
 *
 * `slice()` and `splice()` look almost identical on paper, yet one is a pure
 * read/extract method while the other mutates the array in place AND returns
 * something many developers don't expect (the removed items!).
 *
 * We will break this topic into 6 core concepts:
 *   1. Core Mental Model: `slice()` (Non-Mutating) vs `splice()` (Mutating)
 *   2. Index Rules, Negative Indices, Omitted Args & Clamping
 *   3. `splice()` CRUD Operations: Delete, Insert (`deleteCount=0`), & Replace
 *   4. Shallow Copy Behavior & Sparse Array Preservation
 *   5. ES2023 Immutable Alternative: `toSpliced()` (Return Value Difference!)
 *   6. `String.prototype.slice()` vs Why `String.prototype.splice` Doesn't Exist
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.36-slice-vs-splice.js
 */

// ============================================================================
// CONCEPT 1: Core Mental Model (`slice` vs `splice`)
// ============================================================================
// Memory Trick:
//   - "sLice"  -> Leaves the original array aLone (Non-mutating).
//   - "sPlice" -> Modifies the array in Place (Mutating!).
//
// Comparison Table:
//   +------------------+----------------------------+------------------------------+
//   | Feature          | `arr.slice(start, end)`    | `arr.splice(start, del, ...)`|
//   +------------------+----------------------------+------------------------------+
//   | Mutates `arr`?   | NO                         | YES (in place!)              |
//   | Return value     | NEW array of extracted elms| Array of REMOVED elements    |
//   | 2nd parameter    | `end` index (exclusive!)   | `deleteCount` (count!)       |
//   | Common use       | Subarray / shallow clone   | Insert / delete / replace    |
//   +------------------+----------------------------+------------------------------+

console.log("=== CONCEPT 1: Non-Mutating slice vs Mutating splice ===");
{
  const a = ["a", "b", "c", "d", "e"];
  const sliced = a.slice(1, 4); // indices 1, 2, 3 (4 is exclusive)
  console.log("slice(1, 4) :", sliced, "| original a:", a); // ['b','c','d'] | untouched

  const b = ["a", "b", "c", "d", "e"];
  const removed = b.splice(1, 2, "X", "Y"); // at index 1, delete 2, insert X, Y
  console.log("splice ret  :", removed, "| mutated b :", b); // ['b','c'] | ['a','X','Y','d','e']
}

// ============================================================================
// CONCEPT 2: Index Rules, Negative Indices, Omitted Args & Clamping
// ============================================================================
// In `slice(start = 0, end = arr.length)`:
//   - Negative index counts from the end (`-1` === `arr.length - 1`).
//   - `arr.slice()` with NO arguments clones the entire array (shallow copy).
//   - Out-of-bounds indices clamp cleanly to `[0, arr.length]` (never throws).
//   - If `start >= end` (after resolving negatives), returns `[]`.
//
// In `splice(start, deleteCount, ...items)`:
//   - If `deleteCount` is OMITTED (`arr.splice(2)`), it deletes EVERYTHING from
//     `start` to the end of the array!
//   - `arr.splice()` with NO arguments deletes nothing and returns `[]`.
//   - If `deleteCount <= 0`, nothing is deleted and `[]` is returned.

console.log("\n=== CONCEPT 2: Negative Indices & Omitted Arguments ===");
{
  const nums = [10, 20, 30, 40, 50];
  console.log("slice()       :", nums.slice()); // [10, 20, 30, 40, 50]
  console.log("slice(-2)     :", nums.slice(-2)); // [40, 50]
  console.log("slice(1, -1)  :", nums.slice(1, -1)); // [20, 30, 40]
  console.log("slice(4, 2)   :", nums.slice(4, 2)); // []

  const copy = nums.slice();
  const tailRemoved = copy.splice(-2); // omits deleteCount -> removes last 2!
  console.log("splice(-2) removed:", tailRemoved, "| remaining:", copy); // [40, 50] | [10, 20, 30]
}

// ============================================================================
// CONCEPT 3: `splice()` CRUD Operations (Insert, Delete, Replace)
// ============================================================================
// Because `splice(start, deleteCount, ...items)` combines removal and insertion:
//   1. Delete  : `arr.splice(idx, count)`
//   2. Insert  : `arr.splice(idx, 0, item1, item2)` (`deleteCount = 0`, returns `[]`)
//   3. Replace : `arr.splice(idx, 1, newItem)` (deletes 1, inserts 1 at `idx`)
//
// Pitfall when looping & splicing:
//   If you loop forward `for (let i = 0; i < arr.length; i++)` and call
//   `arr.splice(i, 1)`, the next element shifts left into index `i` and gets
//   SKIPPED by `i++`! Iterate BACKWARDS (`i--`) or use `.filter()` instead.

console.log("\n=== CONCEPT 3: splice() Insert, Replace, & Backward Loop ===");
{
  const steps = ["init", "deploy"];
  const insRet = steps.splice(1, 0, "build", "test");
  console.log("After insert :", steps, "| returned:", insRet);

  const repRet = steps.splice(2, 1, "e2e-test");
  console.log("After replace:", steps, "| replaced:", repRet);

  // Safe in-place removal of even numbers by iterating backwards
  const data = [1, 2, 4, 5, 6];
  for (let i = data.length - 1; i >= 0; i--) {
    if (data[i] % 2 === 0) data.splice(i, 1);
  }
  console.log("Removed evens safely:", data); // [1, 5]
}

// ============================================================================
// CONCEPT 4: Shallow Copy Behavior & Sparse Array Preservation
// ============================================================================
// - `arr.slice()` creates a SHALLOW copy: nested objects/arrays inside the
//   sliced array still reference the exact same objects in memory!
// - Both `slice()` and `splice()` preserve sparse array holes (`[1, , 3]`).

console.log("\n=== CONCEPT 4: Shallow Copy Trap in slice() ===");
{
  const team = [{ name: "Rishu" }, { name: "Alex" }];
  const subTeam = team.slice(0, 1);
  subTeam[0].name = "Updated";

  console.log("Original team[0] mutated:", team[0].name); // "Updated"!
}

// ============================================================================
// CONCEPT 5: ES2023 Immutable Alternative — `toSpliced()`
// ============================================================================
// `arr.toSpliced(start, deleteCount, ...items)` (ES2023) performs the exact
// same insertion/deletion logic WITHOUT mutating `arr`.
//
// CRUCIAL RETURN VALUE DIFFERENCE:
//   - `arr.splice(...)`    returns the REMOVED elements (and mutates `arr`).
//   - `arr.toSpliced(...)` returns the NEW MODIFIED ARRAY (original untouched!).

console.log("\n=== CONCEPT 5: ES2023 toSpliced() ===");
{
  const original = ["a", "b", "c", "d"];
  const modified = original.toSpliced(1, 2, "X");

  console.log("Original intact:", original); // ['a', 'b', 'c', 'd']
  console.log("toSpliced out  :", modified); // ['a', 'X', 'd']
}

// ============================================================================
// CONCEPT 6: `String.prototype.slice()` vs Why `String` Has No `splice()`
// ============================================================================
// - Strings DO have `.slice(start, end)` (supports negative indices cleanly;
//   prefer `.slice()` over `.substring()` which swaps args and clamps negatives to 0!).
// - Strings are IMMUTABLE primitives in JS, so `String.prototype.splice` does
//   NOT exist (`"".splice === undefined`).

console.log("\n=== CONCEPT 6: String.prototype.slice vs substring ===");
{
  const lang = "JavaScript";
  console.log("String slice(-6)    :", lang.slice(-6)); // "Script"
  console.log("String slice(4, -2) :", lang.slice(4, -2)); // "Scri"
  console.log("String substring(-6):", lang.substring(-6)); // "JavaScript" (treats -6 as 0!)
  console.log("typeof ''.splice    :", typeof "".splice); // "undefined"
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Building a safe pagination helper (`slice`) and an immutable playlist editor
// (`toSpliced`) vs an in-place queue trimmer (`splice`).
//
// Concept Summary Table:
//   +---------------------+----------+--------------------------+----------------+
//   | Method              | Mutates? | Returns                  | Strings Too?   |
//   +---------------------+----------+--------------------------+----------------+
//   | `slice(s, e)`       | No       | Extracted subarray/copy  | Yes            |
//   | `splice(s, del, ...)`| Yes     | Array of REMOVED items   | No             |
//   | `toSpliced(s,del,..)`| No      | NEW modified array       | No             |
//   +---------------------+----------+--------------------------+----------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function paginate(items, page = 1, pageSize = 3) {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }

  const playlist = ["Track 1", "Track 2", "Track 3", "Track 4", "Track 5"];
  console.log("Page 2 (size 2):", paginate(playlist, 2, 2)); // ['Track 3', 'Track 4']

  // Immutable edit: replace Track 2 with Bonus Track
  const v2 = playlist.toSpliced(1, 1, "Bonus Track");
  console.log("Immutable playlist v2:", v2);
  console.log("Original playlist v1 :", playlist);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Object & Array Methods      (See 1.32-object-and-array-methods.js)
//   2. Shallow vs Deep Copy        (See 1.31-shallow-copy-vs-deep-copy.js)
//   3. map, filter, reduce, find   (See 1.33-map-filter-reduce-find.js)
//   4. Rest & Spread Operators     (See 1.26-rest-and-spread-operators.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What are `res` and `arr` after:
//     `const arr = [1, 2, 3, 4]; const res = arr.splice(1, 2);`?
//     -> `res` is `[2, 3]` (removed items), `arr` is `[1, 4]`.
//
// Q2: What are `res` and `arr` after:
//     `const arr = [1, 2, 3, 4]; const res = arr.slice(1, 2);`?
//     -> `res` is `[2]` (index 1 up to 2 exclusive), `arr` is `[1, 2, 3, 4]`.
//
// Q3: What does `[10, 20, 30].splice(1)` return (no 2nd arg)?
//     -> `[20, 30]` (removes everything from index 1 to the end!).
//
// Q4: What does `[10, 20, 30].toSpliced(1, 1)` return?
//     -> `[10, 30]` (returns the NEW array, NOT `[20]`).
//
// Q5: How do you insert `"X"` at index `2` of `arr` without deleting anything?
//     -> `arr.splice(2, 0, "X")` (or immutable `arr.toSpliced(2, 0, "X")`).
//
// Q6 (Coding): Write an immutable `moveItem(arr, fromIdx, toIdx)` using
//     `toSpliced` (or `slice`) that moves an item without mutating `arr`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const a1 = [1, 2, 3, 4];
  console.log("Q1 splice:", a1.splice(1, 2), "| a1:", a1); // [2, 3] | [1, 4]

  const a2 = [1, 2, 3, 4];
  console.log("Q2 slice :", a2.slice(1, 2), "| a2:", a2); // [2] | [1, 2, 3, 4]

  console.log("Q4 toSpliced:", [10, 20, 30].toSpliced(1, 1)); // [10, 30]

  function moveItem(arr, fromIdx, toIdx) {
    const item = arr[fromIdx];
    return arr.toSpliced(fromIdx, 1).toSpliced(toIdx, 0, item);
  }
  const letters = ["A", "B", "C", "D"];
  console.log("Q6 moveItem(0 -> 2):", moveItem(letters, 0, 2), "| orig:", letters);
}
