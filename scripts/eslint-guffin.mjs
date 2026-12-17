import { relative } from "node:path";
import { CLASS_ROLES } from "./design-rules.mjs";

const classRoles = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Class strings name design roles, not raw values (docs/design/11-mistakes-checklist.md).",
    },
    schema: [],
    messages: { raw: "A class names a raw value: {{name}}." },
  },
  create(context) {
    const path = relative(context.cwd, context.physicalFilename).replaceAll(
      "\\",
      "/",
    );
    const rules = CLASS_ROLES.filter(
      (rule) => !rule.under || rule.under.test(path),
    );
    const lines = context.sourceCode.lines;
    const check = (node, text) => {
      for (const rule of rules) {
        if (!rule.pattern.test(text)) continue;
        if (rule.allow?.test(lines[node.loc.start.line - 1] ?? "")) continue;
        context.report({ node, messageId: "raw", data: { name: rule.name } });
      }
    };
    return {
      Literal(node) {
        if (typeof node.value === "string") check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
    };
  },
};

const guffin = {
  meta: { name: "guffin" },
  rules: { "class-roles": classRoles },
};

export default guffin;
