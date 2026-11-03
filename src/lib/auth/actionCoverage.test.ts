import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

test("every exported business Server Action authorizes before executing its body", () => {
  const directory = path.resolve("src/actions");
  let protectedActions = 0;
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".ts") && name !== "auth-actions.ts")) {
    const source = ts.createSourceFile(file, readFileSync(path.join(directory, file), "utf8"), ts.ScriptTarget.Latest, true);
    for (const node of source.statements) {
      if (!ts.isFunctionDeclaration(node) || !node.body || !node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue;
      const first = node.body.statements[0];
      const gate = first && ts.isTryStatement(first) ? first.tryBlock.statements[0] : first;
      assert.ok(gate?.getText(source).includes("await requireActionAccess("), `${file}:${node.name?.text} must authorize first`);
      protectedActions++;
    }
  }
  assert.ok(protectedActions > 90, "Coverage must include all business action modules");
});
