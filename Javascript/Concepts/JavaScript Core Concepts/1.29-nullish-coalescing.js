/**
 * @Topic 1.29 Nullish Coalescing (??)
 * @Summary Fallback only on `null` or `undefined`, `??` vs `||`, operator
 *   precedence rules with `&&`/`||`, and nullish assignment (`??=`).
 */

console.log("=== 1.29 Nullish Coalescing (??) ===");

// -----------------------------------------------------------------------------
// Q1: What is the Nullish Coalescing operator (`??`), and how does it differ
//     from logical OR (`||`)?
// Answer:
// - `a ?? b` returns `b` ONLY if `a` is `null` or `undefined` (nullish).
// - `a || b` returns `b` if `a` is ANY falsy value (`false`, `0`, `-0`, `0n`,
//   `""`, `NaN`, `null`, `undefined`).
// - Use `??` when `0`, `""`, or `false` are valid intentional values!
// -----------------------------------------------------------------------------
const count = 0;
const label = "";
const isActive = false;

console.log("Q1 count with || vs ??:", count || 10, "|", count ?? 10); // 10 | 0
console.log("Q1 label with || vs ??:", JSON.stringify(label || "N/A"), "|", JSON.stringify(label ?? "N/A")); // "N/A" | ""
console.log("Q1 bool with || vs ??:", isActive || true, "|", isActive ?? true); // true | false

// -----------------------------------------------------------------------------
// Q2: Does `??` short-circuit?
// Answer:
// - Yes. If the left-hand operand is NOT `null` or `undefined`, the right-hand
//   operand is never evaluated.
// -----------------------------------------------------------------------------
function expensiveFallback() {
  console.log("Q2 expensiveFallback executed!");
  return "fallback";
}

const cached = "cached-value";
console.log("Q2 short-circuit:", cached ?? expensiveFallback()); // fallback NOT called

// -----------------------------------------------------------------------------
// Q3: Why is mixing `??` directly with `&&` or `||` without parentheses a
//     SyntaxError?
// Answer:
// - ES2020 explicitly forbids `a || b ?? c` and `a && b ?? c` without grouping
//   parentheses to avoid precedence ambiguity for developers.
// - Always wrap one side in parentheses: `(a || b) ?? c` or `a || (b ?? c)`.
// -----------------------------------------------------------------------------
const x = null;
const y = "";
const grouped = (x || y) ?? "default";
console.log("Q3 grouped (null || '') ?? 'default':", grouped); // ""

try {
  // Using Function constructor to show the SyntaxError safely at runtime
  new Function("return null || 'a' ?? 'b'");
} catch (err) {
  console.log("Q3 ungrouped SyntaxError:", err.name, "-", err.message);
}

// -----------------------------------------------------------------------------
// Q4: What does `NaN ?? "fallback"` evaluate to? (Common trick question!)
// Answer:
// - `NaN`! Although `NaN` is falsy (`NaN || "fallback"` -> `"fallback"`), it is
//   neither `null` nor `undefined`, so `??` preserves `NaN`.
// -----------------------------------------------------------------------------
console.log("Q4 NaN || 'fallback':", NaN || "fallback"); // "fallback"
console.log("Q4 NaN ?? 'fallback':", NaN ?? "fallback"); // NaN

// -----------------------------------------------------------------------------
// Q5: What is Nullish Coalescing Assignment (`??=`) and how does it differ from
//     `obj.prop = obj.prop ?? val`?
// Answer:
// - `x ??= y` only assigns `y` to `x` if `x` is `null` or `undefined`.
// - Unlike `obj.prop = obj.prop ?? y`, `obj.prop ??= y` short-circuits the
//   assignment itself: if `obj.prop` is already defined, no setter is invoked!
// -----------------------------------------------------------------------------
const options = { timeout: 0, retries: undefined };
options.timeout ??= 3000; // stays 0
options.retries ??= 3; // becomes 3
options.baseUrl ??= "https://api.example.com"; // becomes "https://api.example.com"
console.log("Q5 options after ??=:", options);
