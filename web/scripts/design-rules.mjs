export const CLASS_ROLES = [
  {
    name: "arbitrary opacity (use a 5% step role)",
    pattern: /[a-z]+\/\[[0-9.]+\]/,
  },
  {
    name: "a shadow outside a shadow token (shadow-raised, shadow-(--…))",
    pattern: /\b(shadow|drop-shadow|inset-shadow)-(?!\(--|none\b|raised\b)/,
  },
  {
    name: "a Tailwind palette colour (use a content, fill or border role)",
    stylesheets: true,
    pattern:
      /\b(text|bg|ring|border)-(gray|zinc|slate|neutral|stone|red|orange|amber|yellow|green|emerald|teal|sky|blue|indigo|violet|purple|pink|rose)-[0-9]/,
  },
  {
    name: "a Tailwind or arbitrary type size (use text-caption … text-display-xl)",
    stylesheets: true,
    pattern: /\btext-(xs|sm|lg|xl|[2-9]xl|\[[0-9])/,
    under: /^src\/(discover|screen|social|design|motion|app)\//,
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
    under: /^src\/(discover|screen|social|app)\//,
  },
  {
    name: "a raw colour in a page's or module's code (use paint.ts or a role)",
    pattern: /#[0-9a-fA-F]{3,8}(?![a-zA-Z0-9-])|\b(rgba?|hsla?|oklch|oklab)\(/,
    under: /^src\/(discover|screen|social|motion|app)\//,
  },
  {
    name: "a retired token name (text-ink, bg-page, type-meta, p-fib-3 … became text-content, bg-surface, text-footnote, p-8)",
    stylesheets: true,
    under: /^src\/.*\.(tsx?|css)$/,
    pattern:
      /(?<![\w-])(?:text|bg|ring|border|divide|from|via|to|fill|stroke|decoration|outline|placeholder)-(?:ink(?:-(?:lead|plain|body|muted|faint))?|role-[a-z]+|page|plate|glass|veil|dim|edge(?:-(?:hover|focus))?|rule|line|grade|chosen(?:-(?:hover|edge|edge-hover|ink))?|heat-[1-4]|primary(?:-hover)?|rated-off|on-primary|on-accent|fill-(?:lift|active))(?![\w-])|(?<![\w-])type-(?:micro|label|meta|control|body|copy|base|prose|title|heading)(?![\w-])|(?<![\w-])-?(?:p|m|gap|space|size|w|h|inset|top|left|right|bottom)[xytrbl]?-(?:fib-[1-7]|hair)(?![\w-])|max-w-(?:article|prose|legal|copy|quote|synopsis)(?![\w-])|max-h-(?:scroll-(?:xs|md|xl)|menu-tall)(?![\w-])|tracking-(?:tagline|slate)(?![\w-])/,
  },
  {
    name: "a retired glass name (liquid-*, --liquid-*, --rim-*, --lift … became glass, --glass-*, shadow-raised)",
    stylesheets: true,
    under: /^src\/.*\.(tsx?|css)$/,
    pattern:
      /(?<![\w\/.@-])liquid-(?!(?:touch|field|glass)(?![a-z]))[a-z]+|--(?:liquid|rim|reticle|well|glass-control)(?![a-z])|--(?:lit|lift)(?![\w-])/,
  },
  {
    name: "an arbitrary transition or animation class",
    pattern: /\[(transition|animation)[:-]/,
  },
];

export const ANIMATION_LOOPS = [
  "src/motion/",
  "src/design/liquid-glass.theme.ts",
  "src/design/primitives/carousel.tsx",
  "src/design/primitives/select.tsx",
  "src/design/primitives/tooltip.tsx",
  "src/app/_route/handoff.ts",
  "src/app/_route/boundary.tsx",
  "src/design/dock/control.tsx",
  "src/social/account/settings/panel.tsx",
  /* Measures frame times while a scroll runs, in development on ?frames only. */
  "src/lib/frame-watch.ts",
];

export const loopAllowed = (path) =>
  ANIMATION_LOOPS.some((allowed) =>
    allowed.endsWith("/") ? path.startsWith(allowed) : path === allowed,
  );
