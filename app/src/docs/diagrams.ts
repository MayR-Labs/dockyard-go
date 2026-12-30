const done = new Map<string, string>();
let count = 0;
async function load() {
  const { default: mermaid } = await import('mermaid');
  // Words as SVG text: words in HTML are lost when a diagram becomes a picture
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', fontFamily: 'Arial, Helvetica, sans-serif', htmlLabels: false, flowchart: { htmlLabels: false } });
  return mermaid;
}
let library: ReturnType<typeof load> | undefined;
/** Draws a Mermaid diagram as SVG. It throws if there is a mistake in it */
export async function drawDiagram(source: string): Promise<string> {
  const known = done.get(source);
  if (known) return known;
  library ??= load();
  const mermaid = await library;
  await mermaid.parse(source); // render() leaves a picture of its failure in the page
  const { svg } = await mermaid.render(`diagram-${++count}`, source);
  if (done.size > 200) done.clear();
  done.set(source, svg);
  return svg;
}
