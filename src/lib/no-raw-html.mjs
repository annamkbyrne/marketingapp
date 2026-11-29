// Sätteri mdast plugin: replace raw HTML nodes in Markdown with nothing, so content (and anything an agent proposes)
// can never inject markup or scripts (threat model: frontend notes).
export const noRawHtml = {
  name: "no-raw-html",
  html(node, ctx) {
    ctx.replaceNode(node, { type: "text", value: "" });
  },
};
