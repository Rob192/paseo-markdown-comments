import type { PluginClientContext } from "@getpaseo/plugin/client";
import { ReviewPanel } from "./client/review";

export default function contribute(client: PluginClientContext) {
  return client.addFilePanel({ id: "markdown-comments", title: "Markdown comments",
    icon: "MessageSquare", files: { extensions: ["md", "markdown"] }, Component: ReviewPanel });
}
