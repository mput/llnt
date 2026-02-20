import { describe, expect, test } from "bun:test";
import { processFile } from "./llnt";

describe("processFile", () => {
  test("single ;; llnt comment", () => {
    const input = `(ns foo)
;; llnt rename this function
(defn bar [] ...)
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "rename this function", line: 2, originalLine: 3, context: "(defn bar [] ...)" },
    ]);
    expect(result.text).toBe(`(ns foo)\n(defn bar [] ...)\n`);
  });

  test("multi-line ;; llnt with continuation", () => {
    const input = `(ns foo)
;;llnt refactor this to use
;; a transducer instead
(defn process [coll]
  (map inc (filter even? coll)))
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "refactor this to use\na transducer instead", line: 2, originalLine: 4, context: "(defn process [coll]" },
    ]);
    expect(result.text).toBe(
      `(ns foo)\n(defn process [coll]\n  (map inc (filter even? coll)))\n`
    );
  });

  test("single // llnt comment", () => {
    const input = `const x = 1;
// llnt use const instead of let
let y = 2;
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "use const instead of let", line: 2, originalLine: 3, context: "let y = 2;" },
    ]);
    expect(result.text).toBe(`const x = 1;\nlet y = 2;\n`);
  });

  test("multi-line // llnt with continuation", () => {
    const input = `const x = 1;
//llnt refactor this
// to use a map
// for better perf
function slow() {}
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "refactor this\nto use a map\nfor better perf", line: 2, originalLine: 5, context: "function slow() {}" },
    ]);
    expect(result.text).toBe(`const x = 1;\nfunction slow() {}\n`);
  });

  test("# llnt comment", () => {
    const input = `import os
# llnt add error handling here
def read_file(path):
    return open(path).read()
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "add error handling here", line: 2, originalLine: 3, context: "def read_file(path):" },
    ]);
    expect(result.text).toBe(
      `import os\ndef read_file(path):\n    return open(path).read()\n`
    );
  });

  test("-- llnt comment (SQL)", () => {
    const input = `SELECT * FROM users;
-- llnt add index on email column
CREATE TABLE orders (id INT);
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "add index on email column", line: 2, originalLine: 3, context: "CREATE TABLE orders (id INT);" },
    ]);
    expect(result.text).toBe(
      `SELECT * FROM users;\nCREATE TABLE orders (id INT);\n`
    );
  });

  test("-- llnt does not match --- (YAML separator)", () => {
    const input = `---
title: hello
---llnt this should not match
body: content
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([]);
    expect(result.text).toBe(input);
  });

  test("/* llnt */ single-line block", () => {
    const input = `const x = 1;
/* llnt rename this variable */
const y = 2;
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "rename this variable", line: 2, originalLine: 3, context: "const y = 2;" },
    ]);
    expect(result.text).toBe(`const x = 1;\nconst y = 2;\n`);
  });

  test("/* llnt */ multi-line block", () => {
    const input = `const x = 1;
/*
llnt
extract this into
a helper function
*/
function big() { return 42; }
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "extract this into\na helper function", line: 2, originalLine: 7, context: "function big() { return 42; }" },
    ]);
    expect(result.text).toBe(`const x = 1;\nfunction big() { return 42; }\n`);
  });

  test("<!-- llnt --> block", () => {
    const input = `<div>
<!-- llnt use semantic HTML here -->
<span class="title">Hello</span>
</div>
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "use semantic HTML here", line: 2, originalLine: 3, context: '<span class="title">Hello</span>' },
    ]);
    expect(result.text).toBe(
      `<div>\n<span class="title">Hello</span>\n</div>\n`
    );
  });

  test("multiple comments in one file — correct line numbers", () => {
    const input = `(ns foo)
;; llnt rename this
(defn bar [] ...)
;; llnt add docstring
(defn baz [] ...)
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "rename this", line: 2, originalLine: 3, context: "(defn bar [] ...)" },
      { comment: "add docstring", line: 3, originalLine: 5, context: "(defn baz [] ...)" },
    ]);
    expect(result.text).toBe(
      `(ns foo)\n(defn bar [] ...)\n(defn baz [] ...)\n`
    );
  });

  test("adjacent llnt blocks back-to-back", () => {
    const input = `;; llnt first instruction
;; llnt second instruction
(defn foo [] ...)
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "first instruction", line: 1, originalLine: 2, context: ";; llnt second instruction" },
      { comment: "second instruction", line: 1, originalLine: 3, context: "(defn foo [] ...)" },
    ]);
    expect(result.text).toBe(`(defn foo [] ...)\n`);
  });

  test("file with no llnt — unchanged", () => {
    const input = `(ns foo)
;; regular comment
(defn bar [] ...)
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([]);
    expect(result.text).toBe(input);
  });

  test("llnt inside code string — not matched", () => {
    const input = `const msg = "llnt this is not a comment";
const x = 42;
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([]);
    expect(result.text).toBe(input);
  });

  test("mixed comment styles in one file", () => {
    const input = `line1
;; llnt clojure comment
line2
// llnt js comment
line3
# llnt python comment
line4
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "clojure comment", line: 2, originalLine: 3, context: "line2" },
      { comment: "js comment", line: 3, originalLine: 5, context: "line3" },
      { comment: "python comment", line: 4, originalLine: 7, context: "line4" },
    ]);
    expect(result.text).toBe(`line1\nline2\nline3\nline4\n`);
  });

  test("multi-line ;; llnt followed by code then another llnt", () => {
    const input = `(ns foo)
;;llnt refactor this
;; use atoms
(defn bar [] ...)
(defn mid [] ...)
;; llnt add tests for this
(defn baz [] ...)
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "refactor this\nuse atoms", line: 2, originalLine: 4, context: "(defn bar [] ...)" },
      { comment: "add tests for this", line: 4, originalLine: 7, context: "(defn baz [] ...)" },
    ]);
    expect(result.text).toBe(
      `(ns foo)\n(defn bar [] ...)\n(defn mid [] ...)\n(defn baz [] ...)\n`
    );
  });

  test("llnt comment at end of file with no code after", () => {
    const input = `(ns foo)
;; llnt remove this namespace
`;
    const result = processFile(input);
    expect(result.annotations).toEqual([
      { comment: "remove this namespace", line: 2, originalLine: 3, context: "" },
    ]);
    expect(result.text).toBe(`(ns foo)\n`);
  });
});
