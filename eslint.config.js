import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

const acceptanceRestrictedImports = [
  "@firebase/*",
  "firebase/*",
  "**/harness/*",
  "**/helpers/*",
  "**/src/*",
  "@testing-library/*",
  "react",
  "react/*",
  "react-dom",
  "react-dom/*",
];

export default tseslint.config(
  { ignores: ["dist", "coverage", "node_modules", ".agents", ".scratch"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ["src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/lib/firebase", "../lib/firebase"],
              message:
                "Components must use useFirestore() from src/context/firebaseContext instead of importing from lib/firebase.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["tests/acceptance/**/*.acceptance.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: acceptanceRestrictedImports,
              message:
                "Layer 1 acceptance specs must stay technology-agnostic. Move Firebase, React, DOM, app source, and harness details into Layer 4 drivers.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["tests/acceptance/prototype/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [...acceptanceRestrictedImports, "**/driver/*"],
              message:
                "Layers 2-3 acceptance DSLs and protocols must stay independent of Layer 4 drivers, Firebase, React, DOM, app source, and harness details.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["scripts/**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
  },
);
