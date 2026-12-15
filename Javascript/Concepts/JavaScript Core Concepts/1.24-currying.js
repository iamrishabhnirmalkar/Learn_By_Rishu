/**
 * @Topic 1.24 Currying
 * @Summary Transforming multi-argument functions into unary call chains,
 *   currying vs partial application, generic curry(), and infinite currying.
 */

console.log("=== 1.24 Currying ===");

// -----------------------------------------------------------------------------
// Q1: What is currying in JavaScript?
// Answer:
// - Currying transforms a function taking multiple arguments `f(a, b, c)` into
//   a sequence of functions each taking a single argument: `f(a)(b)(c)`.
// - It relies on closures: each returned inner function remembers the
//   previously passed arguments via its lexical scope.
// -----------------------------------------------------------------------------
const addNormal = (a, b, c) => a + b + c;
const addCurried = (a) => (b) => (c) => a + b + c;

console.log("Q1 normal:", addNormal(1, 2, 3)); // 6
console.log("Q1 curried:", addCurried(1)(2)(3)); // 6

// -----------------------------------------------------------------------------
// Q2: What is the difference between Currying and Partial Application?
// Answer:
// - Currying ALWAYS produces a chain of unary (1-arg) functions, one per
//   expected parameter: f(a)(b)(c).
// - Partial Application fixes a subset of arguments upfront and returns a
//   function expecting the remaining arguments all at once: partial(a)(b, c).
// -----------------------------------------------------------------------------
function multiply(a, b, c) {
  return a * b * c;
}

// Partial application via bind or wrapper
const doubleAndMultiply = multiply.bind(null, 2);
console.log("Q2 partial application:", doubleAndMultiply(3, 4)); // 24

// -----------------------------------------------------------------------------
// Q3: Implement a generic `curry(fn)` helper that supports both f(a)(b)(c)
//     and f(a, b)(c) (mixed arity currying).
// Answer:
// - Check `fn.length` (the number of declared formal parameters).
// - If `args.length >= fn.length`, invoke `fn(...args)`.
// - Otherwise return a wrapper collecting more args and recursing.
// - Note: `fn.length` ignores default parameters and rest parameters!
// -----------------------------------------------------------------------------
function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) {
      return fn.apply(this, args);
    }
    return function (...nextArgs) {
      return curried.apply(this, args.concat(nextArgs));
    };
  };
}

const sum3 = (a, b, c) => a + b + c;
const curriedSum = curry(sum3);

console.log("Q3 curriedSum(1)(2)(3):", curriedSum(1)(2)(3)); // 6
console.log("Q3 curriedSum(1, 2)(3):", curriedSum(1, 2)(3)); // 6
console.log("Q3 curriedSum(1)(2, 3):", curriedSum(1)(2, 3)); // 6

// -----------------------------------------------------------------------------
// Q4: Classic Interview Question — Implement infinite currying:
//     sum(1)(2)(3)(4)() === 10  AND  +sum(1)(2)(3) === 6
// Answer:
// - Return an inner function that accumulates when called with an argument,
//   and returns the total when called with no arguments (or `undefined`).
// - Defining `valueOf` / `[Symbol.toPrimitive]` also allows coercion without `()`.
// -----------------------------------------------------------------------------
function infiniteSum(a) {
  let total = a;
  function next(b) {
    if (b === undefined) return total;
    total += b;
    return next;
  }
  next[Symbol.toPrimitive] = () => total;
  return next;
}

console.log("Q4 infiniteSum(1)(2)(3)(4)():", infiniteSum(1)(2)(3)(4)()); // 10
console.log("Q4 coerced +infiniteSum(5)(10)(15):", +infiniteSum(5)(10)(15)); // 30

// -----------------------------------------------------------------------------
// Q5: What are practical real-world use cases for currying?
// Answer:
// 1. Reusable specialized functions (e.g., loggers, validators, event handlers).
// 2. Point-free programming with `.map()`, `.filter()`, `compose()`, `pipe()`.
// 3. Dependency/config injection (pass config once, reuse handler everywhere).
// -----------------------------------------------------------------------------
const createLogger = (level) => (moduleName) => (msg) =>
  `[${level}] [${moduleName}] ${msg}`;

const authError = createLogger("ERROR")("Auth");
console.log("Q5 logger 1:", authError("Invalid token"));
console.log("Q5 logger 2:", authError("Session expired"));

const hasProperty = (key) => (obj) => Object.prototype.hasOwnProperty.call(obj, key);
const items = [{ id: 1 }, { name: "no-id" }, { id: 2 }];
console.log("Q5 point-free filter:", items.filter(hasProperty("id")));
