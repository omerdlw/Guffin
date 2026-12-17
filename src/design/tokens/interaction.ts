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

const FIELD_TAGS = ["input", "textarea"] as const;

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

export const CONTROL_SELECTOR = [
  ...CONTROL_TAGS,
  ...FIELD_TAGS,
  ...roles(CONTROL_ROLES),
].join(", ");
