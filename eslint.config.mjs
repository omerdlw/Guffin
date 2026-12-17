import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import { ANIMATION_LOOPS } from "./scripts/design-rules.mjs";
import guffin from "./scripts/eslint-guffin.mjs";

const MOTION_LIBRARY = ["motion", "motion/react", "framer-motion"];
const FRAMEWORK_UI = ["@omerdlw/base-framework/ui"];
const APP = "@/app/**";
const DISCOVER = "@/discover/**";
const SCREEN = "@/screen/**";
const SOCIAL = "@/social/**";
const DESIGN = ["@/design", "@/design/**"];
const MOTION = ["@/motion", "@/motion/**"];
const SERVER = "@/server/**";
/*
 * A page takes a component from its own file (`@/design/primitives/<name>`,
 * `@/design/dock/<name>`) and every token from `@/design/tokens`; nothing else
 * inside the design system is its business.
 */
const DESIGN_INSIDE = [
  "@/design/*",
  "!@/design/tokens",
  "!@/design/primitives",
  "!@/design/dock",
  "@/design/*/**",
  "!@/design/primitives/*",
  "!@/design/dock/*",
];
const DESIGN_BESIDE_TOKENS = ["@/design/*", "!@/design/tokens"];
const DESIGN_GATE =
  'Take a component from its file ("@/design/primitives/<name>", "@/design/dock/<name>"), tokens from "@/design/tokens" and animation primitives from "@/motion" (never another file inside @/design, the framework\'s UI or the motion library itself).';
const LOOP_MESSAGE =
  "No animation loop of your own: write the motion in the page's theme.tsx, or add the file to ANIMATION_LOOPS in scripts/design-rules.mjs with the reason.";

function layer(
  files,
  banned,
  message,
  { paths = [], types = [], ignores = [] } = {},
) {
  return {
    files: [`src/${files}/**/*.{ts,tsx}`],
    ignores,
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: paths.map((name) => ({ name, message })),
          patterns: [
            { group: banned, message },
            ...(types.length
              ? [{ allowTypeImports: true, group: types, message }]
              : []),
          ],
        },
      ],
    },
  };
}

const PAGE_PATHS = { paths: [...MOTION_LIBRARY, ...FRAMEWORK_UI] };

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
    "app",
    [...DESIGN_INSIDE, "!@/design/provider"],
    DESIGN_GATE,
    PAGE_PATHS,
  ),
  {
    files: ["src/app/design/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: PAGE_PATHS.paths.map((name) => ({
            name,
            message: DESIGN_GATE,
          })),
          patterns: [
            {
              group: [
                ...DESIGN_INSIDE,
                "!@/design/provider",
                "!@/design/specimen",
              ],
              message: DESIGN_GATE,
            },
          ],
        },
      ],
    },
  },
  layer(
    "discover",
    [APP, ...DESIGN_INSIDE],
    `discover sits under the app. ${DESIGN_GATE}`,
    PAGE_PATHS,
  ),
  layer(
    "screen",
    [APP, DISCOVER, ...DESIGN_INSIDE],
    `screen sits under discover: it cannot import the app or discover. ${DESIGN_GATE}`,
    PAGE_PATHS,
  ),
  layer(
    "social",
    [APP, DISCOVER, SCREEN, ...DESIGN_INSIDE],
    `social sits under screen: it cannot import the app, discover or screen. ${DESIGN_GATE}`,
    PAGE_PATHS,
  ),
  layer(
    "design",
    [APP, DISCOVER, SCREEN, SOCIAL],
    'design sits under every page: it cannot import pages or server code, and takes animation primitives from "@/motion".',
    { paths: MOTION_LIBRARY, types: [SERVER] },
  ),
  layer(
    "motion",
    [APP, DISCOVER, SCREEN, SOCIAL, ...DESIGN_BESIDE_TOKENS],
    "motion sits under design: it cannot import pages, server code or design beyond its tokens.",
    { paths: ["@/design"], types: [SERVER] },
  ),
  layer(
    "server",
    [APP, DISCOVER, SCREEN, SOCIAL, ...DESIGN, ...MOTION],
    "server sits under every page: it cannot import pages, design or motion.",
  ),
  layer(
    "lib",
    [APP, DISCOVER, SCREEN, SOCIAL, ...DESIGN, ...MOTION],
    "lib is the floor: it imports nothing of the app but types from server code.",
    { types: [SERVER] },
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
            "Use Z_INDEX (@/design/tokens) for layers (z-0/10/20 are fine for local stacking).",
        },
        {
          selector:
            "TemplateElement[value.raw=/(^|\\s)-?z-(\\[[^\\]]*\\]|[3-9]\\d|\\d{3,})(\\s|$)/]",
          message:
            "Use Z_INDEX (@/design/tokens) for layers (z-0/10/20 are fine for local stacking).",
        },
        {
          selector:
            "Literal[value=/(^|[\\s:])(-?(transition|animate)-[\\w\\[\\]().,%-]+|(duration|delay)-([0-9]+|\\[[^\\]]*\\])|ease-(in|out|in-out|linear|\\[[^\\]]*\\]))(\\s|$)/]",
          message:
            "No Tailwind timing classes: pages time motion in their theme.tsx from @/motion/choreography/pace, modules from @/design/tokens/motion.",
        },
        {
          selector:
            "TemplateElement[value.raw=/(^|[\\s:])(-?(transition|animate)-[\\w\\[\\]().,%-]+|(duration|delay)-([0-9]+|\\[[^\\]]*\\])|ease-(in|out|in-out|linear|\\[[^\\]]*\\]))(\\s|$)/]",
          message:
            "No Tailwind timing classes: pages time motion in their theme.tsx from @/motion/choreography/pace, modules from @/design/tokens/motion.",
        },
        {
          selector: "Property[key.name='zIndex'][value.type='Literal']",
          message: "Use Z_INDEX (@/design/tokens) instead of a literal zIndex.",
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
    // It writes stylesheets, not class strings: the class rules do not apply.
    files: ["src/design/tokens/generate.ts"],
    rules: { "guffin/class-roles": "off", "no-restricted-syntax": "off" },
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
  globalIgnores([
    ".cloudflare/**",
    ".vinext/**",
    "dist/**",
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
