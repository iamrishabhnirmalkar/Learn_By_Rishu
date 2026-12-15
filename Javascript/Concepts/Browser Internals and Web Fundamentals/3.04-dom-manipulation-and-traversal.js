/**
 * ============================================================================
 * 3.4 DOM, DOM Manipulation and Traversal — Complete Deep Explanation
 * ============================================================================
 *
 * The DOM (Document Object Model) is NOT your HTML source file — it is a live,
 * in-memory C++ object tree created by the browser's Rendering Engine and
 * exposed to JavaScript via WebIDL bindings.
 *
 * We will break this topic into 6 core concepts:
 *   1. `Node` vs `Element` (The Inheritance Hierarchy & Whitespace Text Nodes)
 *   2. Live `HTMLCollection` vs Static `NodeList` (And the Classic Loop Trap)
 *   3. `textContent` vs `innerText` vs `innerHTML` (Perf, Reflow & XSS)
 *   4. Efficient Bulk Updates (`DocumentFragment`, `append()`, `<template>`)
 *   5. Modern Traversal & Mutation APIs (`closest`, `matches`, `insertAdjacentHTML`)
 *   6. Observing DOM Changes Asynchronously (`MutationObserver`)
 *
 * Followed by:
 *   7. Putting Everything Together (Mini DOM Tree, Query & Batching Engine)
 *   8. Connected Concepts — What to Study Next
 *   9. Test Your Understanding (Quiz + Runnable Verification)
 *
 * Run this file in Node.js:
 *   node 3.04-dom-manipulation-and-traversal.js
 */

"use strict";

// ============================================================================
// CONCEPT 1: `Node` vs `Element` (Why `childNodes` Has Whitespace!)
// ============================================================================
// Every item in the DOM tree inherits from `Node`:
//
//   EventTarget
//     └── Node
//           ├── Document        (nodeType = 9)  -> `document`
//           ├── DocumentFragment(nodeType = 11) -> off-DOM lightweight container
//           ├── Element         (nodeType = 1)  -> `<div>`, `<p>`, `<svg>`
//           ├── Text            (nodeType = 3)  -> text AND indentation/newlines!
//           └── Comment         (nodeType = 8)  -> `<!-- note -->`
//
// Node vs Element Traversal Pairs:
//   +--------------------------+------------------------------+
//   | All Nodes (Text+Comment) | Elements Only (Tags Only)    |
//   +--------------------------+------------------------------+
//   | `node.childNodes`        | `el.children`                |
//   | `node.parentNode`        | `node.parentElement`         |
//   | `node.firstChild`        | `el.firstElementChild`       |
//   | `node.lastChild`         | `el.lastElementChild`        |
//   | `node.nextSibling`       | `el.nextElementSibling`      |
//   | `node.previousSibling`   | `el.previousElementSibling`  |
//   +--------------------------+------------------------------+
//
// Gotcha:
//   `document.documentElement.parentNode` is `document`, whereas
//   `document.documentElement.parentElement` is `null` (because `document` is
//   a Document node, NOT an Element!).

console.log("=== CONCEPT 1: Node vs Element Traversal ===");
{
  function inspectChildren(nodes) {
    const allNodes = nodes.length;
    const elementOnly = nodes.filter((n) => n.nodeType === 1).length;
    return { allNodes, elementOnly, nonElementNodes: allNodes - elementOnly };
  }

  const simulatedUlChildren = [
    { nodeType: 3, value: "\n  " }, // whitespace text node
    { nodeType: 1, tag: "LI" },
    { nodeType: 8, value: "separator" }, // comment node
    { nodeType: 1, tag: "LI" },
  ];
  console.log("<ul> childNodes vs children:", inspectChildren(simulatedUlChildren));
}

// ============================================================================
// CONCEPT 2: Live `HTMLCollection` vs Static `NodeList`
// ============================================================================
// Why do DOM queries behave differently depending on which method you call?
//   - `getElementsByClassName()` / `getElementsByTagName()` / `el.children`:
//     Return a **LIVE `HTMLCollection`**. Whenever the DOM changes, the
//     collection updates automatically in real time!
//   - `querySelectorAll()`:
//     Returns a **STATIC `NodeList`** (a frozen snapshot taken at query time).
//   - Exception to watch out for: `node.childNodes` is technically a `NodeList`,
//     yet it IS **LIVE**!
//
// Classic Live Collection Bug:
//   ```js
//   const items = document.getElementsByClassName("item");
//   for (let i = 0; i < items.length; i++) {
//     items[i].remove(); // Shifts remaining items left -> skips half of them!
//   }
//   ```
//   Even worse: appending a `.item` inside that loop causes an INFINITE LOOP!
//   Fix: Convert to a static array (`[...items]` or `Array.from(items)`), iterate
//   backwards, or use `querySelectorAll(".item")`.

console.log("\n=== CONCEPT 2: Live HTMLCollection Mutation Trap ===");
{
  function demonstrateLiveVsStaticTrap() {
    const liveList = ["item-1", "item-2", "item-3", "item-4"];
    const removedLog = [];

    // Forward loop over a live-mutating list skips every 2nd element!
    for (let i = 0; i < liveList.length; i++) {
      removedLog.push(liveList[i]);
      liveList.splice(i, 1);
    }

    // Static snapshot removes ALL items safely
    const target = ["item-1", "item-2", "item-3", "item-4"];
    for (const item of [...target]) {
      target.splice(target.indexOf(item), 1);
    }

    return {
      removedByBuggyLoop: removedLog,
      leftBehindByBuggyLoop: liveList,
      leftBehindBySnapshot: target,
    };
  }
  console.log(demonstrateLiveVsStaticTrap());
}

// ============================================================================
// CONCEPT 3: `textContent` vs `innerText` vs `innerHTML`
// ============================================================================
//   +---------------+---------------------+--------------------+-------------------+
//   | Property      | HTML Parsing & XSS? | CSS / Layout Aware?| Reflow Risk?      |
//   +---------------+---------------------+--------------------+-------------------+
//   | `textContent` | NO (plain text)     | NO (reads hidden)  | None (very fast)  |
//   | `innerText`   | NO (plain text)     | YES (visible text) | YES (reads layout)|
//   | `innerHTML`   | YES (parses HTML!)  | N/A                | Rebuilds subtree  |
//   +---------------+---------------------+--------------------+-------------------+
//
// Security & Performance Rules:
//   1. Never assign untrusted user input to `innerHTML` (`<img src=x onerror=...>`)
//      — that creates an XSS vulnerability. Use `textContent`!
//   2. Reading `innerText` asks the Rendering Engine "what is visually visible
//      with CSS `display`, `visibility`, and `text-transform`?" — which can
//      trigger a **Forced Synchronous Reflow**!
//   3. Avoid `el.innerHTML += "<li>...</li>"` inside loops: it serializes the
//      entire existing subtree to string, wipes all existing child DOM nodes AND
//      their attached event listeners, and re-parses everything from scratch!

console.log("\n=== CONCEPT 3: XSS-Safe Text Escaping vs Unsafe HTML ===");
{
  function escapeHtml(untrusted) {
    return String(untrusted)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const maliciousInput = `<img src=x onerror="stealCookies()">`;
  console.log("Unsafe innerHTML :", maliciousInput);
  console.log("Safe text/escaped:", escapeHtml(maliciousInput));
}

// ============================================================================
// CONCEPT 4: Efficient Bulk Updates (`DocumentFragment`, `append`, `<template>`)
// ============================================================================
// Appending 1,000 rows directly to the live DOM inside a loop forces the
// browser to run 1,000 separate tree insertions (and if you read layout in the
// loop, 1,000 reflows!).
//
// Better Techniques:
//   1. `DocumentFragment`: An off-DOM container (`document.createDocumentFragment()`).
//      Appending 1,000 `<li>` elements to the fragment touches zero live DOM.
//      Calling `ul.append(frag)` moves ALL 1,000 children into `ul` in ONE
//      operation (and leaves the fragment empty!).
//   2. `ul.append(...nodes)`: Modern variadic API (accepts Nodes and safe Strings).
//   3. `<template>` + `tpl.content.cloneNode(true)`: Pre-parsed inert DOM subtree
//      cloned rapidly for repeated cards.
//   4. List Virtualization (Windowing): For 50,000+ rows, only mount the ~20
//      rows currently visible in the viewport.

console.log("\n=== CONCEPT 4: Guarded DocumentFragment Batch Insertion ===");
{
  function appendItemsSafely(containerSelector, labels) {
    if (typeof document === "undefined") {
      return `Guarded (Node.js): would batch-insert ${labels.length} <li> nodes via DocumentFragment.`;
    }
    const container = document.querySelector(containerSelector);
    if (!container) return "Container not found";
    const frag = document.createDocumentFragment();
    for (const label of labels) {
      const li = document.createElement("li");
      li.textContent = label;
      frag.appendChild(li);
    }
    container.append(frag);
    return `Inserted ${labels.length} nodes in 1 DOM append.`;
  }

  console.log(appendItemsSafely("#todo-list", ["Row 1", "Row 2", "Row 3"]));
}

// ============================================================================
// CONCEPT 5: Modern Traversal & Insertion APIs
// ============================================================================
//   - `el.matches(selector)`: Checks whether `el` itself matches a CSS selector.
//   - `el.closest(selector)`: Walks UP from `el` (including `el` itself!) to
//     find the nearest matching ancestor Element (cornerstone of Event Delegation).
//   - `el.insertAdjacentHTML(pos, html)`: Inserts parsed HTML at `'beforebegin'`,
//     `'afterbegin'`, `'beforeend'`, or `'afterend'` WITHOUT destroying existing
//     sibling DOM nodes or event listeners.
//   - `parent.append(...)`, `prepend(...)`, `el.before(...)`, `el.after(...)`,
//     `el.replaceWith(...)`, `el.remove()`: Cleaner than `parentNode.removeChild`.

// ============================================================================
// CONCEPT 6: Observing DOM Changes with `MutationObserver`
// ============================================================================
// Older synchronous Mutation Events (`DOMNodeInserted`) fired synchronously on
// every single mutation and crippled page performance (now deprecated/removed).
//
// `MutationObserver` batches all DOM mutations that occurred in the current
// synchronous turn and delivers a `MutationRecord[]` array asynchronously as a
// **Microtask** right after the script yields!
//
//   - Options: `{ childList: true, attributes: true, subtree: true, characterData: true }`
//   - Always call `observer.disconnect()` on teardown to prevent memory leaks!

console.log("\n=== CONCEPT 5 & 6: Guarded MutationObserver Check ===");
{
  function createDomWatcher(targetNode, onMutations) {
    if (typeof MutationObserver === "undefined") {
      return {
        mode: "Node.js (MutationObserver guarded)",
        observe: () => "Skipped attaching browser MutationObserver",
        disconnect: () => {},
      };
    }
    const observer = new MutationObserver(onMutations);
    observer.observe(targetNode, { childList: true, attributes: true, subtree: true });
    return observer;
  }

  const watcher = createDomWatcher(null, () => {});
  console.log("Watcher status:", watcher.mode, "->", watcher.observe());
}

// ============================================================================
// SECTION 7: Putting Everything Together
// ============================================================================
// Let's build a runnable `MiniNode` DOM engine supporting `Node` vs `Element`,
// live `children` vs `childNodes`, `textContent`, `matches()`, `closest()`, and
// `DocumentFragment`-style batch insertion.
//
//   +-------------------------+-----------------------------------------------+
//   | DOM Concept             | Demonstrated in MiniNode Below                |
//   +-------------------------+-----------------------------------------------+
//   | Node vs Element         | `nodeType` 1 (Element) vs 3 (Text)            |
//   | Live collections        | `childNodes` vs filtered `children`           |
//   | `closest()` / `matches()`| Ancestor selector walk from leaf node        |
//   | Fragment batching       | `nodeType = 11` transfers children in 1 step  |
//   +-------------------------+-----------------------------------------------+

console.log("\n=== SECTION 7: Putting Everything Together ===");
{
  class MiniNode {
    constructor(nodeType, tagOrText, attrs = {}) {
      this.nodeType = nodeType; // 1 = Element, 3 = Text, 11 = DocumentFragment
      this.tagName = nodeType === 1 ? tagOrText.toUpperCase() : null;
      this.textValue = nodeType === 3 ? tagOrText : "";
      this.attrs = attrs;
      this.parentNode = null;
      this._children = [];
    }

    get childNodes() {
      return this._children;
    }

    get children() {
      return this._children.filter((n) => n.nodeType === 1);
    }

    append(...nodes) {
      for (const node of nodes) {
        if (node.nodeType === 11) {
          // DocumentFragment transfers its children and empties itself
          while (node._children.length > 0) {
            const child = node._children.shift();
            child.parentNode = this;
            this._children.push(child);
          }
        } else {
          node.parentNode = this;
          this._children.push(node);
        }
      }
    }

    matches(selector) {
      if (this.nodeType !== 1) return false;
      if (selector.startsWith(".")) {
        const cls = selector.slice(1);
        return (this.attrs.class || "").split(/\s+/).includes(cls);
      }
      return this.tagName === selector.toUpperCase();
    }

    closest(selector) {
      let curr = this;
      while (curr) {
        if (curr.matches(selector)) return curr;
        curr = curr.parentNode;
      }
      return null;
    }

    get textContent() {
      if (this.nodeType === 3) return this.textValue;
      return this._children.map((c) => c.textContent).join("");
    }
  }

  const card = new MiniNode(1, "div", { class: "card active" });
  const frag = new MiniNode(11, "#fragment");
  const title = new MiniNode(1, "h2", { class: "card-title" });
  title.append(new MiniNode(3, "DOM Internals"));

  frag.append(new MiniNode(3, "  "), title);
  card.append(frag);

  console.log("Fragment children left after append:", frag.childNodes.length); // 0
  console.log("Card childNodes (includes Text)   :", card.childNodes.length); // 2
  console.log("Card children (Elements only)     :", card.children.length); // 1
  console.log("title.closest('.card').tagName    :", title.closest(".card")?.tagName);
  console.log("card.textContent                  :", JSON.stringify(card.textContent));
}

// ============================================================================
// SECTION 8: Connected Concepts — What to Study Next
// ============================================================================
//   1. Reflow, Repaint & Compositing      (See 3.03-reflow-repaint-and-compositing.js)
//   2. Virtual DOM & Reconciliation      (See 3.05-virtual-dom-and-dom-vs-virtual-dom.js)
//   3. Events, Bubbling & Delegation     (See 3.06-events-bubbling-capturing-delegation-propagation.js)
//   4. V8 GC & Detached DOM Memory Leaks (See 3.07-javascript-parsing-and-execution.js)

// ============================================================================
// SECTION 9: Test Your Understanding (Predict Output Before Running!)
// ============================================================================
// Q1: What is the difference between `el.childNodes` and `el.children`?
//     -> `childNodes` returns a live NodeList of ALL nodes (Elements, Text
//        whitespace, Comments); `children` returns a live HTMLCollection of
//        Elements only.
//
// Q2: Which collection returned by `document.querySelectorAll()` is static vs live?
//     -> Static `NodeList` (mutations after the query do not change its items).
//
// Q3: Why can reading `el.innerText` hurt frame rate inside a loop?
//     -> `innerText` is CSS/layout-aware, so reading it after DOM writes can
//        force Synchronous Layout (Reflow). Prefer `textContent`.
//
// Q4: What happens to a `DocumentFragment`'s children when you call
//     `parent.append(fragment)`?
//     -> All children are moved into `parent` in one operation and the fragment
//        becomes empty.
//
// Q5 (Coding Challenge): Given a nested `MiniNode`-like object where each node
//     has `tagName` and `parentNode`, write `getDomPath(node)` returning an
//     array of tag names from root down to `node`.

console.log("\n=== SECTION 9: Quiz Verification ===");
{
  function getDomPath(node) {
    const path = [];
    let curr = node;
    while (curr) {
      if (curr.tagName) path.unshift(curr.tagName);
      curr = curr.parentNode;
    }
    return path;
  }

  const root = { tagName: "HTML", parentNode: null };
  const body = { tagName: "BODY", parentNode: root };
  const btn = { tagName: "BUTTON", parentNode: body };
  console.log("DOM path:", getDomPath(btn).join(" > ")); // HTML > BODY > BUTTON
}
