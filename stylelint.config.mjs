const COLOUR = [
  "/#(?!0000\\b)[0-9a-f]{3,8}\\b/i",
  "/\\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\((?!\\s*(var|from)\\b)/i",
];
const TIMING = [
  "/(?<![\\w.-])(?!0+(\\.0+)?m?s\\b)\\d*\\.?\\d+(ms|s)\\b/",
  "/cubic-bezier\\(/",
  "/(?<![\\w-])(ease|ease-in|ease-out|ease-in-out|linear)(?![\\w-])/",
];
const RADIUS = ["/^(?!var\\(--radius|calc\\(|inherit$|9999px$|50%$|0$)/"];

const roles = ({ colour = true, timing = true } = {}) => [
  {
    ...(colour ? { "/^(?!--|(-webkit-)?mask)/": COLOUR } : {}),
    ...(timing ? { "/^(transition|animation)/": TIMING } : {}),
    "border-radius": RADIUS,
  },
  {
    message: (property, value) =>
      `${property}: ${value} names a raw value; use a token (docs/design/11-mistakes-checklist.md).`,
  },
];

const config = {
  rules: {
    "declaration-property-value-disallowed-list": roles(),
  },
  overrides: [
    {
      files: ["src/design/styles/tokens.css", "src/design/styles/themes.css"],
      rules: {
        "declaration-property-value-disallowed-list": roles({ colour: false }),
      },
    },
    {
      files: ["src/motion/**/*.css"],
      rules: {
        "declaration-property-value-disallowed-list": roles({ timing: false }),
      },
    },
  ],
};

export default config;
