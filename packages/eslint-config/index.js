import js from "@eslint/js";
import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
import plugin from "@arrakit/eslint-plugin";
export default function preset(root = "apps/web/src", adapters = []) {
  const seen = new Set();
  const approved = adapters.map(({ file, apis, reason }) => {
    if (
      typeof file !== "string" ||
      !/^platform\/adapters\/(?:[\w-]+\/)*[\w-]+\.tsx?$/.test(file) ||
      seen.has(file) ||
      !Array.isArray(apis) ||
      !apis.length ||
      apis.some((api) => !["useEffect", "useLayoutEffect"].includes(api)) ||
      typeof reason !== "string" ||
      !reason.trim()
    )
      throw Error(
        "Provide an exact adapter file, explicit effect APIs and a review reason: " + file,
      );
    seen.add(file);
    return { files: [root + "/" + file], settings: { "arrakit/effects": apis } };
  });
  const files = [root + "/**/*.{ts,tsx}"];
  return [
    ...[js.configs.recommended, ...ts.configs.recommendedTypeChecked].map((config) => ({
      ...config,
      files,
    })),
    {
      files,
      languageOptions: { parserOptions: { projectService: true } },
      linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "error" },
      plugins: { arrakit: plugin, "react-hooks": hooks },
      rules: {
        ...hooks.configs.flat.recommended.rules,
        "arrakit/no-product-comments": "error",
        "arrakit/no-direct-use-effect": "error",
        "@typescript-eslint/no-non-null-assertion": "error",
        "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
        "@typescript-eslint/switch-exhaustiveness-check": "error",
        "@typescript-eslint/no-floating-promises": ["error", { ignoreVoid: false }],
        "@typescript-eslint/ban-ts-comment": ["error", { "ts-expect-error": true }],
        "no-empty": ["error", { allowEmptyCatch: false }],
      },
    },
    {
      files: [
        root + "/features/*/view.tsx",
        root + "/features/*/ui/**/*.{ts,tsx}",
        root + "/shared/ui/**/*.{ts,tsx}",
      ],
      rules: { "arrakit/no-ui-io": "error" },
    },
    ...approved,
  ];
}
