import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";

describe("operational scripts", () => {
  const scriptsDir = resolve(process.cwd(), "scripts");
  const scriptFiles = readdirSync(scriptsDir).filter((file) =>
    file.endsWith(".mjs"),
  );

  it.each(scriptFiles)(
    "scripts/%s loads cleanly in Node without ESM syntax or import errors",
    (file) => {
      const fullPath = resolve(scriptsDir, file);
      expect(() => {
        execFileSync(
          process.execPath,
          ["-e", `import(${JSON.stringify(fullPath)})`],
          {
            stdio: "pipe",
          },
        );
      }).not.toThrow();
    },
  );
});
