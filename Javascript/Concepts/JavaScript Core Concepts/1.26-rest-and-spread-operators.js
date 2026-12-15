/**
 * @Topic 1.26 Rest and Spread Operators
 * @Summary Both use `...` syntax but perform opposite roles: rest collects
 *   remaining items into an array/object, while spread expands iterables/objects.
 */

console.log("=== 1.26 Rest and Spread Operators ===");

// -----------------------------------------------------------------------------
// Q1: What is the difference between the Rest operator and the Spread operator?
// Answer:
// - Rest (`...rest`): PACKS multiple remaining elements/properties into a single
//   array or object. Used on the RECEIVING side (function parameters,
//   destructuring patterns).
// - Spread (`...source`): UNPACKS an iterable or object properties into
//   individual elements/entries. Used on the SENDING/CONSTRUCTING side
//   (function calls, array literals, object literals).
// -----------------------------------------------------------------------------
function collect(first, ...rest) {
  return { first, rest };
}
const nums = [10, 20, 30, 40];
console.log("Q1 rest & spread:", collect(...nums)); // { first: 10, rest: [20, 30, 40] }

// -----------------------------------------------------------------------------
// Q2: What are the syntax rules and pitfalls for the Rest parameter?
// Answer:
// 1. A function can have at most ONE rest parameter, and it MUST be the last
//    parameter (`function f(...a, b)` is a SyntaxError).
// 2. Unlike the legacy `arguments` object, a rest parameter is a real Array
//    (supports `.map`, `.reduce`), works inside arrow functions, and only
//    holds arguments not already bound to earlier parameters.
// 3. `fn.length` does NOT count the rest parameter (or parameters after defaults).
// -----------------------------------------------------------------------------
const sumAll = (multiplier, ...values) =>
  values.reduce((sum, v) => sum + v, 0) * multiplier;

console.log("Q2 sumAll(2, 1, 2, 3):", sumAll(2, 1, 2, 3)); // 12
console.log("Q2 sumAll.length:", sumAll.length); // 1 (excludes ...values)

// -----------------------------------------------------------------------------
// Q3: How does Object Spread differ from Array Spread?
// Answer:
// - Array spread `[...iterable]` works on ANY iterable (Arrays, Strings, Sets,
//   Maps, Generators) and relies on `[Symbol.iterator]`. Spreading a plain
//   non-iterable object in `[...obj]` throws a TypeError!
// - Object spread `{ ...obj }` copies enumerable OWN properties (including
//   Symbols) and relies on property enumeration, NOT the iterator protocol.
//   Spreading `null` or `undefined` in `{ ...null }` is safely ignored (no-op).
// -----------------------------------------------------------------------------
console.log("Q3 string spread:", [..."JS"]); // ['J', 'S']
console.log("Q3 unique via Set spread:", [...new Set([1, 2, 2, 3])]); // [1, 2, 3]
console.log("Q3 object spread with null:", { a: 1, ...null, ...undefined, b: 2 });

try {
  const broken = [...{ a: 1 }];
  console.log(broken);
} catch (err) {
  console.log("Q3 spreading plain object into array:", err.name, "-", err.message);
}

// -----------------------------------------------------------------------------
// Q4: What happens with property order and shallow copying in `{ ...obj }`?
// Answer:
// - Later properties overwrite earlier ones with the same key.
// - Object spread creates a SHALLOW copy: nested objects still share references!
// - Also note: `Object.assign(target, src)` triggers setters on `target`,
//   whereas `{ ...src }` uses DefineOwnProperty semantics (does not invoke
//   setters on Object.prototype).
// -----------------------------------------------------------------------------
const defaults = { theme: "light", retries: 3, meta: { version: 1 } };
const overrides = { theme: "dark" };
const config = { ...defaults, ...overrides };

config.meta.version = 2; // Mutates nested reference shared with `defaults`!
console.log("Q4 config:", config);
console.log("Q4 defaults.meta.version (mutated!):", defaults.meta.version); // 2

// -----------------------------------------------------------------------------
// Q5: How does Rest work in Array and Object destructuring?
// Answer:
// - In `[a, ...tail] = arr`, `tail` is a shallow array of remaining elements.
// - In `{ password, ...safeUser } = user`, `safeUser` contains all remaining
//   enumerable own properties — very common for omitting fields cleanly.
// -----------------------------------------------------------------------------
const account = { id: 101, name: "Rishu", password: "secret", role: "admin" };
const { password, ...publicProfile } = account;
console.log("Q5 omitted password:", publicProfile); // { id: 101, name: 'Rishu', role: 'admin' }
