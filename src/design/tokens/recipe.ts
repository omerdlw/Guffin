import {
  compileRecipe,
  createCn,
  type MergeVocabulary,
  type Recipe,
  type RecipeDef,
  type VariantMap,
} from "@omerdlw/base-framework/recipes";

import {
  ASPECT,
  CONTROL,
  MEASURE,
  RADIUS,
  SCROLL,
  SHADOW,
} from "@/design/tokens/shape";
import { LEADING, TRACKING, TYPE } from "@/design/tokens/type";

export type { RecipeProps } from "@omerdlw/base-framework/recipes";

/** Guffin's token families, read off the tables, so a new token merges. */
const MERGE = {
  theme: {
    leading: Object.keys(LEADING),
    shadow: Object.keys(SHADOW),
    radius: Object.keys(RADIUS),
    spacing: [
      ...Object.keys(CONTROL).map((size) => `control-${size}`),
      ...Object.keys(SCROLL).map((size) => `scroll-${size}`),
      "menu",
    ],
    aspect: Object.keys(ASPECT),
    container: Object.keys(MEASURE),
    tracking: Object.keys(TRACKING),
  },
  classGroups: {
    "font-size": Object.keys(TYPE).map((step) => `text-${step}`),
  },
} satisfies MergeVocabulary;

export const cn = createCn(MERGE);

export function recipe<const V extends VariantMap = {}>(
  def: RecipeDef<V>,
): Recipe<V> {
  return compileRecipe<V>(def as RecipeDef, cn);
}
