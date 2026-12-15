/**
 * @Topic 1.20 The this Keyword
 * @Summary The 4 binding rules + arrow lexical binding, precedence order,
 *          strict vs sloppy default binding, and Node CommonJS vs Browser top-level `this`.
 */

// ============================================================================
// Q1 (Conceptual): What are the 4 rules that determine `this` in JS (and priority)?
// ============================================================================
// Explanation:
// For normal functions, `this` is determined at CALL TIME (call-site) by 4 rules,
// listed from HIGHEST to LOWEST precedence:
// 1. `new` Binding: `new Fn()` sets `this` to the newly created object.
// 2. Explicit Binding: `fn.call(obj)`, `fn.apply(obj)`, `fn.bind(obj)`.
// 3. Implicit Binding: `obj.fn()` sets `this` to the object before the dot (`obj`).
// 4. Default Binding: Standalone `fn()` sets `this` to `undefined` (strict mode)
//    or `globalThis` (sloppy mode).
// (Exception: Arrow functions ignore all 4 and capture `this` lexically.)
console.log("--- Q1: The 4 `this` Binding Rules ---");
{
  function showTag(prefix) {
    return `${prefix}: ${this?.tag ?? "NO_THIS"}`;
  }

  const obj = { tag: "Implicit", showTag };
  const explicitObj = { tag: "Explicit" };

  console.log("1. Implicit:", obj.showTag("Rule 3"));
  console.log("2. Explicit:", obj.showTag.call(explicitObj, "Rule 2"));

  function TagMaker(tag) {
    this.tag = tag;
  }
  console.log("3. new:", new TagMaker("NewInstance").tag);

  ("use strict");
  const detached = obj.showTag;
  console.log("4. Default (strict):", detached("Rule 4"));
}

// ============================================================================
// Q2 (Tricky Output): Precedence Battle — `new` vs `bind()` vs Implicit
// ============================================================================
// Explanation:
// `new` overrides `bind()`! Calling `new BoundFn()` creates a brand-new `this`
// instead of using the `bind()` object, while still preserving bound arguments.
console.log("--- Q2: `new` Overrides `bind()` ---");
{
  function Person(name) {
    this.name = name;
  }

  const obj = { name: "BoundObj" };
  const BoundPerson = Person.bind(obj);

  BoundPerson("Alice");
  console.log("After BoundPerson('Alice'), obj.name:", obj.name); // "Alice"

  const instance = new BoundPerson("Bob");
  console.log("instance.name:", instance.name); // "Bob"
  console.log("obj.name unchanged by `new`:", obj.name); // still "Alice"
}

// ============================================================================
// Q3 (Tricky Output): Implicit Binding Loss (Detached Method / Callback)
// ============================================================================
// Explanation:
// Assigning `const fn = obj.method` or passing `obj.method` as an argument
// strips away the `obj.` call-site context!
console.log("--- Q3: Implicit Binding Loss ---");
{
  const service = {
    id: 42,
    getId() {
      "use strict";
      return this?.id;
    },
  };

  const ref = service.getId;
  console.log("service.getId():", service.getId()); // 42
  console.log("ref():", ref()); // undefined (lost `this`)
  // Comma/parenthesized assignment also strips implicit binding:
  console.log("(0, service.getId)():", (0, service.getId)()); // undefined
}

// ============================================================================
// Q4 (Tricky Output): Nested Object Methods & Chained Dots
// ============================================================================
// Explanation:
// Only the IMMEDIATE object to the left of the dot at the call-site becomes `this`.
console.log("--- Q4: Chained Property Access `a.b.fn()` ---");
{
  const company = {
    name: "Acme",
    team: {
      name: "Core",
      who() {
        return this.name;
      },
    },
  };

  console.log("company.team.who():", company.team.who()); // "Core" (NOT "Acme")
}

// ============================================================================
// Q5 (Conceptual + Output): Top-level `this` in Browser vs Node.js CommonJS vs ESM
// ============================================================================
// Explanation:
// - Browser non-module script: top-level `this === window`.
// - ES Module (`import`/`export`): top-level `this === undefined`.
// - Node.js CommonJS file: top-level `this === module.exports` (`{}`).
// - Inside a sloppy standalone function: `this === globalThis`.
console.log("--- Q5: Environment Differences for `this` ---");
{
  function sloppyStandalone() {
    return this === globalThis;
  }
  function strictStandalone() {
    "use strict";
    return this;
  }

  console.log("Sloppy function `this === globalThis`:", sloppyStandalone()); // true
  console.log("Strict function `this`:", strictStandalone()); // undefined
}

// ============================================================================
// Q6 (Tricky Output): Multi-Layer `this` Puzzle (Classic Interview Question)
// ============================================================================
// Explanation:
// Trace regular vs arrow methods inside an object literal.
console.log("--- Q6: Classic Mixed Regular/Arrow `this` Puzzle ---");
{
  const shape = {
    radius: 10,
    diameter() {
      return this.radius * 2;
    },
    perimeter: () => 2 * Math.PI * (this?.radius ?? 0),
  };

  console.log("shape.diameter():", shape.diameter()); // 20
  console.log("shape.perimeter():", shape.perimeter()); // 0 (arrow `this` is outer, not `shape`)
}
