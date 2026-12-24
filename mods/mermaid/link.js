// A clicked file path in a terminal opens beside it when the file has Mermaid diagrams.
import { readTextFile, run } from "herdr";

export async function handleLink(click) {
  const { link, source } = click;
  if (link.kind !== "file" || !link.path || source.machine) return "pass";
  const text = await readTextFile(link.path).catch(() => null);
  if (text == null) return "pass";
  if (!/\.mmd$/i.test(link.path) && !text.includes("```mermaid")) return "pass";
  run("pane.split", { direction: "right", pane: source.pane ?? undefined, mod: "mermaid", props: { file: link.path } });
  return "handled";
}
