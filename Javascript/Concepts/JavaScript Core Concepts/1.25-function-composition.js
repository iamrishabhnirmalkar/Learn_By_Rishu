/**
 * @Topic 1.25 Function Composition
 * @Summary Combining pure functions with compose() (right-to-left) and pipe()
 *   (left-to-right), handling unary/n-ary steps and async pipelines.
 */

console.log("=== 1.25 Function Composition ===");

// -----------------------------------------------------------------------------
// Q1: What is function composition in JavaScript?
// Answer:
// - Combining two or more functions to produce a new function where the output
//   of one function becomes the input of the next: `(f o g)(x) = f(g(x))`.
// - Encourages small, pure, single-responsibility functions that are easy to
//   test and reuse.
// -----------------------------------------------------------------------------
const trim = (str) => str.trim();
const toLower = (str) => str.toLowerCase();
const slugify = (str) => str.replace(/\s+/g, "-");

// Manual nesting is hard to read inside-out:
const manualResult = slugify(toLower(trim("  Hello World JS  ")));
console.log("Q1 manual:", manualResult); // "hello-world-js"

// -----------------------------------------------------------------------------
// Q2: What is the difference between `compose` and `pipe`? Implement both.
// Answer:
// - `compose(f, g, h)(x)` executes RIGHT-to-LEFT: `f(g(h(x)))` (mathematical order).
// - `pipe(h, g, f)(x)` executes LEFT-to-RIGHT: `f(g(h(x)))` (data-flow order).
// - Implementation uses `Array.prototype.reduceRight` for `compose` and
//   `Array.prototype.reduce` for `pipe`.
// -----------------------------------------------------------------------------
const compose =
  (...fns) =>
  (initialValue) =>
    fns.reduceRight((acc, fn) => fn(acc), initialValue);

const pipe =
  (...fns) =>
  (initialValue) =>
    fns.reduce((acc, fn) => fn(acc), initialValue);

const makeSlugCompose = compose(slugify, toLower, trim);
const makeSlugPipe = pipe(trim, toLower, slugify);

console.log("Q2 compose:", makeSlugCompose("  Learn JS Core  "));
console.log("Q2 pipe:", makeSlugPipe("  Learn JS Core  "));

// -----------------------------------------------------------------------------
// Q3: How can `pipe` / `compose` accept multiple arguments in the first call?
// Answer:
// - If the first function to run takes `(a, b)` instead of a single value `x`,
//   standard `fns.reduce((acc, fn) => fn(acc), x)` only passes 1 argument.
// - Fix: reduce the functions themselves into a combined function, or invoke
//   the first function with `...args` and pass its result through the rest.
// -----------------------------------------------------------------------------
const pipeMulti =
  (firstFn, ...restFns) =>
  (...args) =>
    restFns.reduce((acc, fn) => fn(acc), firstFn(...args));

const add = (a, b) => a + b;
const square = (n) => n * n;
const formatResult = (n) => `Result: ${n}`;

const calc = pipeMulti(add, square, formatResult);
console.log("Q3 pipeMulti(2, 3):", calc(2, 3)); // "Result: 25"

// -----------------------------------------------------------------------------
// Q4: How do you debug a pipeline without breaking composition?
// Answer:
// - Use a `tap` / `trace` helper: a curried function that logs the intermediate
//   value and returns it unchanged so the pipeline flow continues.
// -----------------------------------------------------------------------------
const trace = (label) => (value) => {
  console.log(`Q4 [trace ${label}]:`, value);
  return value;
};

const double = (n) => n * 2;
const addTen = (n) => n + 10;

const debuggedPipe = pipe(
  double,
  trace("after double"),
  addTen,
  trace("after addTen")
);
console.log("Q4 final:", debuggedPipe(5)); // 20

// -----------------------------------------------------------------------------
// Q5: How do you build an async `pipeAsync` for Promise-returning functions?
// Answer:
// - Start the reduction with `Promise.resolve(initialValue)` and chain `.then(fn)`
//   (or `async/await` inside `reduce`). Both sync and async functions work
//   seamlessly in `pipeAsync`.
// -----------------------------------------------------------------------------
const pipeAsync =
  (...fns) =>
  (initialValue) =>
    fns.reduce((chain, fn) => chain.then(fn), Promise.resolve(initialValue));

const fetchUserMock = async (id) => ({ id, name: "  Rishu  ", role: "dev" });
const normalizeName = (u) => ({ ...u, name: u.name.trim().toUpperCase() });
const attachTag = async (u) => `${u.name} (${u.role})`;

pipeAsync(fetchUserMock, normalizeName, attachTag)(42).then((res) => {
  console.log("Q5 pipeAsync:", res); // "RISHU (dev)"
});
