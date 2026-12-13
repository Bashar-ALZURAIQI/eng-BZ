import type { ReactNode } from "react";

function inline(text: string) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
      return <code key={index}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    return part;
  });
}

export function GitHubReadme({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const key = index;
    const fence = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      const code = [];
      while (
        index + 1 < lines.length &&
        !lines[index + 1].trim().startsWith(fence)
      )
        code.push(lines[++index]);
      if (index + 1 < lines.length) index++;
      nodes.push(
        <pre key={key} dir="ltr">
          <code>{code.join("\n")}</code>
        </pre>,
      );
    } else if (/^#{1,6}\s/.test(line)) {
      nodes.push(<h3 key={key}>{inline(line.replace(/^#{1,6}\s+/, ""))}</h3>);
    } else if (/^\s*[-*+]\s+/.test(line)) {
      const list = [line];
      while (index + 1 < lines.length && /^\s*[-*+]\s+/.test(lines[index + 1]))
        list.push(lines[++index]);
      nodes.push(
        <ul key={key}>
          {list.map((item, position) => (
            <li key={position}>{inline(item.replace(/^\s*[-*+]\s+/, ""))}</li>
          ))}
        </ul>,
      );
    } else if (line.trim()) {
      nodes.push(<p key={key}>{inline(line)}</p>);
    }
  }
  return (
    <div className="hub-readme" dir="auto">
      {nodes}
    </div>
  );
}
