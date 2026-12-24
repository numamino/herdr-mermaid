// A clicked file path in a terminal opens beside it when the file has Mermaid diagrams.
import { readTextFile, run } from "herdr";

export async function handleLink(click) {
  const { link, source } = click;
  if (link.kind !== "file" || !link.path || source.machine) return "pass";
  const text = await readTextFile(link.path).catch(() => null);
  if (text == null) return "pass";
  // A fenced block that starts a line, as the view splits it; the fence quoted inside a sentence is not a diagram.
  if (!/\.mmd$/i.test(link.path) && !/^```mermaid[^\n]*\n[\s\S]*?^```[ \t]*$/m.test(text)) return "pass";
  run("pane.split", { direction: "right", pane: source.pane ?? undefined, mod: "mermaid", props: { file: link.path } });
  return "handled";
}
