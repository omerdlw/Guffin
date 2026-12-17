/*
 * What counts as a control, and what eases when one changes. The soft
 * transitions (styles/soft.css, generated), the choreography's state rules
 * and the cursor all read these lists, so they cannot drift apart.
 */

/** Paint that eases on hover, press and focus, on the touch spring. */
export const SOFT_PROPERTIES = [
  "color",
  "background-color",
  "border-color",
  "text-decoration-color",
  "fill",
  "stroke",
  "box-shadow",
] as const;

export const CONTROL_TAGS = [
  "button",
  "a[href]",
  "summary",
  "label",
  "select",
] as const;

export const FIELD_TAGS = ["input", "textarea"] as const;

export const CONTROL_ROLES = [
  "button",
  "link",
  "tab",
  "option",
  "menuitem",
  "switch",
  "checkbox",
  "radio",
] as const;

export const roles = (names: readonly string[]) =>
  names.map((name) => `[role="${name}"]`);

/** Every element a pointer or a key can act on. */
export const CONTROL_SELECTOR = [
  ...CONTROL_TAGS,
  ...FIELD_TAGS,
  ...roles(CONTROL_ROLES),
].join(", ");
