/**
 * @Topic 1.21 call(), apply(), bind()
 * @Summary Explicit `this` binding, argument passing differences, partial application,
 *          method borrowing, and writing polyfills for `call`, `apply`, and `bind`.
 */

// ============================================================================
// Q1 (Conceptual): Compare `call()`, `apply()`, and `bind()`.
// ============================================================================
// Explanation:
// All three explicitly set `this` for a regular function:
// - `fn.call(thisArg, arg1, arg2, ...)`: Invokes IMMEDIATELY with comma-separated args.
// - `fn.apply(thisArg, [arg1, arg2, ...])`: Invokes IMMEDIATELY with an array/array-like of args.
// - `fn.bind(thisArg, arg1, ...)`: Does NOT invoke immediately — returns a NEW
//   bound function with `this` (and optional leading args) permanently fixed.
console.log("--- Q1: call vs apply vs bind ---");
{
  function introduce(role, city) {
    return `${this.name} is a ${role} in ${city}.`;
  }

  const dev = { name: "Rishu" };

  console.log("call:", introduce.call(dev, "Frontend Eng", "Bengaluru"));
  console.log("apply:", introduce.apply(dev, ["Fullstack Eng", "Pune"]));
  const boundIntro = introduce.bind(dev, "Staff Eng");
  console.log("bind (called later):", boundIntro("Hyderabad"));
}

// ============================================================================
// Q2 (Practical Coding): Function/Method Borrowing with `call` & `apply`
// ============================================================================
// Explanation:
// Borrow methods from `Array.prototype` or another object for array-like objects
// (like `arguments` or DOM `NodeList`), or find max in an array in pre-spread style.
console.log("--- Q2: Method Borrowing ---");
{
  function sumAll() {
    // `arguments` is array-like (has `.length` and indices, but no `.reduce()`)
    return Array.prototype.reduce.call(arguments, (acc, n) => acc + n, 0);
  }

  console.log("Borrowed reduce on arguments:", sumAll(10, 20, 30, 40)); // 100
  console.log("Math.max.apply:", Math.max.apply(null, [4, 19, 7, 2])); // 19
}

// ============================================================================
// Q3 (Tricky Output): Chained `.bind()` Calls — Which `this` Wins?
// ============================================================================
// Explanation:
// Once a function is bound via `.bind(obj1)`, subsequent `.bind(obj2)` or `.call(obj2)`
// CANNOT change its `this`! The FIRST `bind` wins permanently (though later binds
// can still append partial arguments).
console.log("--- Q3: Double bind() Puzzle ---");
{
  function getName(a, b) {
    return `${this.name} (${a}, ${b})`;
  }

  const boundOnce = getName.bind({ name: "First" }, "arg1");
  const boundTwice = boundOnce.bind({ name: "Second" }, "arg2");

  console.log("boundTwice():", boundTwice()); // "First (arg1, arg2)"
  console.log("boundOnce.call({ name: 'Third' }, 'x'):", boundOnce.call({ name: "Third" }, "x"));
  // "First (arg1, x)"
}

// ============================================================================
// Q4 (Practical Coding): Implement Polyfill `Function.prototype.myCall` & `myApply`
// ============================================================================
// Explanation:
// A staple senior JS interview question: implement `myCall` and `myApply` without
// mutating `thisArg` permanently (use a temporary `Symbol` key and delete it).
console.log("--- Q4: Polyfills for myCall and myApply ---");
{
  Function.prototype.myCall = function (context, ...args) {
    const target = context == null ? globalThis : Object(context);
    const fnKey = Symbol("tempFn");
    target[fnKey] = this;
    try {
      return target[fnKey](...args);
    } finally {
      delete target[fnKey];
    }
  };

  Function.prototype.myApply = function (context, argsArray = []) {
    if (argsArray != null && !Array.isArray(argsArray)) {
      throw new TypeError("CreateListFromArrayLike called on non-object");
    }
    return this.myCall(context, ...(argsArray || []));
  };

  function greet(greeting, punct) {
    return `${greeting}, ${this.user}${punct}`;
  }
  console.log("myCall:", greet.myCall({ user: "Asha" }, "Hello", "!"));
  console.log("myApply:", greet.myApply({ user: "Vikram" }, ["Hey", "?"]));

  delete Function.prototype.myCall;
  delete Function.prototype.myApply;
}

// ============================================================================
// Q5 (Practical Coding): Implement Polyfill `Function.prototype.myBind` (with `new` support!)
// ============================================================================
// Explanation:
// A complete `bind` polyfill handles:
// 1. Pre-filled arguments + runtime arguments.
// 2. Returning a function that, if called with `new`, ignores `context` and uses
//    the newly constructed instance (`this instanceof boundFn`), inheriting from `fn.prototype`!
console.log("--- Q5: Polyfill for myBind (Supporting Partial Args & `new`) ---");
{
  Function.prototype.myBind = function (context, ...presetArgs) {
    const originalFn = this;
    function boundFn(...laterArgs) {
      const isCalledWithNew = this instanceof boundFn;
      return originalFn.apply(isCalledWithNew ? this : context, [
        ...presetArgs,
        ...laterArgs,
      ]);
    }
    if (originalFn.prototype) {
      boundFn.prototype = Object.create(originalFn.prototype);
    }
    return boundFn;
  };

  function Point(x, y) {
    this.x = x;
    this.y = y;
  }
  Point.prototype.describe = function () {
    return `(${this.x}, ${this.y})`;
  };

  const BoundPoint = Point.myBind({ x: 999 }, 10);
  const p = new BoundPoint(20);
  console.log("new BoundPoint(20):", p.describe()); // "(10, 20)"

  delete Function.prototype.myBind;
}
