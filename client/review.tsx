import { PluginFileConflictError, type PluginFilePanelProps } from "@getpaseo/plugin/client";
import { Markdown } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { parse, serialize, type Anchor, type Comment } from "../shared/comments";
import { anchorPresent, paint, selectionListener } from "./web";

export function ReviewPanel({ file, tab, theme, layout }: PluginFilePanelProps) {
  const [doc, setDoc] = useState<{ body: string; comments: Comment[] } | null>(null);
  const [selection, setSelection] = useState<Anchor | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [source, setSource] = useState(false);
  const [compact, setCompact] = useState(layout.compact);
  const root = useRef<View>(null);
  const pending = useRef(false);
  const busy = useRef(false);
  const mounted = useRef(true);
  const colors = theme.colors;
  const text = { color: colors.foreground };
  const muted = { color: colors.foregroundMuted };

  const load = useCallback(async () => {
    try {
      const next = parse(await file.readText());
      if (!mounted.current) return;
      setDoc(next); setError(""); setConflict(false);
    } catch (cause) { if (mounted.current) setError(String(cause)); }
  }, [file]);
  useEffect(() => {
    mounted.current = true;
    void load();
    const unwatch = file.watch(event => {
      if (event.type === "deleted") { setConflict(true); setError("The file was deleted. Your draft is kept here."); }
      else if (pending.current || busy.current) setConflict(true);
      else void load();
    });
    return () => { mounted.current = false; unwatch(); };
  }, [file, load]);
  useEffect(() => {
    if (!doc || source) return;
    return selectionListener(root.current, anchor => { if (!pending.current) setSelection(anchor); });
  }, [doc, source]);
  useEffect(() => {
    if (!doc || source) return;
    return paint(root.current, doc.comments);
  }, [doc, source]);

  async function persist(comments: Comment[]) {
    if (!doc || busy.current || conflict) return false;
    busy.current = true; setSaving(true);
    try {
      const next = serialize(doc.body, comments);
      await file.writeText(next);
      if (mounted.current) { setDoc(parse(next)); setError(""); }
      return true;
    } catch (cause) {
      if (cause instanceof PluginFileConflictError) setConflict(true);
      setError(cause instanceof Error ? cause.message : String(cause));
      return false;
    } finally { busy.current = false; if (mounted.current) setSaving(false); }
  }
  async function save() {
    if (!doc || !selection || !draft.trim()) return;
    if (!anchorPresent(root.current, selection)) { setError("The passage changed or is ambiguous. Cancel and select it again."); return; }
    const ok = await persist([...doc.comments, { ...selection, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, text: draft.trim(), author: "Reviewer", createdAt: new Date().toISOString(), resolved: false }]);
    if (ok) cancel();
  }
  function cancel() { pending.current = false; tab.setModified(false); setEditing(false); setDraft(""); setSelection(null); }
  function begin() { pending.current = true; tab.setModified(true); setEditing(true); }
  function button(label: string, action: () => void, disabled = false) {
    return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={action}
      style={{ padding: 9, borderWidth: 1, borderColor: colors.border, borderRadius: 6, opacity: disabled ? 0.45 : 1 }}>
      <Text style={text}>{label}</Text>
    </Pressable>;
  }
  return <View onLayout={event => setCompact(event.nativeEvent.layout.width < 720)} style={{ flex: 1, minHeight: 0, backgroundColor: colors.surface0 }}>
    <View style={{ padding: 12, gap: 10, borderBottomWidth: 1, borderColor: colors.border }}>
      <Text style={muted}>Comments are saved in this Markdown file</Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {button(source ? "Preview" : "Source", () => setSource(!source), editing || saving)}
        {Platform.OS === "web" && !source && !editing ? button("Comment on selection", begin, !selection || saving || !doc || conflict) : null}
        <Text style={muted}>{doc ? `${doc.comments.filter(c => !c.resolved).length} open comments` : "Loading…"}</Text>
      </View>
      {Platform.OS !== "web" ? <Text style={muted}>Select and add comments from desktop or web. Saved comments are readable here.</Text> : null}
      {error ? <Text selectable style={{ color: colors.statusDanger }}>{error}</Text> : null}
      {conflict ? <View style={{ gap: 8 }}><Text style={text}>The file changed. Reload it before saving; your comment draft will be kept.</Text>{button("Reload file", () => void load(), saving)}</View> : null}
      {editing && selection ? <View style={{ gap: 8 }}>
        <Text numberOfLines={3} style={muted}>“{selection.quote}”</Text>
        <TextInput accessibilityLabel="Comment" placeholder="Write a comment for the agent…" placeholderTextColor={colors.foregroundMuted} multiline autoFocus
          value={draft} editable={!saving} onChangeText={setDraft} style={{ ...text, padding: 10, minHeight: 72, borderWidth: 1, borderColor: colors.border, borderRadius: 6 }} />
        <View style={{ flexDirection: "row", gap: 8 }}>{button(saving ? "Saving…" : "Save comment", () => void save(), saving || conflict || !draft.trim())}{button("Cancel", cancel, saving)}</View>
      </View> : null}
    </View>
    {doc ? <View style={{ flex: 1, minHeight: 0, flexDirection: compact ? "column" : "row" }}>
      <ScrollView testID="review-document-pane" style={{ flex: 2 }} contentContainerStyle={{ paddingHorizontal: compact ? 20 : 64, paddingVertical: compact ? 20 : 32 }}>
        {source ? <Text selectable style={{ ...text, fontFamily: "monospace" }}>{serialize(doc.body, doc.comments)}</Text> :
          <View ref={root} testID="review-document" style={{ width: "100%", maxWidth: 800, alignSelf: "center" }}><Markdown>{doc.body}</Markdown></View>}
      </ScrollView>
      {!source ? <ScrollView testID="review-comments-pane" style={{ flex: 1, borderLeftWidth: compact ? 0 : 1, borderTopWidth: compact ? 1 : 0, borderColor: colors.border }} contentContainerStyle={{ padding: 14, gap: 12 }}>
        <Text style={{ ...text, fontWeight: "600" }}>Comments</Text>
        {!doc.comments.length ? <Text style={muted}>Select a passage in the document, then choose Comment on selection.</Text> : null}
        {doc.comments.map(item => <View key={item.id} style={{ padding: 12, gap: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface1, opacity: item.resolved ? 0.65 : 1 }}>
          <Text selectable style={muted}>“{item.quote}”</Text>
          <Text selectable style={text}>{item.text}</Text>
          <Text style={muted}>{item.author} · {item.resolved ? "Resolved" : "Open"}</Text>
          {button(item.resolved ? "Reopen" : "Resolve", () => void persist(doc.comments.map(c => c.id === item.id ? { ...c, resolved: !c.resolved } : c)), saving || conflict || editing)}
        </View>)}
      </ScrollView> : null}
    </View> : null}
  </View>;
}
