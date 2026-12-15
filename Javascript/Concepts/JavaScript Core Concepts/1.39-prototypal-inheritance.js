/**
 * @Topic 1.39 Prototypal Inheritance
 * @Summary Object.create(), constructor-function inheritance with
 *   `call` + `Object.create`, `instanceof` mechanics, and `new` operator internals.
 */

console.log("=== 1.39 Prototypal Inheritance ===");

// -----------------------------------------------------------------------------
// Q1: What is Prototypal Inheritance and how does it differ from Classical
//     (class-based) inheritance?
// Answer:
// - In JavaScript, objects inherit directly from other objects via their
//   `[[Prototype]]` delegation link rather than copying blueprint classes.
// - Even ES6 `class` syntax is syntactic sugar over prototypal inheritance!
// -----------------------------------------------------------------------------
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
console.log("Q1 OLOO (Object.create):", dog.eat(), "|", dog.bark());

// -----------------------------------------------------------------------------
// Q2: How do you implement constructor-function inheritance in ES5 (before `class`)?
// Answer:
// 1. Inside Child constructor: call `Parent.call(this, ...args)` to inherit
//    instance properties.
// 2. Link prototypes: `Child.prototype = Object.create(Parent.prototype)` (do
//    NOT do `Child.prototype = new Parent()`, which runs Parent with missing args,
//    and do NOT do `Child.prototype = Parent.prototype`, which shares mutations!).
// 3. Restore constructor reference: `Child.prototype.constructor = Child`.
// -----------------------------------------------------------------------------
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
Cat.prototype = Object.create(Animal.prototype); // Step 2: link prototype chain
Cat.prototype.constructor = Cat; // Step 3: restore constructor

Cat.prototype.speak = function () {
  return `${this.name} meows`;
};

const kitty = new Cat("Luna", true);
console.log("Q2 Cat speak:", kitty.speak());
console.log("Q2 instanceof Cat & Animal:", kitty instanceof Cat, kitty instanceof Animal); // true true

// -----------------------------------------------------------------------------
// Q3: How does the `new` operator work under the hood? (Write `myNew`!)
// Answer:
// Calling `new Fn(...args)` performs 4 steps:
// 1. Creates a fresh empty object `{}` whose `[[Prototype]]` is `Fn.prototype`.
// 2. Executes `Fn.apply(obj, args)` so `this` inside `Fn` points to `obj`.
// 3. If `Fn` explicitly returns a non-null object/function, return that value;
//    otherwise return `obj`.
// -----------------------------------------------------------------------------
function myNew(Constructor, ...args) {
  const instance = Object.create(Constructor.prototype);
  const result = Constructor.apply(instance, args);
  return result !== null && (typeof result === "object" || typeof result === "function")
    ? result
    : instance;
}

const customCat = myNew(Cat, "Milo", false);
console.log("Q3 myNew instance:", customCat.name, customCat instanceof Cat, customCat.speak());

// -----------------------------------------------------------------------------
// Q4: How does `instanceof` work internally, and how does it differ from
//     `isPrototypeOf()`?
// Answer:
// - `obj instanceof Constructor` checks whether `Constructor.prototype` appears
//   anywhere in `obj`'s `[[Prototype]]` chain (can also be customized via
//   `Symbol.hasInstance`).
// - `proto.isPrototypeOf(obj)` checks directly whether `proto` object appears in
//   `obj`'s prototype chain (no constructor function required!).
// -----------------------------------------------------------------------------
console.log("Q4 Animal.prototype.isPrototypeOf(kitty):", Animal.prototype.isPrototypeOf(kitty)); // true
console.log("Q4 animalProto.isPrototypeOf(dog):", animalProto.isPrototypeOf(dog)); // true

// -----------------------------------------------------------------------------
// Q5: Why is `Object.setPrototypeOf(obj, proto)` discouraged in hot paths?
// Answer:
// - Changing an object's prototype at runtime invalidates JS engine hidden
//   classes (inline caches) and significantly degrades property-access speed.
// - Prefer `Object.create(proto)` at creation time instead.
// -----------------------------------------------------------------------------
const base = { role: "guest" };
const fastObj = Object.create(base);
fastObj.id = 1;
console.log("Q5 fastObj inherited role:", fastObj.role); // "guest"
