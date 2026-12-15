/**
 * @Topic 1.27 Destructuring
 * @Summary Array and object destructuring, default values, renaming, nested
 *   extraction, parameter destructuring, and common interview edge cases.
 */

console.log("=== 1.27 Destructuring ===");

// -----------------------------------------------------------------------------
// Q1: What is destructuring in ES6, and how do Array vs Object destructuring
//     differ?
// Answer:
// - Destructuring unpacks values from arrays/iterables or properties from
//   objects into distinct variables.
// - Array destructuring matches by POSITION (works on any iterable: Set, String,
//   Map entries) and lets you skip elements with commas `[a, , c]`.
// - Object destructuring matches by PROPERTY NAME (order does not matter).
// -----------------------------------------------------------------------------
const [first, , third] = [10, 20, 30];
const { role, name } = { name: "Rishu", role: "Engineer", age: 26 };
console.log("Q1 array:", first, third, "| object:", name, role);

// -----------------------------------------------------------------------------
// Q2: When do default values trigger during destructuring? (Classic trap!)
// Answer:
// - Default values ONLY trigger when the extracted value is strictly `undefined`
//   (`=== undefined`).
// - `null`, `0`, `false`, and `""` do NOT trigger defaults!
// -----------------------------------------------------------------------------
const { a = 10, b = 20, c = 30 } = { a: undefined, b: null, c: 0 };
console.log("Q2 defaults:", { a, b, c }); // { a: 10, b: null, c: 0 }

// -----------------------------------------------------------------------------
// Q3: How do you rename variables, destructure nested structures, and use
//     computed property names?
// Answer:
// - Rename: `{ originalKey: localVarName }`.
// - Nested: `{ user: { address: { city } } }`.
// - Computed key: `{ [dynamicKey]: extractedValue }`.
// - Pitfall: `const { user: { city } } = data` creates ONLY `city`, NOT `user`!
// -----------------------------------------------------------------------------
const payload = {
  id: 7,
  profile: { handle: "@rishu", stats: { followers: 500 } },
};
const dynamicField = "id";

const {
  [dynamicField]: userId,
  profile: {
    handle: username,
    stats: { followers = 0 },
  },
} = payload;

console.log("Q3 extracted:", { userId, username, followers });

// -----------------------------------------------------------------------------
// Q4: What happens if you destructure `null` or `undefined`, and how do you
//     make function parameter destructuring safe when no argument is passed?
// Answer:
// - Destructuring `null` or `undefined` throws a `TypeError` because they cannot
//   be coerced to an object.
// - In function parameters, provide a default empty object `= {}` on the
//   parameter itself, plus defaults on individual fields:
//   `function fn({ host = "localhost", port = 3000 } = {}) {}`.
// -----------------------------------------------------------------------------
try {
  const { x } = null;
  console.log(x);
} catch (err) {
  console.log("Q4 destructuring null:", err.name, "-", err.message);
}

function connect({ host = "localhost", port = 8080 } = {}) {
  return `${host}:${port}`;
}
console.log("Q4 no args:", connect()); // "localhost:8080"
console.log("Q4 partial arg:", connect({ port: 5000 })); // "localhost:5000"

// -----------------------------------------------------------------------------
// Q5: What are common practical uses of destructuring (swapping, regex/split,
//     assignment without declaration)?
// Answer:
// - Variable swap without temp variable: `[x, y] = [y, x]`.
// - Reassigning existing variables with object destructuring MUST be wrapped in
//   parentheses `({ m, n } = obj)` so JS doesn't parse `{` as a block statement!
// -----------------------------------------------------------------------------
let x = "first";
let y = "second";
[x, y] = [y, x];
console.log("Q5 swapped:", x, y); // "second" "first"

let m, n;
({ m, n } = { m: 1, n: 2 }); // Parentheses required!
console.log("Q5 reassigned:", m, n);

const [protocol, domain] = "https://example.com".split("://");
console.log("Q5 split:", { protocol, domain });
