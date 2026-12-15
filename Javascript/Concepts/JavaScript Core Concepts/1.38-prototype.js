/**
 * @Topic 1.38 Prototype
 * @Summary `[[Prototype]]` vs `.prototype`, `Object.getPrototypeOf`, prototype
 *   chain lookup, `Object.prototype` end of chain (`null`), and shadowing.
 */

console.log("=== 1.38 Prototype ===");

// -----------------------------------------------------------------------------
// Q1: What is a prototype in JavaScript, and what is the difference between
//     `[[Prototype]]` (`__proto__`) and `Function.prototype`?
// Answer:
// - Every JS object has an internal hidden link `[[Prototype]]` pointing to
//   another object (or `null`), inspected safely via `Object.getPrototypeOf(obj)`
//   (avoid deprecated `__proto__` in production code).
// - `Fn.prototype` is a property ONLY on constructor functions (not arrow
//   functions!): when you call `new Fn()`, the newly created instance's
//   `[[Prototype]]` is linked to `Fn.prototype`.
// -----------------------------------------------------------------------------
function Person(name) {
  this.name = name;
}
Person.prototype.greet = function () {
  return `Hi, I'm ${this.name}`;
};

const p1 = new Person("Rishu");
console.log("Q1 getPrototypeOf(p1) === Person.prototype:", Object.getPrototypeOf(p1) === Person.prototype); // true
console.log("Q1 Person.prototype.constructor === Person:", Person.prototype.constructor === Person); // true
console.log("Q1 p1.greet():", p1.greet());

// -----------------------------------------------------------------------------
// Q2: How does the Prototype Chain lookup work, and where does it end?
// Answer:
// - When accessing `obj.prop`, JS first checks `obj`'s own properties.
// - If not found, it walks up `[[Prototype]]` -> `Parent.prototype` ->
//   `Object.prototype` -> `null`.
// - If still not found when reaching `null`, property lookup returns `undefined`.
// -----------------------------------------------------------------------------
console.log("Q2 p1.toString exists via Object.prototype:", typeof p1.toString); // "function"
console.log("Q2 top of chain:", Object.getPrototypeOf(Object.prototype)); // null
console.log("Q2 missing property:", p1.nonExistent); // undefined

// -----------------------------------------------------------------------------
// Q3: What happens with property shadowing when you assign to a property that
//     exists on the prototype?
// Answer:
// - Reading `instance.shared` reads from the prototype.
// - Writing `instance.shared = "new"` creates a NEW OWN property on `instance`
//   that SHADOWS the prototype property without modifying the prototype itself
//   (unless the prototype property is a read-only data property or a setter).
// -----------------------------------------------------------------------------
Person.prototype.species = "Human";
const p2 = new Person("Sam");
p2.species = "Cyborg"; // Creates own property on p2

console.log("Q3 p2.species (own):", p2.species, "| hasOwn:", Object.hasOwn(p2, "species")); // Cyborg | true
console.log("Q3 p1.species (prototype intact):", p1.species, "| hasOwn:", Object.hasOwn(p1, "species")); // Human | false

// -----------------------------------------------------------------------------
// Q4: Do arrow functions and `Object.create(null)` objects have prototypes?
// Answer:
// - Arrow functions do NOT have a `.prototype` property (`arrowFn.prototype` is
//   `undefined`) and cannot be called with `new`.
// - `Object.create(null)` creates a dictionary object with `[[Prototype]] === null`,
//   so it has NO inherited methods like `toString` or `hasOwnProperty`.
// -----------------------------------------------------------------------------
const arrow = () => {};
console.log("Q4 arrow.prototype:", arrow.prototype); // undefined

const dict = Object.create(null);
dict.key = "value";
console.log("Q4 dict prototype:", Object.getPrototypeOf(dict)); // null
console.log("Q4 dict.toString:", dict.toString); // undefined

// -----------------------------------------------------------------------------
// Q5: Why should methods be attached to `Constructor.prototype` instead of
//     inside the constructor function (`this.method = ...`)?
// Answer:
// - Putting `this.greet = function() {}` inside the constructor creates a brand
//   new function object in memory for EVERY instance.
// - Putting `Person.prototype.greet = function() {}` shares ONE function across
//   all instances, saving memory and enabling live prototype updates.
// -----------------------------------------------------------------------------
const a = new Person("A");
const b = new Person("B");
console.log("Q5 shared method reference:", a.greet === b.greet); // true
