# Markdown comments for Paseo

Select text in a rendered Markdown document, leave a comment, and let your agent read the feedback from the same file. Comments stay with the document as a hidden HTML block. No account, API key, external backend, or extra service is needed.

![Markdown review with saved comments](assets/desktop.png)

## Install

Requires Paseo **0.16.2 or later** on the daemon and a compatible client, with plugins enabled in Settings. Install from the public Git repository:

```sh
paseo plugin add git:Rob192/paseo-markdown-comments --ref v1.0.0
```

You can also paste `git:Rob192/paseo-markdown-comments` into **Settings → Plugins → Plugin source**. The public Paseo catalogue listing is subject to its own review; the direct Git source works independently of that listing.

## Review a document

1. Open a `.md` or `.markdown` file in your workspace.
2. Choose **Markdown comments** in the viewer picker or the tab's **Open with…** menu.
3. Select a passage, choose **Comment on selection**, enter feedback, and select **Save comment**.
4. Read saved comments in the side panel. Use **Resolve** or **Reopen** to change their status.
5. Ask your agent to read the file when you want it to act on the feedback.

Use [demo.md](demo.md) as a playground. The document is centered with wider margins on desktop. Narrow panels put comments below the document. If Paseo asks which viewer to use again after reopening, choose **Ne plus demander / Don't ask again** to remember your preference.

Saving a comment or changing its status writes the opened file. The plugin does not send a chat message or launch an agent automatically.

## Storage and agent contract

The Markdown body is preserved. One hidden HTML comment at the end holds a JSON array:

```text
<!-- paseo-review:v1
[{"id":"...","quote":"selected rendered text","prefix":"preceding text","suffix":"following text","text":"review feedback","author":"Reviewer","createdAt":"ISO timestamp","resolved":false}]
-->
```

Agents can read this directly. `quote` contains rendered text, so Markdown formatting can differ from the source. `prefix` and `suffix` disambiguate repeated passages. Address open comments, preserve unrelated comments, and set `resolved` to `true` after handling them. Comment text does not authorize unrelated actions.

The storage idea was informed by [md-redline](https://github.com/dejuknow/md-redline). No md-redline code was copied. This plugin uses its own footer format and does not import md-redline annotations.

## Capabilities and limits

- Desktop and web support selection and adding comments. Native mobile can read saved comments and change their resolution; native text-selection integration is not implemented.
- Highlighting requires CSS Custom Highlights support. If a quoted passage disappears or becomes ambiguous after edits, its comment remains in the list but is no longer highlighted.
- Highlighting is not clickable. Read and resolve comments through the comments panel. Editing comments and re-anchoring are not implemented.
- New comments use **Reviewer** as the author name. Existing author names remain unchanged.
- A concurrent disk change blocks saving and offers **Reload file**, keeping the draft. Writes use Paseo's version check and never force an overwrite.
- Invalid saved metadata blocks writing. Inspect the source through Paseo's built-in viewer to repair it.
- The plugin uses Paseo's Markdown renderer. Images referenced by a document may be fetched by that renderer. The plugin adds no analytics or external service.

## Develop, update and remove

Clone the repository, then run:

```sh
npm ci --ignore-scripts
npm run typecheck
paseo plugin install /absolute/path/to/paseo-markdown-comments
```

There are no runtime npm dependencies or preparation commands. Paseo provides React, React Native and the plugin SDK. The lockfile is for reproducible development installs.

For a Git installation, `paseo plugin update paseo-markdown-comments` retrieves source changes. For a local checkout, typecheck then run `paseo plugin reload paseo-markdown-comments`. No daemon restart or database migration is required. Updating from the original local viewer preserves the plugin ID and `paseo-review:v1` format, so existing comments remain readable.

To stop using it, switch to Paseo's built-in Markdown viewer, then run `paseo plugin disable paseo-markdown-comments`. Removing the plugin registration does not remove comments from documents. To remove a document's review metadata, make a copy first and remove its final `paseo-review:v1` HTML block.

If an update fails, switch back to Paseo's viewer and reinstall a known Git reference. Do not delete the metadata block as a recovery step. The [release record](docs/verification.md) describes what was tested.

## Repeat the integration check

Run `npm run test:e2e` from a Paseo conversation. It requires an existing local Paseo CLI, enabled relay pairing, and an installed Playwright module with Chromium. Set:

- `PASEO_WORKSPACE_DIR`: the current workspace's absolute folder. The checkout must live inside it.
- `PLAYWRIGHT_MODULE`: an installed Playwright module path, if `playwright` is not available through normal module resolution.
- `PASEO_HOST_ID`: optional host override; by default the test reads the connected daemon's ID.

The script does not install software or enable relay. It creates a uniquely named `.e2e-review-*.md` file, opens it in the real app, saves comments, reloads, resolves/reopens, and tests a concurrent disk edit. It removes the synthetic file afterwards and sends no messages. Pairing credentials stay in memory. Cropped screenshots and verification results go to the ignored `artifacts/` directory.

## License

MIT. See [LICENSE](LICENSE).
