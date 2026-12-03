import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import { ANIMATION_LOOPS } from "./scripts/design-rules.mjs";
import guffin from "./scripts/eslint-guffin.mjs";

const MOTION_LIBRARY = ["motion", "motion/react", "framer-motion"];
const UI_INSIDE = ["@/design", "@/design/**"];
const UI_PATHS = ["@omerdlw/base-framework/ui"];
const UI_GATE =
  'takes components from "@/ui" and tokens from "@/ui/tokens" (never @/design/* or the framework\'s UI), and animation primitives from @/motion/lib, never from the library itself.';
const LOOP_MESSAGE =
  "No animation loop of your own: write the motion in the page's motion.tsx, or add the file to ANIMATION_LOOPS in scripts/design-rules.mjs with the reason.";

function layer(files, banned, message, paths = []) {
  return {
    files,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: paths.map((name) => ({ name, message })),
          ...(banned.length ? { patterns: [{ group: banned, message }] } : {}),
        },
      ],
    },
  };
}

const eslintConfig = defineConfig([
  ...nextVitals,
  {
    rules: {
      "@next/next/no-img-element": "off",
      "react-hooks/set-state-in-effect": "error",
      "react-hooks/no-deriving-state-in-effects": "error",
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  layer(
    ["src/features/**/*.{ts,tsx}"],
    ["@/app/**", ...UI_INSIDE],
    `Features cannot depend on the app layer, ${UI_GATE}`,
    [...MOTION_LIBRARY, ...UI_PATHS],
  ),
  layer(["src/app/**/*.{ts,tsx}"], UI_INSIDE, `The app ${UI_GATE}`, [
    ...MOTION_LIBRARY,
    ...UI_PATHS,
  ]),
  layer(
    ["src/design/**/*.{ts,tsx}"],
    ["@/app/**", "@/features/**"],
    "Design cannot depend on features or the app layer, and takes animation primitives from @/motion/lib, never from the library itself.",
    MOTION_LIBRARY,
  ),
  layer(
    [
      "src/motion/**/*.{ts,tsx}",
      "src/infrastructure/**/*.{ts,tsx}",
      "src/shared/**/*.{ts,tsx}",
    ],
    ["@/app/**", "@/features/**"],
    "Infrastructure, shared code and motion cannot depend on features or the app layer.",
  ),
  {
    files: ["src/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "Literal[value=/(^|\\s)-?z-(\\[[^\\]]*\\]|[3-9]\\d|\\d{3,})(\\s|$)/]",
          message:
            "Use Z_INDEX (@/ui/tokens) for layers (z-0/10/20 are fine for local stacking).",
        },
        {
          selector:
            "TemplateElement[value.raw=/(^|\\s)-?z-(\\[[^\\]]*\\]|[3-9]\\d|\\d{3,})(\\s|$)/]",
          message:
            "Use Z_INDEX (@/ui/tokens) for layers (z-0/10/20 are fine for local stacking).",
        },
        {
          selector:
            "Literal[value=/(^|[\\s:])(-?(transition|animate)-[\\w\\[\\]().,%-]+|(duration|delay)-([0-9]+|\\[[^\\]]*\\])|ease-(in|out|in-out|linear|\\[[^\\]]*\\]))(\\s|$)/]",
          message:
            "No Tailwind timing classes: pages time motion in their motion.tsx from @/motion/choreography/pace, modules from @/design/theme/motion.",
        },
        {
          selector:
            "TemplateElement[value.raw=/(^|[\\s:])(-?(transition|animate)-[\\w\\[\\]().,%-]+|(duration|delay)-([0-9]+|\\[[^\\]]*\\])|ease-(in|out|in-out|linear|\\[[^\\]]*\\]))(\\s|$)/]",
          message:
            "No Tailwind timing classes: pages time motion in their motion.tsx from @/motion/choreography/pace, modules from @/design/theme/motion.",
        },
        {
          selector: "Property[key.name='zIndex'][value.type='Literal']",
          message: "Use Z_INDEX (@/ui/tokens) instead of a literal zIndex.",
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { guffin },
    rules: {
      "guffin/class-roles": "error",
      "no-restricted-globals": [
        "error",
        { name: "requestAnimationFrame", message: LOOP_MESSAGE },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "window",
          property: "requestAnimationFrame",
          message: LOOP_MESSAGE,
        },
      ],
    },
  },
  {
    files: ANIMATION_LOOPS.map((path) =>
      path.endsWith("/") ? `${path}**/*.{ts,tsx}` : path,
    ),
    rules: {
      "no-restricted-globals": "off",
      "no-restricted-properties": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
