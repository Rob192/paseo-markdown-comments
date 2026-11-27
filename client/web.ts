import { Platform } from "react-native";
import { locate, type Anchor, type Comment } from "../shared/comments";

// Browser APIs stay isolated here. No DOM library is added to the plugin.
type TextNode = { textContent: string | null };
type Range = {
  startContainer: TextNode; endContainer: TextNode; startOffset: number;
  cloneRange(): Range; selectNodeContents(node: unknown): void;
  setEnd(node: TextNode, offset: number): void; setStart(node: TextNode, offset: number): void;
  toString(): string;
};
type Root = { contains(node: unknown): boolean; textContent: string | null };
declare const document: {
  getSelection(): { rangeCount: number; isCollapsed: boolean; getRangeAt(index: number): Range } | null;
  createTreeWalker(root: unknown, show: number): { nextNode(): TextNode | null };
  createRange(): Range;
  addEventListener(event: string, listener: () => void): void;
  removeEventListener(event: string, listener: () => void): void;
  createElement(tag: string): { textContent: string; remove(): void };
  head: { appendChild(node: unknown): void };
};
declare const CSS: { highlights?: { set(name: string, value: unknown): void; delete(name: string): void } };
declare const Highlight: new (...ranges: Range[]) => unknown;
let sequence = 0;

export function selectionListener(value: unknown, onSelect: (anchor: Anchor) => void): () => void {
  if (Platform.OS !== "web" || !value) return () => {};
  const root = value as Root;
  const capture = () => {
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;
    const quote = range.toString();
    if (!quote.trim()) return;
    const start = range.cloneRange();
    start.selectNodeContents(root);
    start.setEnd(range.startContainer, range.startOffset);
    const offset = start.toString().length;
    const all = root.textContent ?? "";
    onSelect({ quote, prefix: all.slice(Math.max(0, offset - 48), offset), suffix: all.slice(offset + quote.length, offset + quote.length + 48) });
  };
  document.addEventListener("selectionchange", capture);
  return () => document.removeEventListener("selectionchange", capture);
}

export function paint(value: unknown, comments: Comment[]): () => void {
  if (Platform.OS !== "web" || !value || typeof CSS === "undefined" || !CSS.highlights || typeof Highlight === "undefined") return () => {};
  const root = value as Root;
  const all = root.textContent ?? "";
  const ranges: Range[] = [];
  for (const comment of comments.filter(item => !item.resolved)) {
    const at = locate(all, comment);
    if (at === null) continue;
    const walker = document.createTreeWalker(root, 4);
    const range = document.createRange();
    let node: TextNode | null;
    let offset = 0;
    let started = false;
    while ((node = walker.nextNode())) {
      const end = offset + (node.textContent ?? "").length;
      if (!started && at < end) { range.setStart(node, at - offset); started = true; }
      if (started && at + comment.quote.length <= end) {
        range.setEnd(node, at + comment.quote.length - offset); ranges.push(range); break;
      }
      offset = end;
    }
  }
  const name = `paseo-review-${++sequence}`;
  CSS.highlights.set(name, new Highlight(...ranges));
  const style = document.createElement("style");
  style.textContent = `::highlight(${name}) { background-color: #facc1566; text-decoration: underline; }`;
  document.head.appendChild(style);
  return () => { CSS.highlights?.delete(name); style.remove(); };
}

export function anchorPresent(value: unknown, anchor: Anchor): boolean {
  return Platform.OS === "web" && !!value && locate((value as Root).textContent ?? "", anchor) !== null;
}
