// Remark plugin: drop raw HTML nodes from Markdown so content (and anything an agent proposes) can never inject markup or scripts.
export default function remarkNoHtml() {
  return (tree) => {
    const walk = (node) => {
      if (!node.children) return;
      node.children = node.children.filter((c) => c.type !== "html");
      node.children.forEach(walk);
    };
    walk(tree);
  };
}
