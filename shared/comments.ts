export type Anchor = { quote: string; prefix: string; suffix: string };
export type Comment = Anchor & { id: string; text: string; author: string; createdAt: string; resolved: boolean };
const marker = /\n<!-- paseo-review:v1\n([\s\S]*?)\n-->\s*$/;

export function parse(source: string): { body: string; comments: Comment[] } {
  const comments: Comment[] = [];
  const body = source.replace(marker, (_, json: string) => {
    const items = JSON.parse(json);
    if (!Array.isArray(items)) throw new Error("Invalid review comments. The file has not been changed.");
    for (const item of items) {
    if (!item || typeof item.id !== "string" || typeof item.quote !== "string" || !item.quote ||
      typeof item.prefix !== "string" || typeof item.suffix !== "string" ||
      typeof item.text !== "string" || typeof item.author !== "string" ||
      typeof item.createdAt !== "string" || typeof item.resolved !== "boolean") {
      throw new Error("Invalid review comment. Inspect the marker in the source; the file has not been changed.");
    }
      comments.push(item);
    }
    return "";
  });
  return { body, comments };
}

export function serialize(body: string, comments: Comment[]): string {
  if (!comments.length) return body;
  const json = JSON.stringify(comments, null, 2).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
  return `${body}\n<!-- paseo-review:v1\n${json}\n-->`;
}

export function locate(text: string, anchor: Anchor): number | null {
  const matches: number[] = [];
  let at = text.indexOf(anchor.quote);
  while (at !== -1) { matches.push(at); at = text.indexOf(anchor.quote, at + 1); }
  const contextual = matches.filter(index => text.slice(0, index).endsWith(anchor.prefix) &&
    text.slice(index + anchor.quote.length).startsWith(anchor.suffix));
  if (contextual.length === 1) return contextual[0];
  return matches.length === 1 ? matches[0] : null;
}
