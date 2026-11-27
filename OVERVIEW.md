Review Markdown files with comments your agent can read directly from the file. Select rendered text, add a comment, and resolve or reopen saved comments in a side panel. The document is centered with generous margins, and comments move below it in narrow panels.

Comments are stored as a hidden HTML block at the end of the Markdown file. They travel with the document and remain readable in its source. The plugin does not send feedback automatically; ask your agent to read the file when you are ready.

Requires Paseo 0.16.2 or later. Desktop and web support adding comments. Native mobile can read saved comments. Browser highlighting requires CSS Custom Highlights support. New comments use Reviewer as the author name.

The plugin reads and writes the opened file through Paseo. Concurrent file changes block saving and offer a reload while keeping the draft. If a passage changes or becomes ambiguous, its comment remains in the list but may lose its highlight. It uses its own comment format and does not read md-redline annotations. Files retain their existing comments after upgrading.
