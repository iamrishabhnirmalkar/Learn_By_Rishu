/**
 * ============================================================================
 * 1.23 Recursion — Complete Deep Explanation
 * ============================================================================
 *
 * Recursion is when a function solves a problem by calling itself on smaller
 * subproblems. Mastering recursion requires understanding what happens inside
 * the Call Stack, why naive recursion blows up time/memory, and how to handle
 * deep structures safely in JavaScript.
 *
 * We will break this topic into 6 core concepts:
 *   1. Anatomy of Recursion: Base Case, Recursive Case & Call Stack Unwinding
 *   2. Stack Overflow (`RangeError`) & Why Missing Base Cases Crash
 *   3. Overlapping Subproblems & Memoization (`O(2^n)` -> `O(n)`)
 *   4. Tail Call Optimization (TCO) Reality in JS Engines + Trampolines
 *   5. Real-World Recursion: Flattening Arrays, Nested Objects & Trees
 *   6. Recursion vs Iteration (Decision Framework & Trade-offs)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.23-recursion.js
 */

// ============================================================================
// CONCEPT 1: Anatomy of Recursion & Call Stack Unwinding
// ============================================================================
// Every valid recursive function has TWO essential parts:
//   1. Base Case: The stopping condition that returns directly WITHOUT making
//      another recursive call.
//   2. Recursive Case: Breaks the problem into a **strictly smaller** subproblem
//      moving toward the base case, and calls itself.
//
// Call Stack Trace for `factorial(4)`:
//
//   Pushing Frames (Winding Up)          Popping Frames (Unwinding)
//   +-----------------------+            +-----------------------+
//   | factorial(4) -> 4 * ? |            | factorial(1) returns 1|
//   | factorial(3) -> 3 * ? |            | factorial(2) -> 2 * 1 = 2
//   | factorial(2) -> 2 * ? |            | factorial(3) -> 3 * 2 = 6
//   | factorial(1) -> 1     | (BASE!)    | factorial(4) -> 4 * 6 = 24
//   +-----------------------+            +-----------------------+
//
// Notice: Each recursive call creates its OWN Function Execution Context with
// its own local parameters until it returns!

console.log("=== CONCEPT 1: Base Case & Call Stack Unwinding ===");
{
  function factorial(n) {
    if (n < 0) throw new RangeError("Negative numbers not supported");
    if (n <= 1) return 1; // Base case
    return n * factorial(n - 1); // Recursive case (smaller subproblem)
  }

  console.log("factorial(5):", factorial(5)); // 120
}

// ============================================================================
// CONCEPT 2: Stack Overflow (`RangeError`) & Guarding Inputs
// ============================================================================
// What happens if the base case is missing OR unreachable (e.g., calling
// `factorial(-1)` without the `n < 0` guard)?
//   - Every call pushes a new stack frame onto the JS engine's Call Stack.
//   - The Call Stack has a finite size (typically ~10,000–15,000 frames in V8/Node,
//     depending on local variables per frame).
//   - When exceeded, the engine throws:
//       `RangeError: Maximum call stack size exceeded`
//
// Always validate boundary inputs (negative numbers, cycles in graphs) before
// recursing!

console.log("\n=== CONCEPT 2: Stack Overflow Detection ===");
{
  function infinite(n) {
    return infinite(n + 1);
  }

  try {
    infinite(1);
  } catch (err) {
    console.log("Stack overflow caught:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 3: Overlapping Subproblems & Memoization (`O(2^n)` -> `O(n)`)
// ============================================================================
// Naive recursion can be catastrophically slow when it recomputes the same
// subproblems over and over!
//
// Recursion Tree for `fibNaive(5)`:
//                 fib(5)
//               /        \
//           fib(4)       fib(3)      <-- fib(3) computed TWICE!
//           /    \       /    \
//       fib(3) fib(2) fib(2) fib(1)  <-- fib(2) computed THREE times!
//
//   - `fibNaive(n)` has exponential **O(2^n)** time complexity!
//     For `n = 10`, it already makes **177** calls; for `n = 45`, billions!
//   - **Memoization** stores computed `(n -> value)` in a cache (`Map` or
//     object), turning repeated branches into O(1) lookups -> **O(n)** time!

console.log("\n=== CONCEPT 3: Naive Recursion vs Memoized Recursion ===");
{
  let naiveCalls = 0;
  function fibNaive(n) {
    naiveCalls += 1;
    if (n <= 1) return n;
    return fibNaive(n - 1) + fibNaive(n - 2);
  }

  let memoCalls = 0;
  function fibMemo(n, cache = new Map()) {
    memoCalls += 1;
    if (cache.has(n)) return cache.get(n);
    if (n <= 1) return n;
    const ans = fibMemo(n - 1, cache) + fibMemo(n - 2, cache);
    cache.set(n, ans);
    return ans;
  }

  console.log("fibNaive(10):", fibNaive(10), "| calls:", naiveCalls); // 55 | 177 calls
  console.log("fibMemo(10) :", fibMemo(10), "| calls:", memoCalls); // 55 | 19 calls
}

// ============================================================================
// CONCEPT 4: Tail Call Optimization (TCO) in JS & Trampolines
// ============================================================================
// What is a Tail Call?
//   A recursive call is in **tail position** if it is the VERY LAST operation
//   performed before returning — nothing remains to multiply, add, or wrap!
//     - NOT tail call: `return n * factorial(n - 1);` (must multiply after return)
//     - Tail call:     `return factorialTail(n - 1, n * acc);`
//
// Engine Reality Check (Important Interview Nuance!):
//   - ES6 (ES2015) specified **Proper Tail Calls (PTC)** in `"use strict"` mode
//     so engines could reuse the current stack frame (O(1) stack space).
//   - HOWEVER, V8 (Chrome & Node.js) and SpiderMonkey (Firefox) do **NOT**
//     implement PTC (due to stack trace debugging & tooling concerns). Only
//     Safari's JavaScriptCore implements it.
//   - Therefore, deep tail recursion STILL overflows the stack in Node.js!
//
// Workarounds for Arbitrary Depth in JS:
//   1. Convert to an explicit `while`/`for` loop.
//   2. Use a **Trampoline**: return a thunk `() => step(...)` instead of calling
//      directly, and let a loop unwrap thunks in O(1) stack space!

console.log("\n=== CONCEPT 4: Tail Recursion & Trampoline Pattern ===");
{
  function factorialTail(n, acc = 1) {
    if (n <= 1) return acc;
    return factorialTail(n - 1, n * acc);
  }

  function trampoline(fn) {
    return function (...args) {
      let result = fn(...args);
      while (typeof result === "function") {
        result = result();
      }
      return result;
    };
  }

  const sumTo = trampoline(function step(n, acc = 0) {
    if (n <= 0) return acc;
    return () => step(n - 1, acc + n); // Returns thunk instead of growing stack!
  });

  console.log("factorialTail(6)        :", factorialTail(6)); // 720
  console.log("trampolined sumTo(50000):", sumTo(50000)); // 1250025000 (no stack overflow!)
}

// ============================================================================
// CONCEPT 5: Essential Recursive Patterns (Arrays, Objects, Trees)
// ============================================================================
// Recursion shines when data is naturally **self-similar** (nested arbitrarily):
//   1. Deep Array Flattening (custom `Array.prototype.flat(depth)`)
//   2. Nested Plain Object Flattening (converting to dot-notation keys)
//   3. Tree / DOM / AST Traversal (DFS summing, searching, transforming)
//
// Key Guard for Object Recursion:
//   Always check `value !== null && typeof value === "object" && !Array.isArray(value)`
//   because `typeof null === "object"` in JavaScript!

console.log("\n=== CONCEPT 5: Array, Object, and Tree Recursion ===");
{
  // 1. Custom flattenArray with depth support
  function flattenArray(arr, depth = Infinity) {
    const result = [];
    for (const item of arr) {
      if (Array.isArray(item) && depth > 0) {
        result.push(...flattenArray(item, depth - 1));
      } else {
        result.push(item);
      }
    }
    return result;
  }

  const nested = [1, [2, [3, [4, 5]]], 6];
  console.log("flatten depth=1       :", flattenArray(nested, 1));
  console.log("flatten depth=Infinity:", flattenArray(nested));

  // 2. Flatten nested plain object into dot-notation paths
  function flattenObject(obj, prefix = "", out = {}) {
    for (const [key, value] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        flattenObject(value, path, out);
      } else {
        out[path] = value;
      }
    }
    return out;
  }

  const user = {
    id: 1,
    profile: { name: "Rishu", address: { city: "Bengaluru", pin: 560001 } },
    tags: ["js", "node"],
  };
  console.log("flattenObject:", flattenObject(user));

  // 3. Binary Tree sum (DFS)
  const tree = {
    value: 10,
    left: { value: 5, left: { value: 2, left: null, right: null }, right: null },
    right: { value: 15, left: null, right: { value: 20, left: null, right: null } },
  };
  function sumTree(node) {
    if (!node) return 0;
    return node.value + sumTree(node.left) + sumTree(node.right);
  }
  console.log("sumTree:", sumTree(tree)); // 52
}

// ============================================================================
// CONCEPT 6: Recursion vs Iteration — Engineering Trade-offs
// ============================================================================
//   +-------------------------+--------------------+------------------------+
//   | Dimension               | Recursion          | Iteration (Loops/Stack)|
//   +-------------------------+--------------------+------------------------+
//   | Readability on trees/   | Very clean &       | Requires manual explicit|
//   | graphs / AST / JSON     | declarative        | stack/queue management |
//   | Memory / Stack overhead | O(depth) stack     | O(1) for linear loops  |
//   |                         | frames             |                        |
//   | Risk of stack overflow  | Yes if depth>~10k  | Safe for millions      |
//   | Performance in JS       | Function call cost | Usually faster         |
//   +-------------------------+--------------------+------------------------+
//
// Rule of Thumb:
//   - Linear traversal (arrays, counters, linked lists of unknown length) -> Loop!
//   - Hierarchical / branching data (JSON, file trees, DOM, DFS) -> Recursion!

console.log("\n=== CONCEPT 6: Iterative Equivalent for Linear Problems ===");
{
  function factorialIterative(n) {
    let result = 1;
    for (let i = 2; i <= n; i++) {
      result *= i;
    }
    return result;
  }
  console.log("factorialIterative(5):", factorialIterative(5)); // 120
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's write a recursive `deepCloneWithCycleCheck(value, seen)` utility that
// handles primitives, arrays, nested objects, AND guards against circular
// references using a `WeakMap` (preventing infinite recursion stack overflow!).
//
// Concept Summary Table:
//   +---------------------------+-------------------------------------------+
//   | Recursion Building Block  | Role in `deepClone`                       |
//   +---------------------------+-------------------------------------------+
//   | Base case                 | Primitives, null, functions return directly|
//   | Cycle guard (`WeakMap`)   | Stops infinite recursion on circular refs |
//   | Recursive case (Array)    | Clones every element recursively          |
//   | Recursive case (Object)   | Clones every own enumerable key-value     |
//   +---------------------------+-------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together (Cycle-Safe Deep Clone) ===");
{
  function deepClone(value, seen = new WeakMap()) {
    // Base case: primitives & functions
    if (value === null || typeof value !== "object") {
      return value;
    }
    // Cycle guard: return already-allocated clone if visited
    if (seen.has(value)) {
      return seen.get(value);
    }

    const clone = Array.isArray(value) ? [] : {};
    seen.set(value, clone);

    for (const key of Object.keys(value)) {
      clone[key] = deepClone(value[key], seen);
    }
    return clone;
  }

  const original = { name: "Node", children: [{ id: 1 }] };
  original.self = original; // Circular reference!

  const copied = deepClone(original);
  copied.children[0].id = 999;

  console.log("original.children[0].id:", original.children[0].id); // 1 (untouched!)
  console.log("copied.children[0].id  :", copied.children[0].id); // 999
  console.log("Cycle preserved safely?:", copied.self === copied && copied !== original); // true
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Call Stack & Execution Context -> See 1.01-javascript-fundamentals.js
//   2. Closures & Memoization         -> See 1.13-closures.js
//   3. Shallow Copy vs Deep Copy      -> See 1.31-shallow-copy-vs-deep-copy.js
//   4. Named Function Expressions     -> See 1.18-anonymous-functions.js
//   5. Currying (Infinite Currying)   -> See 1.24-currying.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What error does JS throw when recursion exceeds the Call Stack limit?
//     -> `RangeError: Maximum call stack size exceeded`.
//
// Q2: Why does `fibNaive(40)` take seconds while `fibMemo(40)` is instant?
//     -> `fibNaive` recomputes overlapping subtrees (`O(2^n)`), whereas memoization
//        caches each `n` once (`O(n)`).
//
// Q3: Does V8 (Node.js / Chrome) optimize tail-recursive functions to O(1) stack?
//     -> NO! Only Safari (JavaScriptCore) implements ES6 Proper Tail Calls.
//        Use a loop or trampoline for deep recursion in Node/Chrome.
//
// Q4: What does `function f(n) { if (n === 0) return 0; return n + f(n - 1); }`
//     do if called as `f(-1)`?
//     -> Infinite recursion -> `RangeError: Maximum call stack size exceeded`!
//
// Q5: Why check `val !== null && typeof val === "object"` before recursing into
//     object properties?
//     -> Because `typeof null === "object"`, and `Object.entries(null)` throws `TypeError`.
//
// Q6 (Coding): Write a recursive `countAllLeaves(node)` function for a file-system
//     tree where folders have `{ name, children: [...] }` and files have `{ name }`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const fsTree = {
    name: "root",
    children: [
      { name: "README.md" },
      {
        name: "src",
        children: [{ name: "index.js" }, { name: "utils.js" }],
      },
    ],
  };

  function countAllLeaves(node) {
    if (!node.children) return 1; // Base case: leaf file
    return node.children.reduce((total, child) => total + countAllLeaves(child), 0);
  }

  console.log("Q6 total files (leaves):", countAllLeaves(fsTree)); // 3
}
