type TextBlock = { type: "text"; text: string };
type ListBlock = { type: "list"; title?: string; items: string[] };
type ExampleBlock = { type: "example"; text: string; translation?: string };
type TableBlock = { type: "table"; headers: string[]; rows: string[][] };
type Block = TextBlock | ListBlock | ExampleBlock | TableBlock;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function parseBlocks(content: unknown): Block[] {
  if (!isRecord(content) || !Array.isArray(content.blocks)) return [];

  const blocks: Block[] = [];
  for (const raw of content.blocks) {
    if (!isRecord(raw)) continue;

    if (raw.type === "text" && typeof raw.text === "string") {
      blocks.push({ type: "text", text: raw.text });
    } else if (raw.type === "list") {
      blocks.push({
        type: "list",
        title: typeof raw.title === "string" ? raw.title : undefined,
        items: stringArray(raw.items),
      });
    } else if (raw.type === "example" && typeof raw.text === "string") {
      blocks.push({
        type: "example",
        text: raw.text,
        translation: typeof raw.translation === "string" ? raw.translation : undefined,
      });
    } else if (raw.type === "table") {
      blocks.push({
        type: "table",
        headers: stringArray(raw.headers),
        rows: Array.isArray(raw.rows)
          ? raw.rows.map((row) => stringArray(row))
          : [],
      });
    }
  }
  return blocks;
}

export function LessonContent({ content }: { content: unknown }) {
  const blocks = parseBlocks(content);
  if (blocks.length === 0) return null;

  return (
    <section className="lesson-content" aria-label="Материал урока">
      {blocks.map((block, index) => {
        if (block.type === "text") {
          return <p key={index} className="lesson-content-text">{block.text}</p>;
        }
        if (block.type === "list") {
          return (
            <div key={index} className="play-art-card">
              {block.title && <span className="play-art-label">{block.title}</span>}
              <ul className="lesson-content-list">
                {block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
              </ul>
            </div>
          );
        }
        if (block.type === "example") {
          return (
            <div key={index} className="lesson-content-example">
              <b>{block.text}</b>
              {block.translation && <span>{block.translation}</span>}
            </div>
          );
        }
        return (
          <div key={index} className="lesson-content-table-wrap">
            <table className="lesson-content-table">
              <thead>
                <tr>{block.headers.map((header, headerIndex) => <th key={headerIndex}>{header}</th>)}</tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </section>
  );
}
