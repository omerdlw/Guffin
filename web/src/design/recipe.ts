import {
  compileRecipe,
  createCn,
  type MergeVocabulary,
  type Recipe,
  type RecipeDef,
  type VariantMap,
} from "@omerdlw/base-framework/recipes";

export type { RecipeProps } from "@omerdlw/base-framework/recipes";

const MERGE = {
  theme: {
    leading: ["crop"],
    radius: [
      "mark",
      "thumb",
      "inset",
      "tile",
      "card",
      "panel",
      "sheet",
      "shell",
      "compact",
    ],
    spacing: [
      "control-xs",
      "control-sm",
      "control-chrome",
      "control-md",
      "control-lg",
      "fib-1",
      "fib-2",
      "fib-3",
      "fib-4",
      "fib-5",
      "fib-6",
      "fib-7",
      "dock-shelf",
      "swell",
      "hair",
      "scroll-xs",
      "scroll-sm",
      "scroll-md",
      "scroll-lg",
      "scroll-xl",
      "menu",
      "menu-tall",
    ],
    aspect: ["poster", "banner"],
    blur: ["wash"],
    container: ["copy", "quote", "synopsis", "legal", "article", "prose"],
    tracking: ["label", "tagline", "slate"],
  },
  classGroups: {
    "font-size": [
      "micro",
      "label",
      "meta",
      "control",
      "body",
      "copy",
      "base",
      "prose",
      "prose-wide",
      "title",
      "heading",
      "display-xs",
      "display-sm",
      "display-md",
      "display-lg",
      "display-xl",
      "display-2xl",
    ].map((name) => `type-${name}`),
  },
} satisfies MergeVocabulary;

export const cn = createCn(MERGE);

export function recipe<const V extends VariantMap = {}>(
  def: RecipeDef<V>,
): Recipe<V> {
  return compileRecipe<V>(def as RecipeDef, cn);
}
