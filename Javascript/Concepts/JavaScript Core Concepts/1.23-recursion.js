/**
 * @Topic 1.23 Recursion
 * @Summary Base case vs recursive case, call stack limits, tail recursion,
 *   memoization, and common tree/object/array recursion interview problems.
 */

console.log("=== 1.23 Recursion ===");

// -----------------------------------------------------------------------------
// Q1: What are the two essential parts of a recursive function, and what happens
//     if the base case is missing?
// Answer:
// - Base case: the terminating condition that stops further recursive calls.
// - Recursive case: the step that breaks the problem into a smaller subproblem
//   and calls the function itself.
// - Without a reachable base case, each call pushes a new execution frame onto
//   the Call Stack until the engine hits its limit and throws a RangeError
//   ("Maximum call stack size exceeded").
// -----------------------------------------------------------------------------
function factorial(n) {
  if (n < 0) throw new RangeError("Negative numbers are not supported");
  if (n <= 1) return 1; // Base case
  return n * factorial(n - 1); // Recursive case
}

console.log("Q1 factorial(5):", factorial(5)); // 120

try {
  function infinite(n) {
    return infinite(n + 1);
  }
  infinite(1);
} catch (err) {
  console.log("Q1 stack overflow caught:", err.name, "-", err.message);
}

// -----------------------------------------------------------------------------
// Q2: Why is naive recursion slow for problems like Fibonacci, and how does
//     memoization fix it?
// Answer:
// - Naive Fibonacci recomputes the same subproblems exponentially many times
//   -> O(2^n) time complexity, O(n) stack space.
// - Memoization caches previously computed results by input key, reducing
//   time complexity to O(n) while using O(n) space for cache + stack.
// -----------------------------------------------------------------------------
let naiveCalls = 0;
function fibNaive(n) {
  naiveCalls++;
  if (n <= 1) return n;
  return fibNaive(n - 1) + fibNaive(n - 2);
}

let memoCalls = 0;
function fibMemo(n, cache = {}) {
  memoCalls++;
  if (n in cache) return cache[n];
  if (n <= 1) return n;
  cache[n] = fibMemo(n - 1, cache) + fibMemo(n - 2, cache);
  return cache[n];
}

console.log("Q2 fibNaive(10):", fibNaive(10), "calls:", naiveCalls); // 55, 177 calls
console.log("Q2 fibMemo(10):", fibMemo(10), "calls:", memoCalls); // 55, 19 calls

// -----------------------------------------------------------------------------
// Q3: What is Tail Call Optimization (TCO), and does JavaScript support it?
// Answer:
// - A tail call occurs when the recursive call is the very last operation in
//   a function (nothing left to multiply/add after it returns).
// - In theory, ES6 specified Proper Tail Calls (PTC) in strict mode so the
//   engine reuses the current stack frame (O(1) stack space).
// - In practice, V8 (Node/Chrome) and SpiderMonkey (Firefox) do NOT implement
//   PTC; only Safari's JavaScriptCore does. For deep recursion in JS, convert
//   to an explicit loop or use a trampoline function.
// -----------------------------------------------------------------------------
function factorialTail(n, acc = 1) {
  if (n <= 1) return acc;
  return factorialTail(n - 1, n * acc); // Tail position, yet grows stack in V8
}

// Trampoline avoids stack overflow for arbitrarily deep tail-recursive steps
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
  if (n === 0) return acc;
  return () => step(n - 1, acc + n);
});

console.log("Q3 factorialTail(6):", factorialTail(6));
console.log("Q3 trampolined sumTo(50000):", sumTo(50000));

// -----------------------------------------------------------------------------
// Q4: How do you flatten a deeply nested array using recursion (implementing
//     Array.prototype.flat behavior)?
// Answer:
// - Iterate through elements; if an element is an array and depth > 0,
//   recursively flatten it with depth - 1 and append the results.
// -----------------------------------------------------------------------------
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
console.log("Q4 depth=1:", flattenArray(nested, 1)); // [1, 2, [3, [4, 5]], 6]
console.log("Q4 depth=Infinity:", flattenArray(nested)); // [1, 2, 3, 4, 5, 6]

// -----------------------------------------------------------------------------
// Q5: How do you traverse or clone a nested plain object recursively (e.g.,
//     converting nested keys to dot-notation)?
// Answer:
// - Check if each property value is a non-null plain object (and not an Array);
//   if so, recurse with the updated prefix; otherwise assign the leaf value.
// -----------------------------------------------------------------------------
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
console.log("Q5 flattenObject:", flattenObject(user));

// -----------------------------------------------------------------------------
// Q6: Recursion vs Iteration — when should you prefer each in interviews?
// Answer:
// - Prefer recursion when the data structure itself is recursive (DOM/AST trees,
//   file directories, JSON graphs, backtracking/DFS) because it is cleaner.
// - Prefer iteration for linear problems (arrays, counters) or unknown/very
//   large depth (> ~10,000 frames) to avoid stack overflow and frame overhead.
// -----------------------------------------------------------------------------
const tree = {
  value: 10,
  left: { value: 5, left: { value: 2, left: null, right: null }, right: null },
  right: { value: 15, left: null, right: { value: 20, left: null, right: null } },
};

function sumTree(node) {
  if (!node) return 0;
  return node.value + sumTree(node.left) + sumTree(node.right);
}

console.log("Q6 sumTree:", sumTree(tree)); // 52
