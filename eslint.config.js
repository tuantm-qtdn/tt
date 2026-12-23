import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/coverage/**"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  {
    // Logic game phải là hàm thuần: không random, không đồng hồ (mục 2 của tài liệu).
    files: ["packages/shared/src/engine/**/*.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "Dùng RNG có seed trong engine/rng." },
        {
          object: "Date",
          property: "now",
          message: "Truyền thời gian vào hàm thay vì đọc đồng hồ.",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date']",
          message: "Truyền thời gian vào hàm thay vì tạo Date.",
        },
      ],
    },
  },
  {
    // Trong test, dữ liệu mẫu chắc chắn có phần tử; `!` gọn hơn kiểm tra từng chỗ.
    files: ["**/test/**/*.{ts,tsx}"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
  prettier,
);
