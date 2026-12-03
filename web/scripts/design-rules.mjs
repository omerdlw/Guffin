export const CLASS_ROLES = [
  {
    name: "arbitrary opacity (use a 5% step role)",
    pattern: /[a-z]+\/\[[0-9.]+\]/,
  },
  {
    name: "a shadow outside a shadow token (shadow-(--…))",
    pattern: /\b(shadow|drop-shadow|inset-shadow)-(?!\(--|none\b)/,
  },
  {
    name: "a Tailwind palette colour (use an ink, fill or edge role)",
    stylesheets: true,
    pattern:
      /\b(text|bg|ring|border)-(gray|zinc|slate|neutral|stone|red|orange|amber|yellow|green|emerald|teal|sky|blue|indigo|violet|purple|pink|rose)-[0-9]/,
  },
  {
    name: "a Tailwind or arbitrary type size (use type-*)",
    stylesheets: true,
    pattern: /\btext-(xs|sm|lg|xl|[2-9]xl|\[[0-9])/,
    under: /^src\/(features|design|motion|app)\//,
    allow:
      /MARQUEE_SIZE|text-\[clamp\(96px,|size-[\w.]+ (\[&_iconify-icon\]:)?text-\[\d+px\]/,
  },
  {
    name: "a Tailwind radius, tracking or weight (use rounded-<role>, tracking-<role>, 400/500/600)",
    stylesheets: true,
    pattern:
      /\brounded(-[trbl]{1,2})?-(xs|sm|md|lg|xl|2xl|3xl|4xl)\b|tracking-(tighter|tight|normal|wide|wider|widest)|font-(thin|extralight|light|extrabold|black)\b/,
  },
  {
    name: "raw white or black (use a role)",
    pattern: /\b(bg|text|ring|border|from|to|via)-(white|black)\b/,
  },
  {
    name: "the old underline form (hover:underline)",
    pattern: /hover:underline/,
  },
  {
    name: "a raw length in a page's class (name it in src/design)",
    pattern:
      /-\[[^\]\s]*(?<![\w.-])\d*\.?\d+(px|rem|ch|vh|dvh|svh|lvh|vw|dvw)\b/,
    under: /^src\/(features|app)\//,
  },
  {
    name: "a raw colour in a page's or module's code (use paint.ts or a role)",
    pattern: /#[0-9a-fA-F]{3,8}(?![a-zA-Z0-9-])|\b(rgba?|hsla?|oklch|oklab)\(/,
    under: /^src\/(features|motion|app)\//,
  },
  {
    name: "an arbitrary transition or animation class",
    pattern: /\[(transition|animation)[:-]/,
  },
];

export const ANIMATION_LOOPS = [
  "src/motion/",
  "src/design/glass/spring.ts",
  "src/design/components/carousel.tsx",
  "src/design/components/select.tsx",
  "src/design/components/card-tilt.tsx",
  "src/design/components/tooltip/host.tsx",
  "src/design/components/tooltip/float-tip.tsx",
  "src/design/components/route-loading.tsx",
  "src/design/components/loading-ghost.ts",
  "src/design/dock/hover.ts",
  "src/features/account/surfaces/settings/panel.tsx",
];

export const loopAllowed = (path) =>
  ANIMATION_LOOPS.some((allowed) =>
    allowed.endsWith("/") ? path.startsWith(allowed) : path === allowed,
  );
