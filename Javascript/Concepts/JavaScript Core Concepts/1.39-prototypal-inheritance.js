/**
 * ============================================================================
 * 1.39 Prototypal Inheritance — Complete Deep Explanation
 * ============================================================================
 *
 * Even though ES6 gave us `class` and `extends`, JavaScript's runtime engine
 * still implements inheritance exclusively through prototypal delegation links.
 * Knowing how `Object.create()`, ES5 constructor inheritance, `new`, and
 * `instanceof` work under the hood ensures you truly master JS OOP.
 *
 * We will break this topic into 6 core concepts:
 *   1. Prototypal Delegation (OLOO) via `Object.create()`
 *   2. ES5 Constructor Inheritance: The 3 Mandatory Steps (and 2 Classic Bugs)
 *   3. How the `new` Operator Works Internally + Writing `myNew()`
 *   4. How `instanceof` Works + `isPrototypeOf()` + `Symbol.hasInstance`
 *   5. Dynamic `this` Binding on Inherited Prototype Methods
 *   6. `Object.setPrototypeOf()` Performance Cost & Multi-Level Chains
 *
 * Followed by:
 *   7. Putting Everything Together
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 1.39-prototypal-inheritance.js
 */

// ============================================================================
// CONCEPT 1: Prototypal Delegation (OLOO — Objects Linked to Other Objects)
// ============================================================================
// In classical OOP, classes are blueprints copied into instances.
// In JavaScript, an object can inherit DIRECTLY from another object without
// any constructor function or `class` keyword at all using `Object.create(proto)`.
//
// How `Object.create(proto)` works:
//   Creates a brand-new empty object `{}` whose `[[Prototype]]` is set directly
//   to `proto`!
//
//   dog { name: "Buddy" } --[[Prototype]]--> animalProto { eat() } --[[Prototype]]--> Object.prototype

console.log("=== CONCEPT 1: Direct Object Delegation with Object.create ===");
{
  const animalProto = {
    eat() {
      return `${this.name} is eating`;
    },
  };

  const dog = Object.create(animalProto);
  dog.name = "Buddy";
  dog.bark = function () {
    return `${this.name} says Woof!`;
  };

  console.log("dog.eat() :", dog.eat()); // "Buddy is eating"
  console.log("dog.bark():", dog.bark()); // "Buddy says Woof!"
  console.log("animalProto.isPrototypeOf(dog):", animalProto.isPrototypeOf(dog)); // true
}

// ============================================================================
// CONCEPT 2: ES5 Constructor Inheritance — 3 Mandatory Steps & 2 Classic Bugs
// ============================================================================
// Before ES6 `class ... extends ...`, inheriting `Child` from `Parent`
// required 3 exact steps:
//
//   Step 1 (Inside Child): `Parent.call(this, ...args)`
//     Runs Parent's constructor on the new Child instance so `this.name` etc.
//     become OWN properties on each Child instance.
//
//   Step 2 (Link Prototypes): `Child.prototype = Object.create(Parent.prototype)`
//     Creates a new prototype object for Child that delegates to `Parent.prototype`.
//     * WHY NOT `Child.prototype = Parent.prototype`?
//       Then modifying `Child.prototype.speak` would OVERWRITE `Parent.prototype.speak`!
//     * WHY NOT `Child.prototype = new Parent()`?
//       That executes `Parent()` prematurely with missing args and pollutes
//       `Child.prototype` with stray instance properties like `name: undefined`!
//
//   Step 3 (Restore Constructor): `Child.prototype.constructor = Child`
//     Because Step 2 replaced `Child.prototype` with a fresh object, `.constructor`
//     would point to `Parent` unless restored (preferably non-enumerable!).

console.log("\n=== CONCEPT 2: ES5 Constructor Inheritance ===");
{
  function Animal(name) {
    this.name = name;
  }
  Animal.prototype.speak = function () {
    return `${this.name} makes a sound`;
  };

  function Cat(name, indoor) {
    Animal.call(this, name); // Step 1: inherit own properties
    this.indoor = indoor;
  }
  Cat.prototype = Object.create(Animal.prototype); // Step 2: link prototypes
  Object.defineProperty(Cat.prototype, "constructor", {
    value: Cat,
    writable: true,
    configurable: true,
  }); // Step 3: restore non-enumerable constructor

  Cat.prototype.speak = function () {
    // Override with optional parent delegation:
    return `${this.name} meows (parent: "${Animal.prototype.speak.call(this)}")`;
  };

  const kitty = new Cat("Luna", true);
  console.log("kitty.speak()        :", kitty.speak());
  console.log("kitty.constructor    :", kitty.constructor.name); // "Cat"
  console.log("kitty instanceof Cat :", kitty instanceof Cat); // true
  console.log("kitty instanceof Animal:", kitty instanceof Animal); // true
}

// ============================================================================
// CONCEPT 3: How the `new` Operator Works Internally (`myNew`)
// ============================================================================
// Calling `new Fn(...args)` executes 4 precise steps in the ECMAScript spec:
//   1. Create a fresh object whose `[[Prototype]]` is `Fn.prototype`
//      (if `Fn.prototype` is not an object, fall back to `Object.prototype`).
//   2. Invoke `Fn` with `this` bound to that fresh object and pass `...args`.
//   3. Check the return value of `Fn`:
//      - If `Fn` explicitly returns a non-null `object` or `function`, `new`
//        returns THAT value instead!
//      - If `Fn` returns a primitive (e.g. `return 42;` or `return "hi";`) or
//        nothing (`undefined`), `new` ignores it and returns the fresh object!

console.log("\n=== CONCEPT 3: Custom myNew() Implementation ===");
{
  function myNew(Constructor, ...args) {
    if (typeof Constructor !== "function") {
      throw new TypeError(`${Constructor} is not a constructor`);
    }
    const proto =
      Constructor.prototype !== null &&
      (typeof Constructor.prototype === "object" ||
        typeof Constructor.prototype === "function")
        ? Constructor.prototype
        : Object.prototype;

    const instance = Object.create(proto);
    const result = Constructor.apply(instance, args);

    const isObject =
      result !== null &&
      (typeof result === "object" || typeof result === "function");
    return isObject ? result : instance;
  }

  function Box(label) {
    this.label = label;
    return 123; // Primitive return is ignored by `new`!
  }
  Box.prototype.describe = function () {
    return `Box(${this.label})`;
  };

  function OverrideBox() {
    this.ignored = true;
    return { custom: "returned object wins!" };
  }

  const b = myNew(Box, "Books");
  const ob = myNew(OverrideBox);
  console.log("myNew Box:", b.describe(), "| instanceof Box:", b instanceof Box); // Box(Books) | true
  console.log("myNew OverrideBox:", ob); // { custom: 'returned object wins!' }
}

// ============================================================================
// CONCEPT 4: `instanceof` Internals, `isPrototypeOf`, & `Symbol.hasInstance`
// ============================================================================
// How `obj instanceof Constructor` works (unless customized via `Symbol.hasInstance`):
//   1. If `obj` is a primitive (not an object), immediately return `false`!
//   2. Walk `proto = Object.getPrototypeOf(obj)` upward until `null`:
//        if `proto === Constructor.prototype`, return `true`.
//   3. If the chain reaches `null`, return `false`.
//
// Difference vs `protoObj.isPrototypeOf(obj)`:
//   `isPrototypeOf` checks directly if an arbitrary prototype object sits in
//   `obj`'s chain — no constructor function needed (great for `Object.create`).

console.log("\n=== CONCEPT 4: myInstanceOf & Symbol.hasInstance ===");
{
  function myInstanceOf(obj, Constructor) {
    if (obj === null || (typeof obj !== "object" && typeof obj !== "function")) {
      return false;
    }
    let current = Object.getPrototypeOf(obj);
    while (current !== null) {
      if (current === Constructor.prototype) return true;
      current = Object.getPrototypeOf(current);
    }
    return false;
  }

  console.log("myInstanceOf([], Array) :", myInstanceOf([], Array)); // true
  console.log("myInstanceOf([], Object):", myInstanceOf([], Object)); // true
  console.log("myInstanceOf('hi', String):", myInstanceOf("hi", String)); // false (primitive!)

  // Customizing `instanceof` with Symbol.hasInstance
  class EvenNumber {
    static [Symbol.hasInstance](val) {
      return typeof val === "number" && val % 2 === 0;
    }
  }
  console.log("4 instanceof EvenNumber:", 4 instanceof EvenNumber); // true
  console.log("5 instanceof EvenNumber:", 5 instanceof EvenNumber); // false
}

// ============================================================================
// CONCEPT 5: Dynamic `this` in Inherited Prototype Methods
// ============================================================================
// Even when a method is defined high up on a parent prototype, `this` inside
// that method is NOT the parent prototype — it is the RECEIVER object on the
// left of the dot when called (`child.method()` -> `this === child`)!
//
// That's why writing `this.score++` inside an inherited method writes `score`
// as an OWN property onto the child instance rather than mutating the parent!

console.log("\n=== CONCEPT 5: Receiver `this` on Inherited Methods ===");
{
  const basePlayer = {
    score: 0,
    winRound() {
      // Reads `this.score` from prototype (0) on first call, then writes
      // `this.score = 1` as an OWN property on `p1`!
      this.score += 1;
    },
  };

  const p1 = Object.create(basePlayer);
  const p2 = Object.create(basePlayer);
  p1.winRound();
  p1.winRound();

  console.log("p1.score (own):", p1.score, "| hasOwn?", Object.hasOwn(p1, "score")); // 2 | true
  console.log("p2.score (still inherited):", p2.score, "| hasOwn?", Object.hasOwn(p2, "score")); // 0 | false
}

// ============================================================================
// CONCEPT 6: `Object.setPrototypeOf()` Performance Warning
// ============================================================================
// Avoid `Object.setPrototypeOf(obj, proto)` in hot code paths!
// JS engines (V8) optimize property lookups using hidden classes (Shapes) and
// Inline Caches (ICs). Mutating an existing object's `[[Prototype]]` at runtime
// invalidates those hidden-class assumptions across the object and its chain.
// Always link prototypes at creation time using `Object.create(proto)` or `class`.

console.log("\n=== CONCEPT 6: Prefer Object.create Over setPrototypeOf ===");
{
  const rolePermissions = { canRead: true };
  const guest = Object.create(rolePermissions);
  guest.username = "visitor_1";
  console.log("Fast Object.create object:", guest.username, "canRead:", guest.canRead);
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// A 3-level ES5 prototype hierarchy: `Entity` -> `User` -> `AdminUser`.
//
// Concept Summary Table:
//   +----------------------------------+-----------------------------------------+
//   | Mechanism                        | Role                                    |
//   +----------------------------------+-----------------------------------------+
//   | `Object.create(proto)`           | Direct object-to-object delegation      |
//   | `Parent.call(this, ...args)`     | Copy parent own properties to child     |
//   | `Object.create(Parent.prototype)`| Link prototype chain without calling Fn |
//   | `new Fn()`                       | Allocate + bind `this` + return object  |
//   | `obj instanceof Ctor`            | Walks `[[Prototype]]` for `Ctor.prototype` |
//   +----------------------------------+-----------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  function Entity(id) {
    this.id = id;
  }
  Entity.prototype.getId = function () {
    return `#${this.id}`;
  };

  function User(id, name) {
    Entity.call(this, id);
    this.name = name;
  }
  User.prototype = Object.create(Entity.prototype);
  User.prototype.constructor = User;
  User.prototype.summary = function () {
    return `${this.name} (${this.getId()})`;
  };

  function AdminUser(id, name, permissions) {
    User.call(this, id, name);
    this.permissions = permissions;
  }
  AdminUser.prototype = Object.create(User.prototype);
  AdminUser.prototype.constructor = AdminUser;
  AdminUser.prototype.can = function (perm) {
    return this.permissions.includes(perm);
  };

  const admin = new AdminUser(101, "Rishu", ["deploy", "ban"]);
  console.log("Summary:", admin.summary());
  console.log("Can deploy?", admin.can("deploy"));
  console.log(
    "Chain checks (Admin, User, Entity):",
    admin instanceof AdminUser,
    admin instanceof User,
    admin instanceof Entity
  );
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Prototype Foundations         (See 1.38-prototype.js)
//   2. ES6 Classes & Inheritance     (See 1.40-classes-and-inheritance.js)
//   3. The `this` Keyword            (See 1.20-the-this-keyword.js)
//   4. call(), apply(), & bind()     (See 1.21-call-apply-bind.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: Why is `Child.prototype = Parent.prototype` a bug in ES5 inheritance?
//     -> They point to the exact same object, so adding methods to `Child.prototype`
//        mutates `Parent.prototype` for all `Parent` instances too!
//
// Q2: What happens if a constructor function explicitly executes `return { a: 1 };`
//     when invoked with `new`?
//     -> `new` returns `{ a: 1 }` instead of the newly created `this` instance!
//
// Q3: What happens if a constructor executes `return "hello";` with `new`?
//     -> Primitives are ignored by `new`, so the newly created `this` instance is returned.
//
// Q4: What does `"hello" instanceof String` return?
//     -> `false`! `"hello"` is a primitive, not an object instance.
//
// Q5: What does `Object.create(proto)` do?
//     -> Creates a new empty object whose `[[Prototype]]` is `proto`.
//
// Q6 (Coding): Write `createChild(parentProto, ownProps)` using `Object.create`
//     and `Object.assign`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  console.log("Q4 'hello' instanceof String:", "hello" instanceof String); // false

  function createChild(parentProto, ownProps) {
    return Object.assign(Object.create(parentProto), ownProps);
  }
  const base = { greet() { return `Hi ${this.name}`; } };
  const child = createChild(base, { name: "Rishu" });
  console.log("Q6 createChild:", child.greet(), "| isPrototypeOf:", base.isPrototypeOf(child));
}
