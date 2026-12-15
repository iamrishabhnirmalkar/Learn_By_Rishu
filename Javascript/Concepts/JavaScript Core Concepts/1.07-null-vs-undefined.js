/**
 * @Topic 1.7 null vs undefined
 * @Summary Semantic difference, typeof quirk, default parameter behavior,
 *          JSON serialization, and numeric coercion differences.
 */

// ============================================================================
// Q1 (Conceptual): What is the semantic and technical difference between `null` and `undefined`?
// ============================================================================
// Explanation:
// - `undefined`: A variable has been declared but not assigned a value, a missing
//   function argument, a missing object property, or an implicit `return`.
//   `typeof undefined === "undefined"`.
// - `null`: An explicit, intentional assignment representing "no value" / "empty object".
//   `typeof null === "object"` (famous historical JS bug).
console.log("--- Q1: Semantics & typeof ---");
{
  let uninitialized;
  const explicitlyEmpty = null;
  const obj = { a: 1 };
  function noReturn() {}

  console.log("uninitialized:", uninitialized, "| typeof:", typeof uninitialized);
  console.log("explicitlyEmpty:", explicitlyEmpty, "| typeof:", typeof explicitlyEmpty);
  console.log("missing property:", obj.b);
  console.log("noReturn():", noReturn());
}

// ============================================================================
// Q2 (Tricky Output): Default Parameters & Destructuring with `null` vs `undefined`
// ============================================================================
// Explanation:
// ES6 default parameters and destructuring defaults ONLY trigger when the value
// is strictly `undefined` — NEVER when it is `null`!
console.log("--- Q2: Default Parameters & Destructuring Trap ---");
{
  function greet(name = "Guest") {
    return `Hello, ${name}!`;
  }

  console.log("greet(undefined):", greet(undefined)); // "Hello, Guest!"
  console.log("greet(null):", greet(null)); // "Hello, null!"

  const { role = "viewer" } = { role: null };
  console.log("Destructured role with null:", role); // null
}

// ============================================================================
// Q3 (Tricky Output): Arithmetic & Coercion differences (`null` vs `undefined`)
// ============================================================================
// Explanation:
// - `Number(null)` is `0`.
// - `Number(undefined)` is `NaN`.
// - Comparisons: `null >= 0` is `true` (coerces `null` to `0`), whereas `null == 0`
//   is `false` (loose equality has a special rule that `null` only equals `null` or `undefined`).
console.log("--- Q3: Numeric Coercion & Relational Comparisons ---");
{
  console.log("null + 1:", null + 1); // 1
  console.log("undefined + 1:", undefined + 1); // NaN

  console.log("null == 0:", null == 0); // false
  console.log("null > 0:", null > 0); // false
  console.log("null >= 0:", null >= 0); // true!
  console.log("undefined >= 0:", undefined >= 0); // false (NaN >= 0)
}

// ============================================================================
// Q4 (Tricky Output): JSON.stringify Behavior with `null` vs `undefined`
// ============================================================================
// Explanation:
// - Object properties with value `undefined` are OMITTED by `JSON.stringify()`.
// - Object properties with value `null` are PRESERVED as `null`.
// - Inside arrays, `undefined` is serialized as `null`!
console.log("--- Q4: JSON Serialization Differences ---");
{
  const data = {
    a: 1,
    b: undefined,
    c: null,
    arr: [1, undefined, null],
  };

  console.log("JSON.stringify:", JSON.stringify(data));
  // {"a":1,"c":null,"arr":[1,null,null]}
}

// ============================================================================
// Q5 (Conceptual + Output): Undeclared vs `undefined`
// ============================================================================
// Explanation:
// Accessing an undeclared variable throws a `ReferenceError` (except inside `typeof`),
// whereas accessing a declared-but-unassigned variable yields `undefined`.
console.log("--- Q5: Undeclared vs Declared-as-undefined ---");
{
  let declaredOnly;
  console.log("declaredOnly:", declaredOnly);
  console.log("typeof neverDeclared:", typeof neverDeclared); // "undefined" (no throw!)

  try {
    console.log(eval("neverDeclared"));
  } catch (err) {
    console.log("Direct access to undeclared throws:", err.name, "-", err.message);
  }
}

// ============================================================================
// Q6 (Practical Coding): Stripping `undefined` vs `null` values from API payloads
// ============================================================================
// Explanation:
// In PATCH/PUT requests, `undefined` usually means "do not update this field",
// whereas `null` explicitly means "clear this field".
console.log("--- Q6: Practical Payload Cleaner ---");
{
  function sanitizePatchPayload(obj) {
    return Object.fromEntries(
      Object.entries(obj).filter(([, value]) => value !== undefined)
    );
  }

  const updateInput = { name: "Asha", bio: null, age: undefined, active: false };
  console.log("Sanitized PATCH payload:", sanitizePatchPayload(updateInput));
  // { name: 'Asha', bio: null, active: false }
}
