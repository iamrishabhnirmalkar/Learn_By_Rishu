/**
 * ============================================================================
 * 1.4 Type Coercion and Type Conversion — Complete Deep Explanation
 * ============================================================================
 *
 * Let's understand how JavaScript transforms values between types — both
 * explicitly (when you ask for it) and implicitly (when operators trigger
 * ECMAScript abstract operations behind the scenes).
 *
 * We will break this topic into 6 core concepts:
 *   1. Explicit Type Conversion vs Implicit Type Coercion
 *   2. Core Spec Conversions: `ToString`, `ToNumber`, and `ToBoolean`
 *   3. Binary `+` vs Numeric Operators (`-`, `*`, `/`, `%`, Unary `+`)
 *   4. Object-to-Primitive Conversion (`ToPrimitive`, `Symbol.toPrimitive`, `valueOf`, `toString`)
 *   5. `Number()` vs `parseInt()` vs `parseFloat()` (and the `map(parseInt)` Trap)
 *   6. Relational Operators (`<`, `>`, `<=`) & Chaining Traps
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.04-type-coercion-and-type-conversion.js
 */

// ============================================================================
// CONCEPT 1: Explicit Type Conversion vs Implicit Type Coercion
// ============================================================================
// - **Type Conversion (Explicit)**:
//   The developer intentionally converts a value from one type to another using
//   constructors/functions like `Number(x)`, `String(x)`, `Boolean(x)`,
//   `parseInt(x, 10)`, or `parseFloat(x)`.
//
// - **Type Coercion (Implicit)**:
//   The JavaScript engine automatically converts one or both operands when an
//   operator or statement expects a specific type:
//     * `"5" - 2`        -> `3`    (`-` expects numbers)
//     * `"5" + 2`        -> `"52"` (`+` concatenates if either side is string)
//     * `if ("hello")`   -> `true` (`if` expects boolean)
//     * `5 == "5"`       -> `true` (`==` coerces differing types)
//
// Engineering Principle:
//   Prefer explicit conversion at system boundaries (user inputs, JSON, URLs)
//   so future readers don't have to guess implicit operator rules.

console.log("=== CONCEPT 1: Explicit Conversion vs Implicit Coercion ===");
{
  // Explicit
  console.log('Number("42")   :', Number("42")); // 42
  console.log("String(123)    :", String(123)); // "123"
  console.log("Boolean(0)     :", Boolean(0)); // false

  // Implicit
  console.log('"5" - 2        :', "5" - 2); // 3
  console.log('"5" + 2        :', "5" + 2); // "52"
  console.log('!"hello"       :', !"hello"); // false
}

// ============================================================================
// CONCEPT 2: Core Spec Conversions (`ToString`, `ToNumber`, `ToBoolean`)
// ============================================================================
// Almost all coercion in JavaScript reduces to three conceptual rules:
//
// 2.1 `ToNumber(value)` Cheat Sheet (Memorize These!):
//   +-----------------+----------+-------------------------------------------+
//   | Input           | Result   | Notes                                     |
//   +-----------------+----------+-------------------------------------------+
//   | undefined       | NaN      | Often causes silent NaN propagation         |
//   | null            | 0        | Surprising! `null + 5 === 5`              |
//   | true / false    | 1 / 0    | Booleans convert to 1 and 0               |
//   | "" / "   \n"    | 0        | Empty or whitespace-only strings become 0 |
//   | "42" / " 3.14 " | 42 /3.14 | Leading/trailing whitespace trimmed       |
//   | "42px" / "abc"  | NaN      | Any invalid char -> NaN                   |
//   | Symbol("x")     | TypeError| Symbols CANNOT be coerced to Number       |
//   | Object          | ToPrim-> | Converted via `ToPrimitive(obj, "number")`|
//   +-----------------+----------+-------------------------------------------+
//
// 2.2 `ToString(value)`:
//   - `null` -> `"null"`, `undefined` -> `"undefined"`, `true` -> `"true"`
//   - `Symbol("x")` -> `String(sym)` works (`"Symbol(x)"`), but implicit
//     `"" + sym` throws `TypeError`!
//
// 2.3 `ToBoolean(value)`:
//   - Falsy (8 values): `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`
//   - Everything else (including `"0"`, `"false"`, `[]`, `{}`) -> `true`!

console.log("\n=== CONCEPT 2: ToNumber & ToString Edge Cases ===");
{
  console.log("Number(undefined) :", Number(undefined)); // NaN
  console.log("Number(null)      :", Number(null)); // 0
  console.log('Number("   ")     :', Number("   ")); // 0
  console.log('Number("12px")    :', Number("12px")); // NaN
  console.log("Number(true)      :", Number(true)); // 1

  try {
    console.log("" + Symbol("id"));
  } catch (err) {
    console.log("Implicit Symbol + '' throws:", err.name, "-", err.message);
  }
  console.log("Explicit String(Symbol):", String(Symbol("id")));
}

// ============================================================================
// CONCEPT 3: Binary `+` vs Numeric Operators (`-`, `*`, `/`, `%`, Unary `+`)
// ============================================================================
// Binary `+` is uniquely overloaded in JavaScript: it does BOTH numeric
// addition and string concatenation!
//
// Exact Evaluation Rule for `a + b` (Left-to-Right):
//   1. Convert `a` and `b` via `ToPrimitive`.
//   2. If EITHER primitive is a `string`, convert the other to a string and
//      concatenate!
//   3. Otherwise, convert BOTH to numbers (or BigInts) and add.
//
// Contrast with `-`, `*`, `/`, `%`, `**`, and Unary `+`:
//   These have NO string meaning, so they ALWAYS invoke `ToNumber` on operands.
//
// Left-to-Right Evaluation Trap:
//   - `1 + 2 + "3"` -> `(1 + 2) + "3"` -> `3 + "3"` -> `"33"`
//   - `"1" + 2 + 3` -> `("1" + 2) + 3` -> `"12" + 3` -> `"123"`

console.log("\n=== CONCEPT 3: Binary `+` vs Arithmetic Operators ===");
{
  console.log('1 + 2 + "3"       :', 1 + 2 + "3"); // "33"
  console.log('"1" + 2 + 3       :', "1" + 2 + 3); // "123"
  console.log('+"42" + 8         :', +"42" + 8); // 50
  console.log("true + true       :", true + true); // 2
  console.log("null + 5          :", null + 5); // 5
  console.log("undefined + 5     :", undefined + 5); // NaN
  console.log('"10" - "4" + true :', "10" - "4" + true); // 7
}

// ============================================================================
// CONCEPT 4: Object-to-Primitive Conversion (`ToPrimitive`)
// ============================================================================
// When an object participates in `+`, `-`, `==`, or template literals, JS runs
// the internal `ToPrimitive(input, preferredType)` algorithm:
//
//   Step 1: If `input[Symbol.toPrimitive]` exists, call `input[Symbol.toPrimitive](hint)`.
//   Step 2: Otherwise, for hint `"number"` or `"default"` (used by `+` and `==`):
//             call `input.valueOf()` first; if it returns a primitive, use it!
//             else call `input.toString()`.
//   Step 3: For hint `"string"` (used by `String(obj)` or `${obj}`):
//             call `input.toString()` first; if primitive, use it!
//             else call `input.valueOf()`.
//
// Explaining Classic Weird Expressions:
//   - `[].toString()` returns `""`. `({}).toString()` returns `"[object Object]"`.
//   - `[] + []` -> `"" + ""` -> `""`
//   - `[] + {}` -> `"" + "[object Object]"` -> `"[object Object]"`
//   - `[1, 2] + [3, 4]` -> `"1,2" + "3,4"` -> `"1,23,4"`
//   - Note: In a browser/REPL statement `{}` at the start of a line `{ } + []`
//     is parsed as an empty BLOCK `{}` followed by `+[]` (`0`), whereas inside
//     `console.log({} + [])`, `{}` is an object expression -> `"[object Object]"`.

console.log("\n=== CONCEPT 4: ToPrimitive (`Symbol.toPrimitive`, `valueOf`, `toString`) ===");
{
  console.log("[] + []         :", JSON.stringify([] + [])); // ""
  console.log("[] + {}         :", [] + {}); // "[object Object]"
  console.log("({} + [])       :", {} + []); // "[object Object]"
  console.log("[1, 2] + [3, 4] :", [1, 2] + [3, 4]); // "1,23,4"

  const priceTag = {
    amount: 49,
    currency: "USD",
    [Symbol.toPrimitive](hint) {
      if (hint === "number") return this.amount;
      return `${this.amount} ${this.currency}`;
    },
  };

  console.log("+priceTag (number hint) :", +priceTag); // 49
  console.log("`${priceTag}` (str hint):", `${priceTag}`); // "49 USD"
  console.log("priceTag + 1 (default)  :", priceTag + 1); // "49 USD1" (hint="default" returned string)
}

// ============================================================================
// CONCEPT 5: `Number()` vs `parseInt()` vs `parseFloat()`
// ============================================================================
// Choosing the wrong parser is a frequent source of bugs:
//   +-------------------+---------------------+-------------------------------+
//   | Input             | Number(input)       | parseInt(input, 10)           |
//   +-------------------+---------------------+-------------------------------+
//   | ""                | 0 (TRAP!)           | NaN                           |
//   | "   "             | 0 (TRAP!)           | NaN                           |
//   | "42px"            | NaN                 | 42 (reads leading digits!)    |
//   | "3.9"             | 3.9                 | 3 (truncates fractional part) |
//   | null              | 0 (TRAP!)           | NaN (coerced to "null")       |
//   | true              | 1 (TRAP!)           | NaN (coerced to "true")       |
//   +-------------------+---------------------+-------------------------------+
//
// Famous Interview Trap: `["10", "10", "10"].map(parseInt)` -> `[10, NaN, 2]`!
// Why?
//   `Array.prototype.map` calls `callback(element, index, array)`!
//   `parseInt(string, radix)` treats `index` as `radix`:
//     - index 0: `parseInt("10", 0)` -> radix 0 defaults to base 10 -> `10`
//     - index 1: `parseInt("10", 1)` -> radix 1 is invalid -> `NaN`
//     - index 2: `parseInt("10", 2)` -> binary `"10"` -> `2`!
//   Fix: `arr.map((s) => parseInt(s, 10))` or `arr.map(Number)`.

console.log("\n=== CONCEPT 5: Number() vs parseInt() & map(parseInt) ===");
{
  console.log('Number("")   :', Number(""), '| parseInt("", 10)   :', parseInt("", 10));
  console.log('Number("12px"):', Number("12px"), '| parseInt("12px",10):', parseInt("12px", 10));
  console.log("Number(null) :", Number(null), "| parseInt(null, 10) :", parseInt(null, 10));

  console.log('["10","10","10"].map(parseInt):', ["10", "10", "10"].map(parseInt));
  console.log('["10","10","10"].map(Number)  :', ["10", "10", "10"].map(Number));
}

// ============================================================================
// CONCEPT 6: Relational Operators (`<`, `>`, `<=`) & Chaining Traps
// ============================================================================
// Rules for `a < b`:
//   1. Convert `a` and `b` via `ToPrimitive(..., "number")`.
//   2. If BOTH primitives are strings, compare lexicographically (by UTF-16
//      code units — dictionary order, NOT numeric!). E.g. `"2" > "12"` is `true`!
//   3. Otherwise, convert both to Number and compare numerically.
//
// Chaining Trap (`3 > 2 > 1` is `false`!):
//   JS has NO mathematical chained comparison like Python's `3 > 2 > 1`.
//   Operators evaluate left-to-right:
//     - `1 < 2 < 3`  => `(1 < 2) < 3`  => `true < 3`  => `1 < 3`  => `true`
//     - `3 > 2 > 1`  => `(3 > 2) > 1`  => `true > 1`  => `1 > 1`  => `false`!

console.log("\n=== CONCEPT 6: Relational Coercion & Chaining Traps ===");
{
  console.log("1 < 2 < 3  :", 1 < 2 < 3); // true
  console.log("3 > 2 > 1  :", 3 > 2 > 1); // false!
  console.log('"2" > "12" :', "2" > "12"); // true (lexicographical: '2' > '1')
  console.log('"2" > 12   :', "2" > 12); // false (numeric: 2 > 12)
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a resilient form/query-string checkout parser that avoids
// implicit coercion bugs (`"" -> 0`, `true -> 1`, `"10" + 5 -> "105"`):
//
// Concept Map:
//   +------------------------------+------------------------------------------+
//   | Part of Program              | Concept Applied                          |
//   +------------------------------+------------------------------------------+
//   | `toStrictNumber(val)`        | Rejects `""`, `true`, `null`, `NaN`      |
//   | `parseCoupon(raw)`           | Explicit string trimming & uppercase     |
//   | `Money` with `Symbol.toPrim` | Safe explicit `ToPrimitive` formatting   |
//   +------------------------------+------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function toStrictNumber(input) {
    if (typeof input === "number") {
      return Number.isFinite(input) ? input : null;
    }
    if (typeof input === "string" && input.trim() !== "") {
      const n = Number(input);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  }

  function createMoney(cents) {
    return {
      cents,
      [Symbol.toPrimitive](hint) {
        if (hint === "number") return this.cents;
        return `$${(this.cents / 100).toFixed(2)}`;
      },
    };
  }

  function computeLineItem(rawPriceDollars, rawQty) {
    const price = toStrictNumber(rawPriceDollars);
    const qty = toStrictNumber(rawQty);
    if (price === null || qty === null) {
      return { ok: false, error: "Invalid numeric input" };
    }
    const total = createMoney(Math.round(price * 100) * qty);
    return { ok: true, formatted: `${total}`, cents: +total };
  }

  console.log("Valid input  :", computeLineItem("19.99", "2"));
  console.log("Empty string :", computeLineItem("", "2"));
  console.log("Boolean trap :", computeLineItem(true, 3));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Data Types & Primitives         (See 1.03-data-types-primitive-vs-non-primitive.js)
//   2. == vs === & Object.is           (See 1.05-double-equals-vs-triple-equals.js)
//   3. Truthy and Falsy Values         (See 1.06-truthy-and-falsy-values.js)
//   4. null vs undefined               (See 1.07-null-vs-undefined.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What is the output of `1 + "2" + 3` vs `1 + 2 + "3"`?
//     -> `"123"` vs `"33"` (left-to-right `+`; once string appears, concatenation runs).
//
// Q2: What do `Number("")` and `parseInt("", 10)` return?
//     -> `0` and `NaN` respectively.
//
// Q3: Why does `["1", "2", "3"].map(parseInt)` return `[1, NaN, NaN]`?
//     -> `map` passes `(element, index)` to `parseInt(str, radix)`:
//        `parseInt("1", 0)` -> 1, `parseInt("2", 1)` -> NaN, `parseInt("3", 2)` -> NaN.
//
// Q4: What does `null + 10` evaluate to vs `undefined + 10`?
//     -> `10` (`Number(null) === 0`) vs `NaN` (`Number(undefined) === NaN`).
//
// Q5: Why is `3 > 2 > 1` false in JavaScript?
//     -> `(3 > 2) > 1` => `true > 1` => `1 > 1` => `false`.
//
// Q6 (Practical Coding): Write a `safeParseInt(str)` that rejects trailing
//     garbage like `"42px"` (unlike `parseInt`) and rejects `""` (unlike `Number`).

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log('Q1:', 1 + "2" + 3, "|", 1 + 2 + "3");
  console.log('Q3:', ["1", "2", "3"].map(parseInt));
  console.log("Q4:", null + 10, "|", undefined + 10);
  console.log("Q5:", 3 > 2 > 1);

  function safeParseInt(str) {
    if (typeof str !== "string" || !/^[+-]?\d+$/.test(str.trim())) return null;
    const n = Number(str.trim());
    return Number.isSafeInteger(n) ? n : null;
  }

  console.log('Q6 " -42 " ->', safeParseInt(" -42 ")); // -42
  console.log('Q6 "42px"  ->', safeParseInt("42px")); // null
  console.log('Q6 ""      ->', safeParseInt("")); // null
}
