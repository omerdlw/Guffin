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
    shadow: ["raised"],
    radius: [
      "mark",
      "thumb",
      "inset",
      "tile",
      "card",
      "panel",
      "sheet",
      "shell",
    ],
    spacing: [
      "control-xs",
      "control-sm",
      "control-md",
      "control-lg",
      "scroll-sm",
      "scroll-lg",
      "menu",
    ],
    aspect: ["poster", "banner"],
    container: ["measure", "measure-narrow"],
    tracking: ["label"],
  },
  classGroups: {
    "font-size": [
      "caption",
      "footnote",
      "body",
      "callout",
      "reading",
      "title",
      "heading",
      "figure",
      "display-sm",
      "display-md",
      "display-lg",
      "display-xl",
    ].map((name) => `text-${name}`),
  },
} satisfies MergeVocabulary;

export const cn = createCn(MERGE);

export function recipe<const V extends VariantMap = {}>(
  def: RecipeDef<V>,
): Recipe<V> {
  return compileRecipe<V>(def as RecipeDef, cn);
}
