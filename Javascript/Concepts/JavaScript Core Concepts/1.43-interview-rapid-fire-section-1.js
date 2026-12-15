/**
 * ============================================================================
 * 1.43 Interview Rapid-Fire: Section 1 — Complete Deep Explanation
 * ============================================================================
 *
 * This capstone file ties together ALL pillars of Section 1 (JavaScript Core
 * Concepts 1.01–1.42) into high-frequency interview questions and tricky
 * output puzzles — with step-by-step *why* explanations instead of memorized
 * one-liners.
 *
 * We organize 18 rapid-fire questions across 6 Core Pillars:
 *   1. Pillar 1: Execution Context, Hoisting, TDZ, & Loop Closures (Q1–Q3)
 *   2. Pillar 2: Types, `typeof`, Type Coercion, `NaN`, & IEEE-754 Floats (Q4–Q6)
 *   3. Pillar 3: `this` Binding, Arrow Functions, `call` / `apply` / `bind` (Q7–Q9)
 *   4. Pillar 4: Operators & Short-Circuiting (`??` vs `||`, `&&`, `?.`) (Q10–Q12)
 *   5. Pillar 5: Objects, Immutability, Copying, `freeze`, & Arrays (Q13–Q15)
 *   6. Pillar 6: Prototypes, Classes, Modules, & Spec Quirks (Q16–Q18)
 *
 * Followed by:
 *   7. Putting Everything Together (Master Section 1 Diagnostic Challenge)
 *   8. Connected Concepts — Section 1 Full Map & Next Steps
 *   9. Test Your Understanding (Bonus Rapid-Fire + Coding Verification)
 *
 * Run this file in Node.js:
 *   node 1.43-interview-rapid-fire-section-1.js
 */

// ============================================================================
// PILLAR 1: Execution Context, Hoisting, TDZ, & Loop Closures (Q1–Q3)
// ============================================================================
// Q1: `var` vs `let` inside a `for` loop with closures — WHY `[3, 3, 3]` vs `[0, 1, 2]`?
//   WHY internally:
//     - `for (var i = 0; i < 3; i++)` creates ONE single `i` binding in the
//       enclosing function/global scope. Every arrow callback closes over that
//       same memory box. After the loop finishes, `i` is `3`, so all 3 read `3`.
//     - `for (let j = 0; j < 3; j++)` instructs the spec to create a BRAND-NEW
//       per-iteration Lexical Environment for `j` on each loop pass, initialized
//       with the previous iteration's value! Each closure captures its own box.
//
// Q2: Temporal Dead Zone (TDZ) with shadowing — why does accessing `x` inside
//     `{ console.log(x); let x = 20; }` throw `ReferenceError` even if an outer
//     `let x = 10` exists?
//   WHY internally:
//     - During the block's Creation Phase, JS hoists the inner `let x` binding to
//       the top of the `{}` block in an UNINITIALIZED state!
//     - That shadows the outer `x = 10` from line 1 of the block until `let x = 20`
//       executes. Reading it before initialization hits the TDZ -> `ReferenceError`.
//
// Q3: Function Declaration vs `var` Function Expression hoisting:
//   WHY internally:
//     - Function declarations are hoisted with BOTH name AND body ready to call.
//     - `var fn = () => {}` hoists only the variable `fn` initialized to `undefined`.
//       Calling `fn()` early executes `undefined()` -> `TypeError: fn is not a function`.

console.log("=== PILLAR 1: Hoisting, TDZ & Loop Closures (Q1-Q3) ===");
{
  const varFns = [];
  for (var i = 0; i < 3; i++) varFns.push(() => i);

  const letFns = [];
  for (let j = 0; j < 3; j++) letFns.push(() => j);

  console.log("Q1 var closures:", varFns.map((fn) => fn())); // [3, 3, 3]
  console.log("Q1 let closures:", letFns.map((fn) => fn())); // [0, 1, 2]

  let x = 10;
  try {
    {
      void x; // inner `let x` shadows outer `x` and is in TDZ!
      let x = 20;
      void x;
    }
  } catch (err) {
    console.log("Q2 TDZ shadowing error:", err.name, "-", err.message);
  }
  console.log("Q2 outer x intact:", x); // 10

  console.log("Q3 hoisted fn decl:", declaredFn());
  function declaredFn() {
    return "ready in Creation Phase";
  }
  try {
    exprFn();
  } catch (err) {
    console.log("Q3 early var fn expr:", err.name, "-", err.message);
  }
  var exprFn = () => "assigned later";
}

// ============================================================================
// PILLAR 2: Types, `typeof`, Coercion, `NaN`, & IEEE-754 Floats (Q4–Q6)
// ============================================================================
// Q4: What are `typeof null`, `typeof NaN`, `typeof []`, `typeof (() => {})`?
//   WHY internally:
//     - `typeof null` -> `"object"`: 1995 JS stored a 3-bit type tag in the low
//       bits of values; `000` meant object, and `null` was the NULL pointer (`0x00`),
//       matching tag `000`. Never fixed to avoid breaking the web!
//     - `typeof NaN` -> `"number"`: IEEE-754 defines NaN inside the floating-point
//       number specification ("invalid numeric result").
//     - `typeof []` -> `"object"`: Arrays are exotic objects; use `Array.isArray()`.
//     - `typeof fn` -> `"function"`: Callable objects have internal `[[Call]]`.
//
// Q5: Why does `[] == ![]` evaluate to `true`?! Step-by-step `==` algorithm:
//   Step 1: `![]` evaluates first (`!` has higher precedence). `[]` is truthy,
//           so `![]` becomes `false`. Expression is now `[] == false`.
//   Step 2: Abstract Equality (`==`) with a boolean converts the boolean to a
//           number: `false` -> `0`. Now: `[] == 0`.
//   Step 3: Object `==` Number converts Object via `ToPrimitive([])` -> `""`.
//           Now: `"" == 0`.
//   Step 4: String `==` Number converts `""` to number `0`. Now: `0 == 0` -> `true`!
//
// Q6: `NaN === NaN`, `isNaN("abc")` vs `Number.isNaN("abc")`, and `0.1 + 0.2 === 0.3`:
//   WHY internally:
//     - IEEE-754 specifies `NaN !== NaN`. Global `isNaN("abc")` coerces `"abc"`
//       via `Number("abc")` -> `NaN` -> `true`! `Number.isNaN("abc")` does NOT
//       coerce, so it accurately returns `false`.
//     - `0.1` and `0.2` are repeating fractions in base-2 binary (`0.1 + 0.2`
//       equals `0.30000000000000004`). Compare floats with `Number.EPSILON`
//       or calculate in integer cents!

console.log("\n=== PILLAR 2: Types, Coercion & Floats (Q4-Q6) ===");
{
  console.log("Q4 typeofs:", typeof null, typeof NaN, typeof [], typeof (() => {}));
  console.log("Q5 [] == ![]:", [] == ![]); // true
  console.log("Q5 '5' - 2:", "5" - 2, "| '5' + 2:", "5" + 2); // 3 | "52"
  console.log(
    "Q6 NaN===NaN:",
    NaN === NaN,
    "| isNaN('abc'):",
    isNaN("abc"),
    "| Number.isNaN('abc'):",
    Number.isNaN("abc")
  );
  console.log(
    "Q6 0.1+0.2===0.3:",
    0.1 + 0.2 === 0.3,
    "| epsilon safe:",
    Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON
  );
}

// ============================================================================
// PILLAR 3: `this`, Arrow Functions, & `call` / `apply` / `bind` (Q7–Q9)
// ============================================================================
// Q7: Why can't `.call()`, `.apply()`, or `.bind()` change an arrow function's `this`?
//   WHY internally:
//     - Arrow functions have NO own `[[ThisValue]]` binding! Instead, `this` is
//       resolved lexically up the outer scope chain just like any regular variable.
//       `call`/`apply`/`bind` pass a `thisArg` that arrow functions simply ignore!
//
// Q8: Method extraction bug: `const fn = user.greet; fn();`
//   WHY internally:
//     - `this` is determined at the CALL SITE, not where the function was defined.
//     - Calling `user.greet()` has receiver `user` (`this === user`).
//     - Calling detached `fn()` has NO receiver: `this` becomes `undefined` in
//       strict mode (or `globalThis` in sloppy mode). Fix with `.bind(user)`.
//
// Q9: `call` vs `apply` vs `bind` + Hard Binding precedence:
//     - `fn.call(ctx, a, b)`   -> invokes NOW with comma-separated args.
//     - `fn.apply(ctx, [a, b])`-> invokes NOW with an array of args.
//     - `fn.bind(ctx, a)`      -> returns a NEW permanently bound function
//       (cannot be overridden by a subsequent `.call(otherCtx)` — though `new` wins!).

console.log("\n=== PILLAR 3: this, Arrow Functions & call/apply/bind (Q7-Q9) ===");
{
  const obj = {
    val: 42,
    regular() {
      return this?.val;
    },
    arrow: () => undefined,
  };
  const detached = obj.regular;
  console.log("Q7 arrow.bind({val:999}):", obj.arrow.bind({ val: 999 })()); // undefined
  console.log("Q8 method vs detached :", obj.regular(), "|", detached()); // 42 | undefined

  function greet(prefix, suffix) {
    return `${prefix} ${this.name}${suffix}`;
  }
  const person = { name: "Rishu" };
  console.log(
    "Q9 call/apply/bind:",
    greet.call(person, "Hi", "!"),
    "|",
    greet.apply(person, ["Hey", "."]),
    "|",
    greet.bind(person, "Yo")("?")
  );
}

// ============================================================================
// PILLAR 4: Operators & Short-Circuiting (`??`, `||`, `&&`, `?.`) (Q10–Q12)
// ============================================================================
// Q10: `0 || 5` vs `0 ?? 5`, and `"" || "def"` vs `"" ?? "def"`:
//   WHY: `||` checks FALSY (`0`, `""`, `false`, `NaN`, `null`, `undefined`);
//        `??` checks ONLY NULLISH (`null` or `undefined`).
//
// Q11: Precedence puzzle: `true || false && false` vs `(true || false) && false`:
//   WHY: `&&` binds tighter than `||`, so `true || (false && false)` -> `true`.
//
// Q12: Optional Chaining `user?.getScore?.()` when `user` is `null`:
//   WHY: Short-circuits immediately to `undefined` without throwing TypeError!

console.log("\n=== PILLAR 4: Short-Circuiting, ?? & ?. (Q10-Q12) ===");
{
  console.log("Q10 0||5 vs 0??5:", 0 || 5, "|", 0 ?? 5); // 5 | 0
  console.log("Q11 true || false && false:", true || (false && false)); // true
  const user = null;
  console.log("Q12 user?.profile?.name:", user?.profile?.name); // undefined
}

// ============================================================================
// PILLAR 5: Immutability, Copying, `freeze`, & Array Methods (Q13–Q15)
// ============================================================================
// Q13: `const` vs `Object.freeze()` vs `structuredClone()`:
//   WHY: `const` locks the variable binding; `Object.freeze` locks top-level
//        properties (SHALLOW!); `structuredClone` creates a DEEP copy (preserving
//        `Date`, `Map`, `Set`, `RegExp`, and circular refs, while rejecting functions).
//
// Q14: `[10, 2, 1].sort()` -> `[1, 10, 2]` — WHY?
//   WHY: Without a comparator, `.sort()` converts elements to UTF-16 strings
//        (`"1" < "10" < "2"`) AND mutates the original array! Use `.toSorted((a, b) => a - b)`.
//
// Q15: `[].every(fn)` vs `[].some(fn)` + `slice` vs `splice`:
//   WHY: `[].every()` is `true` (vacuous truth: no failing element); `[].some()`
//        is `false`. `slice` is non-mutating; `splice` mutates and returns removed items.

console.log("\n=== PILLAR 5: Copying, freeze, sort & Array Traps (Q13-Q15) ===");
{
  const nums = [10, 2, 1];
  console.log("Q14 default vs numeric:", [...nums].sort(), "|", nums.toSorted((a, b) => a - b));
  console.log("Q15 [].every / [].some:", [].every(() => false), [].some(() => true));

  const uniqueNums = [...new Set([1, 2, 2, 3, 1])];
  const objs = [
    { id: 1, v: "a" },
    { id: 2, v: "b" },
    { id: 1, v: "a-latest" },
  ];
  const uniqueById = [...new Map(objs.map((o) => [o.id, o])).values()];
  console.log("Q15 dedup primitives & objects:", uniqueNums, uniqueById);
}

// ============================================================================
// PILLAR 6: Prototypes, Classes, Modules, & Spec Quirks (Q16–Q18)
// ============================================================================
// Q16: `[[Prototype]]` vs `Fn.prototype`:
//   WHY: `Fn.prototype` is the object assigned as the `[[Prototype]]` of instances
//        created via `new Fn()`. Read an object's `[[Prototype]]` with `Object.getPrototypeOf(obj)`.
//
// Q17: `class` vs ES5 Constructor Functions:
//   WHY: `class` is syntactic sugar over prototypes, EXCEPT it enforces strict
//        mode, is in TDZ before declaration, throws if called without `new`,
//        makes prototype methods non-enumerable, and supports `#private` fields.
//
// Q18: CommonJS (`require`) vs ES Modules (`import`):
//   WHY: CJS loads synchronously at runtime and exports value copies (for primitives);
//        ESM resolves statically (enabling tree-shaking), exports LIVE read-only
//        bindings, sets top-level `this === undefined`, and allows top-level `await`.

console.log("\n=== PILLAR 6: Prototypes, Classes, & Modules (Q16-Q18) ===");
{
  class Account {
    #pin;
    constructor(pin) {
      this.#pin = pin;
    }
    verify(input) {
      return this.#pin === input;
    }
  }
  const acc = new Account(1234);
  console.log("Q16 proto link:", Object.getPrototypeOf(acc) === Account.prototype); // true
  console.log("Q17 private #pin check:", acc.verify(1234), "| keys:", Object.keys(acc)); // true | []
  console.log("Q18 CJS top-level this === exports:", this === exports); // true in CJS
}

// ============================================================================
// SECTION 7: Putting Everything Together (Master Section 1 Diagnostic)
// ============================================================================
// One compact scenario hitting closures, `??`, `toSorted`, `reduce`, `Object.freeze`,
// and `class` together.
//
// Section 1 Pillars Summary Table:
//   +----------------------+---------------------------------------------------+
//   | Pillar               | Core Takeaway                                     |
//   +----------------------+---------------------------------------------------+
//   | Scope & Hoisting     | `let`/`const` have TDZ + per-iteration bindings   |
//   | Types & Coercion     | Use `===`, `Number.isNaN`, & `Number.EPSILON`     |
//   | `this` & Functions   | Regular `this` is dynamic; arrow `this` is lexical|
//   | Operators            | `??` checks nullish only; `&&`/`||` return operand|
//   | Arrays & Immutability| `freeze` is shallow; prefer `toSorted`/`structuredClone`|
//   | Prototypes & Modules | `class` wraps prototypes; ESM uses live bindings  |
//   +----------------------+---------------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  class Scoreboard {
    #entries = [];
    add(player, score) {
      this.#entries.push({ player, score: score ?? 0 });
    }
    leaderboard() {
      return Object.freeze(
        this.#entries.toSorted((a, b) => b.score - a.score).map((e) => ({ ...e }))
      );
    }
    totalPoints() {
      return this.#entries.reduce((sum, e) => sum + e.score, 0);
    }
  }

  const board = new Scoreboard();
  board.add("Rishu", 95);
  board.add("Alex", 0); // preserved by `?? 0`!
  board.add("Sam", null); // defaults to 0!

  console.log("Leaderboard:", board.leaderboard());
  console.log("Total points:", board.totalPoints()); // 95
}

// ============================================================================
// SECTION 8: Connected Concepts — Section 1 Roadmap & Next Section
// ============================================================================
// Section 1 Pillars Covered:
//   - Fundamentals, Scope, Hoisting, TDZ, Closures  (1.01, 1.08–1.13)
//   - Types, Coercion, Equality, Truthy/Falsy        (1.03–1.07)
//   - Functions, `this`, call/apply/bind, Currying   (1.14–1.25)
//   - Modern Operators & Immutability                (1.26–1.31, 1.37)
//   - Array & Object Mastery                         (1.32–1.36)
//   - Prototypes, Classes, ES6+, & Modules           (1.38–1.42)
//
// What comes NEXT (Section 2):
//   Event Loop, Callbacks, Promises, async/await, Microtasks vs Macrotasks!

// ============================================================================
// SECTION 9: Test Your Understanding (Final Lightning Round!)
// ============================================================================
// Predict the output of all 6 expressions before running:
//   1. `["1", "2", "3"].map(parseInt)` -> `[1, NaN, NaN]`
//   2. `[] + []` vs `[] + {}`          -> `""` vs `"[object Object]"`
//   3. `typeof typeof 1`               -> `"string"` (`typeof 1` is `"number"`, `typeof "number"` is `"string"`)
//   4. `+"42"`                         -> `42` (unary `+` coerces to number)
//   5. `Boolean([]) && Boolean({})`    -> `true` (both objects are truthy!)
//   6. Coding: Write `once(fn)` using closure + `apply` so `fn` executes at most once.

console.log("\n=== SECTION 9: Lightning Quiz Verification ===");
{
  console.log("1) map(parseInt) :", ["1", "2", "3"].map(parseInt));
  console.log("2) []+[] | []+{} :", JSON.stringify([] + []), "|", [] + {});
  console.log("3) typeof typeof 1:", typeof typeof 1);
  console.log("4) +'42'         :", +"42");
  console.log("5) Boolean([])&&{}:", Boolean([]) && Boolean({}));

  function once(fn) {
    let called = false;
    let cached;
    return function (...args) {
      if (!called) {
        called = true;
        cached = fn.apply(this, args);
      }
      return cached;
    };
  }

  let initRuns = 0;
  const initDb = once((env) => {
    initRuns++;
    return `Connected:${env}`;
  });
  console.log("6) once():", initDb("prod"), initDb("dev"), "| runs:", initRuns); // Connected:prod Connected:prod | runs: 1
}
