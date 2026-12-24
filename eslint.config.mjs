// Run this command to generate base config and vs code settings:
// pnpm dlx @antfu/eslint-config@latest

import antfu from "@antfu/eslint-config";
import convexPlugin from "@convex-dev/eslint-plugin";
import tailwindcss from "eslint-plugin-tailwindcss";

export default antfu({
  type: "app",
  typescript: true,
  react: true,
  formatters: true,
  ignores: [
    ".convex/**",
    ".playwright-mcp/**",
    ".vscode/**",
    "convex/_generated/**",
  ],
  stylistic: {
    indent: 2,
    semi: true,
    quotes: "double",
  },
}, {
  rules: {
    "ts/no-redeclare": "off",
    "ts/consistent-type-definitions": ["error", "type"],
    "no-console": ["warn"],
    "antfu/no-top-level-await": ["off"],
    "node/prefer-global/process": ["off"],
    "node/prefer-global/buffer": ["off"],
    "node/no-process-env": ["off"],
    "perfectionist/sort-imports": [
      "error",
      {
        tsconfig: {
          rootDir: ".",
        },
      },
    ],
    "unicorn/filename-case": [
      "error",
      {
        case: "kebabCase",
        ignore: ["README.md", "accountRequests.ts", "loginRequests.ts"],
      },
    ],
  },
}, {
  files: ["app/**/[[]*[]]/**"],
  rules: {
    "unicorn/filename-case": "off",
  },
}, ...convexPlugin.configs.recommended, tailwindcss.configs.recommended, {
  files: ["**/*.md/**"],
  rules: {
    "no-console": "off",
    "react/rules-of-hooks": "off",
    "@convex-dev/explicit-table-ids": "off",
  },
}, {
  files: ["app/**", "components/ui/**"],
  rules: {
    "react-refresh/only-export-components": "off",
  },
}, {
  files: ["convex/**"],
  rules: {
    "@convex-dev/no-process-env": "off",
    "@convex-dev/explicit-table-ids": "off",
  },
}, {
  settings: {
    tailwindcss: {
      cssConfigPath: "app/globals.css",
    },
  },
});
