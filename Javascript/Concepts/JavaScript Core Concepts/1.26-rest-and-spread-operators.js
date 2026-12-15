/**
 * ============================================================================
 * 1.26 Rest and Spread Operators (`...`) — Complete Deep Explanation
 * ============================================================================
 *
 * Both Rest and Spread use the exact same three-dot syntax `...`, yet they do
 * **opposite operations** depending on *where* they appear in your code!
 *
 * We will break this topic into 6 core concepts:
 *   1. Opposite Roles: Packing (Rest) vs Unpacking (Spread)
 *   2. Rest Parameters vs Legacy `arguments` (Syntax Rules & `fn.length`)
 *   3. Array Spread (`[...iterable]`) vs Object Spread (`{ ...obj }`) Protocols
 *   4. Shallow Copy Trap & Overwrite Precedence in Object/Array Spread
 *   5. Object Spread vs `Object.assign()` (Subtle Setter & Prototype Differences)
 *   6. Rest in Destructuring (Omitting Keys & Splitting Head/Tail)
 *
 * Followed by:
 *   7. Putting Everything Together (Cohesive Example + Concept Table)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.26-rest-and-spread-operators.js
 */

// ============================================================================
// CONCEPT 1: Opposite Roles — Packing (Rest) vs Unpacking (Spread)
// ============================================================================
// How to tell them apart instantly:
//
//   +----------+----------------------------+-------------------------------+
//   | Operator | Direction                  | Where It Appears              |
//   +----------+----------------------------+-------------------------------+
//   | REST     | Many items ---> ONE array/ | Receiving side:               |
//   | `...r`   | object (PACKS remaining)   | - Function parameters `(a,...r)`|
//   |          |                            | - Destructuring `[a, ...r]=x` |
//   +----------+----------------------------+-------------------------------+
//   | SPREAD   | ONE iterable/object --->   | Sending / Constructing side:  |
//   | `...s`   | Many items (UNPACKS)       | - Function calls `fn(...s)`   |
//   |          |                            | - Literals `[...s]`, `{...s}` |
//   +----------+----------------------------+-------------------------------+
//
// Mental Model:
//   Spread = Pouring marbles OUT of a jar onto a table.
//   Rest   = Sweeping the leftover marbles INTO a jar.

console.log("=== CONCEPT 1: Rest Packs vs Spread Unpacks ===");
{
  function collect(first, ...rest) {
    return { first, rest };
  }

  const nums = [10, 20, 30, 40];
  // `...nums` SPREADS array elements into arguments; `...rest` PACKS leftovers
  console.log("collect(...nums):", collect(...nums)); // { first: 10, rest: [20, 30, 40] }
}

// ============================================================================
// CONCEPT 2: Rest Parameters vs Legacy `arguments`
// ============================================================================
// Rest Parameter Rules:
//   1. Must be the **last** parameter (`function f(...a, b)` is a `SyntaxError`).
//   2. Only **one** rest parameter is allowed per function.
//   3. Receives a **real Array** (has `.map`, `.filter`, `.reduce` directly).
//   4. Works inside **arrow functions** (unlike `arguments`).
//   5. Only collects arguments NOT already bound to earlier named parameters.
//   6. Does NOT count toward `fn.length`!
//
// Comparison: `...args` vs `arguments`
//   - `arguments` is an array-like object (no `.map`), includes ALL passed args
//     even named ones, doesn't exist in arrow functions, and creates parameter
//     aliasing quirks in sloppy mode. Always prefer `...args` in modern JS!

console.log("\n=== CONCEPT 2: Rest Parameter Rules & `fn.length` ===");
{
  const sumScaled = (multiplier, ...values) =>
    values.reduce((sum, v) => sum + v, 0) * multiplier;

  console.log("sumScaled(2, 1, 2, 3):", sumScaled(2, 1, 2, 3)); // 12
  console.log("sumScaled.length    :", sumScaled.length); // 1 (excludes `...values`)
  console.log("Zero extra args     :", sumScaled(5)); // 0 (`values` is `[]`, never undefined)
}

// ============================================================================
// CONCEPT 3: Array/Call Spread (`[Symbol.iterator]`) vs Object Spread
// ============================================================================
// CRITICAL INTERNAL DIFFERENCE:
//   1. Array / Call Spread (`[...x]`, `fn(...x)`):
//      Uses the **Iteration Protocol** (`x[Symbol.iterator]()`).
//      Works on Arrays, Strings, Sets, Maps, NodeLists, Generators!
//      Spreading a plain non-iterable object in `[...obj]` throws `TypeError`!
//      Spreading `null` or `undefined` in `[...null]` throws `TypeError`!
//
//   2. Object Spread (`{ ...obj }`, ES2018):
//      Does **NOT** use the iterator protocol! Instead, it copies **own
//      enumerable properties** (including `Symbol` keys) onto a new object.
//      Spreading `null`, `undefined`, or primitives like `123` in `{ ...null }`
//      is **safely ignored** (except strings, `{ ..."hi" }` -> `{ 0: 'h', 1: 'i' }`!).

console.log("\n=== CONCEPT 3: Iterable Spread vs Object Property Spread ===");
{
  console.log("String spread        :", [..."JS"]); // ['J', 'S']
  console.log("Deduplicate via Set  :", [...new Set([1, 2, 2, 3])]); // [1, 2, 3]
  console.log("Object + null/undef  :", { a: 1, ...null, ...undefined, b: 2 }); // { a: 1, b: 2 }
  console.log('Object spread "hi"   :', { ..."hi" }); // { '0': 'h', '1': 'i' }

  try {
    const invalid = [...{ a: 1 }];
    console.log(invalid);
  } catch (err) {
    console.log("Array-spreading plain object:", err.name, "-", err.message);
  }
}

// ============================================================================
// CONCEPT 4: Shallow Copy Trap & Key Overwrite Precedence
// ============================================================================
// 1. Key Precedence:
//    Properties are copied in order from left to right. **Later keys win!**
//      `{ theme: "light", ...{ theme: "dark" } }` -> `{ theme: "dark" }`
//      `{ ...{ theme: "dark" }, theme: "light" }` -> `{ theme: "light" }`
//
// 2. Shallow Copy Trap:
//    Both `[...arr]` and `{ ...obj }` only copy **one level deep**!
//    Nested objects or arrays still point to the **same memory reference**:
//      `copy = { ...orig }`  -->  `copy.meta === orig.meta` is `true`!

console.log("\n=== CONCEPT 4: Overwrite Order & Shallow Copy Trap ===");
{
  const defaults = { theme: "light", retries: 3, meta: { version: 1 } };
  const overrides = { theme: "dark" };
  const config = { ...defaults, ...overrides };

  console.log("Merged config:", config);
  config.meta.version = 2; // Mutates shared nested object!
  console.log("defaults.meta.version ALSO changed!:", defaults.meta.version); // 2

  // Deep-enough immutable update for nested fields:
  const safeConfig = {
    ...defaults,
    meta: { ...defaults.meta, version: 99 },
  };
  console.log("safeConfig vs defaults.meta.version:", safeConfig.meta.version, defaults.meta.version);
}

// ============================================================================
// CONCEPT 5: Object Spread `{ ...src }` vs `Object.assign({}, src)`
// ============================================================================
// While `{ ...a, ...b }` looks identical to `Object.assign({}, a, b)`, there
// are 2 subtle internal spec differences:
//   1. Setters: `Object.assign(target, src)` triggers setter functions on `target`
//      (including inherited setters on `Object.prototype`!), whereas `{ ...src }`
//      uses `CreateDataProperty` semantics (defines own data properties directly).
//   2. Read-only / Getter properties on `src`: Both invoke **getters** on `src`
//      to read values and turn them into plain data properties on the new object
//      (neither copies the getter/setter descriptor itself).

console.log("\n=== CONCEPT 5: Object Spread vs Object.assign() ===");
{
  const targetWithSetter = {
    _val: 0,
    set val(v) {
      this._val = v * 10;
    },
  };

  Object.assign(targetWithSetter, { val: 5 });
  console.log("Object.assign invokes setter (_val):", targetWithSetter._val); // 50

  // Object spread always creates a brand-new plain object `{}` with data properties:
  const sourceWithGetter = {
    get greeting() {
      return "hello";
    },
  };
  const spreadCopy = { ...sourceWithGetter };
  console.log(
    "Getter evaluated into data property:",
    Object.getOwnPropertyDescriptor(spreadCopy, "greeting")
  );
}

// ============================================================================
// CONCEPT 6: Rest in Destructuring (Omitting Keys & Head/Tail)
// ============================================================================
// In destructuring assignments, `...rest` MUST appear last:
//   - Array: `[head, ...tail] = items`
//   - Object: `{ password, ...publicProfile } = user`
//     (Copies all remaining **own enumerable** properties except `password` —
//     super clean and non-mutating compared to `delete user.password`!)

console.log("\n=== CONCEPT 6: Rest in Destructuring ===");
{
  const [first, second, ...remaining] = [10, 20, 30, 40, 50];
  console.log("Array rest :", { first, second, remaining });

  const account = { id: 101, name: "Rishu", password: "secret", role: "admin" };
  const { password: _omitted, ...publicProfile } = account;
  console.log("Safe profile:", publicProfile); // { id: 101, name: 'Rishu', role: 'admin' }
  console.log("Original untouched:", "password" in account); // true
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's write a `mergeAndRun(baseConfig, ...plugins)` helper combining:
//   - Rest parameter (`...plugins`)
//   - Object spread with conditional property inclusion (`...(cond ? {x} : {})`)
//   - Rest destructuring to strip internal keys before returning
//
// Concept Summary Table:
//   +-----------------------------+----------------------------------------+
//   | Syntax                      | Role & Key Rule                        |
//   +-----------------------------+----------------------------------------+
//   | `fn(a, ...rest)`            | Rest param: real Array, must be last   |
//   | `fn(...iterable)`           | Call spread: requires `[Symbol.iterator]`|
//   | `[...iterable]`             | Array spread: shallow clone / concat   |
//   | `{ ...obj }`                | Object spread: own enumerable props    |
//   | `const { x, ...rest } = o`  | Object rest: clean immutable omit      |
//   +-----------------------------+----------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function buildRequestConfig(baseConfig, ...overridesList) {
    const merged = overridesList.reduce(
      (acc, layer) => ({
        ...acc,
        ...layer,
        headers: { ...acc.headers, ...layer?.headers },
      }),
      baseConfig
    );

    const { internalSecret, ...safeConfig } = merged;
    return { safeConfig, hasSecret: Boolean(internalSecret) };
  }

  const base = {
    timeout: 3000,
    internalSecret: "s3cr3t",
    headers: { Accept: "application/json" },
  };
  const includeAuth = true;

  const result = buildRequestConfig(
    base,
    { timeout: 5000 },
    includeAuth ? { headers: { Authorization: "Bearer xyz" } } : null
  );
  console.log("Built safe config:", result);
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Destructuring               -> See 1.27-destructuring.js
//   2. Shallow Copy vs Deep Copy   -> See 1.31-shallow-copy-vs-deep-copy.js
//   3. Pure vs Impure Functions    -> See 1.17-pure-vs-impure-functions.js
//   4. Arrow vs Normal Functions   -> See 1.19-arrow-functions-vs-normal-functions.js
//   5. Object & Array Methods      -> See 1.32-object-and-array-methods.js

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What happens when you run `[...{ a: 1, b: 2 }]` vs `{ ...[10, 20] }`?
//     -> `[...{ a: 1 }]` throws `TypeError` (plain object is not iterable);
//        `{ ...[10, 20] }` succeeds and yields `{ '0': 10, '1': 20 }`!
//
// Q2: What is `((a, b, ...rest) => {}).length`?
//     -> `2` (rest parameters do not count toward `.length`).
//
// Q3: What does `{ a: 1, ...null, ...undefined, a: 2 }` evaluate to?
//     -> `{ a: 2 }` (`null`/`undefined` ignored in object spread; later `a: 2` wins).
//
// Q4: Does `{ ...user }` deep-clone nested objects inside `user`?
//     -> NO, it performs a shallow copy (nested objects share references).
//
// Q5: Why does `function f(...a, b) {}` fail?
//     -> `SyntaxError: Rest parameter must be last formal parameter`.
//
// Q6 (Coding): Write `omitKeys(obj, keysToRemove)` using `Object.entries` or
//     rest/spread without mutating `obj`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q1 { ...[10, 20] }:", { ...[10, 20] }); // { '0': 10, '1': 20 }

  function omitKeys(obj, keysToRemove) {
    const removeSet = new Set(keysToRemove);
    return Object.fromEntries(
      Object.entries(obj).filter(([key]) => !removeSet.has(key))
    );
  }

  const user = { id: 1, name: "Rishu", token: "abc", secret: "xyz" };
  console.log("Q6 omitKeys:", omitKeys(user, ["token", "secret"])); // { id: 1, name: 'Rishu' }
}
