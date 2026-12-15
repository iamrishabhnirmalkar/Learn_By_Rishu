/**
 * ============================================================================
 * 1.24 Currying — Complete Deep Explanation
 * ============================================================================
 *
 * Currying is a core functional programming technique powered by **Closures**
 * and **First-Class Functions**. It turns multi-argument functions into reusable,
 * composable building blocks — and powers classic JS interview problems like
 * generic `curry(fn)` and `sum(1)(2)(3)()`.
 *
 * We will break this topic into 6 core concepts:
 *   1. What Is Currying & How Closures Power It Under the Hood
 *   2. Currying vs Partial Application (Exact Distinction)
 *   3. Implementing Generic `curry(fn)` (Fixed Arity & `fn.length` Caveats)
 *   4. Placeholder Currying (Skipping Arguments With `_`)
 *   5. Infinite Currying (`sum(1)(2)(3)()` & `[Symbol.toPrimitive]`)
 *   6. Real-World Use Cases (Point-Free Code, Config Injection, Event Handlers)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.24-currying.js
 */

// ============================================================================
// CONCEPT 1: What Is Currying & How Closures Power It
// ============================================================================
// Named after mathematician Haskell Curry, **Currying** transforms a function
// taking `N` arguments `f(a, b, c)` into a nested chain of `N` unary (1-arg)
// functions:
//
//   `f(a, b, c)`  --->  `f(a)(b)(c)`
//
// How It Works Internally (Closure Chain):
//   1. Calling `add(1)` creates an Execution Context with `a = 1`, returns
//      `(b) => ...`, and pops `add`'s stack frame.
//   2. Because the returned function holds `[[Environment]] -> { a: 1 }`, `a`
//      stays alive on the heap!
//   3. Calling `(2)` creates `{ a: 1, b: 2 }` and returns `(c) => a + b + c`.
//   4. Calling `(3)` finally computes `1 + 2 + 3 = 6`.
//
//   add(1) ----returns----> fnB (remembers a=1)
//     fnB(2) --returns----> fnC (remembers a=1, b=2)
//       fnC(3) -returns---> 6

console.log("=== CONCEPT 1: Manual Currying & Closure Chain ===");
{
  const addNormal = (a, b, c) => a + b + c;
  const addCurried = (a) => (b) => (c) => a + b + c;

  console.log("addNormal(1, 2, 3) :", addNormal(1, 2, 3)); // 6
  console.log("addCurried(1)(2)(3):", addCurried(1)(2)(3)); // 6

  const addOne = addCurried(1);
  const addOneAndTwo = addOne(2);
  console.log("Step-by-step reuse :", addOneAndTwo(10), addOneAndTwo(20)); // 13, 23
}

// ============================================================================
// CONCEPT 2: Currying vs Partial Application
// ============================================================================
// Developers often mix these up in interviews. Here is the exact difference:
//
//   +---------------------+---------------------------+-------------------------+
//   | Aspect              | Currying                  | Partial Application     |
//   +---------------------+---------------------------+-------------------------+
//   | Call shape          | Chain of unary functions: | Fixes some args upfront,|
//   |                     | `f(a)(b)(c)`              | takes the rest together:|
//   |                     |                           | `partial(a)(b, c)`      |
//   +---------------------+---------------------------+-------------------------+
//   | Number of returned  | Always `arity` steps      | 1 step (or however many |
//   | layers              | (one per parameter)       | groups you split into)  |
//   +---------------------+---------------------------+-------------------------+
//   | Built-in JS tool    | Custom `curry(fn)` or     | `fn.bind(null, arg1)`   |
//   |                     | nested arrows `a => b =>` | or `(...rest) => fn(...)`|
//   +---------------------+---------------------------+-------------------------+

console.log("\n=== CONCEPT 2: Currying vs Partial Application ===");
{
  function multiply(a, b, c) {
    return a * b * c;
  }

  // Partial application fixes `a = 2`, returning a binary function `(b, c)`
  const doubleProduct = multiply.bind(null, 2);
  console.log("Partial application doubleProduct(3, 4):", doubleProduct(3, 4)); // 24

  // Strict currying: 1 argument per step
  const curriedMul = (a) => (b) => (c) => a * b * c;
  console.log("Strict curried curriedMul(2)(3)(4)    :", curriedMul(2)(3)(4)); // 24
}

// ============================================================================
// CONCEPT 3: Generic `curry(fn)` & the `fn.length` Caveat
// ============================================================================
// In JavaScript libraries (Lodash, Ramda), `curry(fn)` typically supports
// **flexible arity**: both `curried(1)(2)(3)` AND `curried(1, 2)(3)`!
//
// Algorithm:
//   1. Check `fn.length` (number of declared parameters before defaults/rest).
//   2. When `curried(...args)` is called:
//        - If `args.length >= fn.length` -> invoke `fn.apply(this, args)`!
//        - Otherwise -> return a new function `(...next) => curried.apply(this, [...args, ...next])`.
//
// Critical Caveat with `fn.length`:
//   `((a, b = 10, c) => {}).length` is `1` (NOT `3`!), and `((...args) => {}).length`
//   is `0`! So `curry(fn)` only knows the arity of functions with standard
//   required positional parameters (or you pass an explicit `arity` parameter).

console.log("\n=== CONCEPT 3: Generic Flexible `curry(fn)` ===");
{
  function curry(fn, arity = fn.length) {
    return function curried(...args) {
      if (args.length >= arity) {
        return fn.apply(this, args);
      }
      return function (...nextArgs) {
        return curried.apply(this, args.concat(nextArgs));
      };
    };
  }

  const sum3 = (a, b, c) => a + b + c;
  const curriedSum = curry(sum3);

  console.log("curriedSum(1)(2)(3):", curriedSum(1)(2)(3)); // 6
  console.log("curriedSum(1, 2)(3):", curriedSum(1, 2)(3)); // 6
  console.log("curriedSum(1)(2, 3):", curriedSum(1)(2, 3)); // 6
  console.log("curriedSum(1, 2, 3):", curriedSum(1, 2, 3)); // 6
}

// ============================================================================
// CONCEPT 4: Placeholder Currying (Skipping Leading Arguments)
// ============================================================================
// What if you have `divide(a, b) = a / b`, and you want `divideBy2 = curried(_, 2)`
// where the SECOND argument is fixed first?
//
// A placeholder token (`const _ = Symbol("placeholder")`) lets callers reserve
// slots to be filled by subsequent calls in left-to-right order!

console.log("\n=== CONCEPT 4: Currying With Placeholder `_` ===");
{
  const _ = Symbol("curryPlaceholder");

  function curryWithPlaceholder(fn) {
    return function curried(...args) {
      const complete =
        args.length >= fn.length &&
        !args.slice(0, fn.length).includes(_);

      if (complete) {
        return fn.apply(this, args);
      }

      return function (...nextArgs) {
        const merged = args.map((arg) =>
          arg === _ && nextArgs.length ? nextArgs.shift() : arg
        );
        return curried.apply(this, merged.concat(nextArgs));
      };
    };
  }

  const divide = curryWithPlaceholder((a, b) => a / b);
  const divideBy2 = divide(_, 2);
  console.log("divideBy2(10):", divideBy2(10)); // 5
  console.log("divide(20)(4):", divide(20)(4)); // 5
}

// ============================================================================
// CONCEPT 5: Infinite / Variadic Currying (`sum(1)(2)(3)()`)
// ============================================================================
// A very famous JS interview challenge:
//   Implement `sum` such that:
//     - `sum(1)(2)(3)(4)()` returns `10`
//     - AND `+sum(1)(2)(3)` or `Number(sum(1)(2)(3))` evaluates to `6`!
//
// How Both Work:
//   1. Sentinel empty call `()`: If `next` receives `undefined` (no arg), return `total`.
//   2. Coercion `[Symbol.toPrimitive]` / `valueOf`: Attaching `[Symbol.toPrimitive]`
//      on the returned `next` function lets JS coerce it to a primitive number
//      when used in `+sum(...)` or `sum(...) + 0`!
//
// (Keep `sum(1)(2)` pure too — don't mutate a shared `total` across forked calls!
// Create a fresh closure `infiniteSum(total + b)` on each step so branching works!)

console.log("\n=== CONCEPT 5: Pure Infinite Currying ===");
{
  function infiniteSum(total = 0) {
    function next(b) {
      if (b === undefined) return total;
      // Returning a fresh call keeps branches independent (pure!)
      return infiniteSum(total + b);
    }
    next[Symbol.toPrimitive] = () => total;
    return next;
  }

  const base = infiniteSum(10)(5); // 15
  console.log("Branch A base(2)() :", base(2)()); // 17
  console.log("Branch B base(20)():", base(20)()); // 35 (base wasn't mutated!)
  console.log("Coerced +infiniteSum(1)(2)(3):", +infiniteSum(1)(2)(3)); // 6
}

// ============================================================================
// CONCEPT 6: Real-World Use Cases for Currying
// ============================================================================
// Why use currying in real apps instead of `fn(a, b)`?
//   1. Specialized Factory Functions: Configure once (`createLogger("ERROR")("Auth")`),
//      call many times with just the message.
//   2. Point-Free Array Pipelines: `items.filter(hasProp("id"))` reads like English
//      without boilerplate `(item) => hasProp("id", item)`.
//   3. Function Composition (`pipe` / `compose`): Pipeline stages expect unary
//      functions `(val) => nextVal`. Currying turns multi-arg functions like
//      `multiply(factor)(x)` into unary steps ready for `pipe()`!

console.log("\n=== CONCEPT 6: Practical Currying Patterns ===");
{
  // 1. Dependency / config injection
  const createLogger = (level) => (moduleName) => (msg) =>
    `[${level}] [${moduleName}] ${msg}`;

  const authError = createLogger("ERROR")("Auth");
  console.log(authError("Invalid JWT signature"));
  console.log(authError("Refresh token expired"));

  // 2. Point-free filtering & mapping
  const propEq = (key, expected) => (obj) => obj?.[key] === expected;
  const users = [
    { name: "Rishu", role: "admin" },
    { name: "Asha", role: "editor" },
    { name: "Kabir", role: "admin" },
  ];
  console.log("Admins:", users.filter(propEq("role", "admin")).map((u) => u.name));
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's combine `curry`, specialized validators, and `.filter()`/`.map()` into
// a clean configurable Order Discount & Filter Engine.
//
// Concept Summary Table:
//   +-------------------------+---------------------------------------------+
//   | Pattern                 | Benefit                                     |
//   +-------------------------+---------------------------------------------+
//   | `a => b => ...`         | Clean fixed-arity specialized factories     |
//   | `curry(fn)`             | Supports both `f(a)(b)` and `f(a, b)`       |
//   | Placeholder `_`         | Fixes later args while leaving earlier open |
//   | `infiniteSum(a)(b)()`   | Demonstrates closure state + coercion       |
//   | Point-free callbacks    | Eliminates wrapper lambdas in `.map/.filter`|
//   +-------------------------+---------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  const curry = (fn) =>
    function curried(...args) {
      return args.length >= fn.length
        ? fn.apply(this, args)
        : (...next) => curried.apply(this, args.concat(next));
    };

  const applyDiscount = curry((pct, minTotal, order) => {
    const finalTotal =
      order.total >= minTotal ? order.total * (1 - pct / 100) : order.total;
    return { ...order, finalTotal: Number(finalTotal.toFixed(2)) };
  });

  const holidayPromo = applyDiscount(15, 100); // 15% off orders >= 100
  const orders = [
    { id: 1, total: 80 },
    { id: 2, total: 200 },
    { id: 3, total: 120 },
  ];

  console.log("Discounted orders:", orders.map(holidayPromo));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Function Composition (pipe/compose) -> See 1.25-function-composition.js
//   2. Closures                            -> See 1.13-closures.js
//   3. Higher-Order Functions              -> See 1.15-higher-order-functions.js
//   4. call(), apply(), bind()             -> See 1.21-call-apply-bind.js
//   5. Pure vs Impure Functions            -> See 1.17-pure-vs-impure-functions.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What is the difference between Currying and Partial Application?
//     -> Currying turns an N-ary function into N unary functions `f(a)(b)(c)`;
//        Partial Application pre-fills some arguments and returns a function for
//        all remaining arguments at once `partial(a)(b, c)`.
//
// Q2: Why does `curry((a, b = 2, c) => a + b + c)` fail to wait for 3 args?
//     -> Because `fn.length` is `1` (stops counting at the first default param)!
//
// Q3: What JS mechanism lets `const f = a => b => a + b` remember `a` after
//     `f(5)` returns?
//     -> Closure (`[[Environment]]` lexical scope capture).
//
// Q4: In `infiniteSum`, why is returning `infiniteSum(total + b)` better than
//     mutating `total += b; return next;`?
//     -> Avoids shared mutable state bug when a partial sum like `const s = sum(1)(2)`
//        is reused twice (`s(3)()` and `s(4)()`).
//
// Q5: What does `const f = a => b => c => a * b + c; f(2)(3)(4)` return?
//     -> `10` (`2 * 3 + 4`).
//
// Q6 (Coding): Write a curried `formatCurrency(locale)(currency)(amount)` function
//     using `Intl.NumberFormat` and test INR and USD formatters.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  const f = (a) => (b) => (c) => a * b + c;
  console.log("Q5 f(2)(3)(4):", f(2)(3)(4)); // 10

  const formatCurrency = (locale) => (currency) => (amount) =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);

  const formatINR = formatCurrency("en-IN")("INR");
  const formatUSD = formatCurrency("en-US")("USD");
  console.log("Q6 INR:", formatINR(12500));
  console.log("Q6 USD:", formatUSD(12500));
}
