# Version 1.0.0 release record

The plugin retains the `paseo-markdown-comments` installation ID and `paseo-review:v1` storage format from the original local version. Existing comments and author names are preserved. The display name is now Markdown comments; new comments use Reviewer as the author.

## Validation

The real browser-to-daemon journey has been verified with Paseo daemon 0.16.2, browser app 0.18.0 and plugin SDK 0.16.2 on Linux:

- Select rendered text, save a comment, and read the actual file. The document body remains unchanged.
- Reload the app, select the viewer again, and recover the saved comment and highlight.
- Resolve and reopen a comment, confirming both changes on disk.
- Select text across bold formatting and save the rendered quote.
- Modify the file externally during a draft. Saving is blocked; Reload preserves the draft; the next save preserves the external edit.
- Switch light/dark themes and use a 600px browser viewport. Comments stack below the document based on the panel's measured width.
- Check the live plugin catalog, client bundle, runtime errors and daemon plugin logs.
- Verify stable serialization, CRLF and Unicode preservation, HTML comment terminator escaping, and repeated-quote disambiguation.

`npm run typecheck` and `npm run test:e2e` are the repeatable checks. The latter writes a dated report and cropped screenshots to the ignored `artifacts/` folder. Listing screenshots in `assets/` use synthetic test content.

Native desktop, iOS and Android clients have not been independently tested. Native text-selection integration is not implemented. The browser tests cover desktop and compact layouts.

## Install and update

See [README.md](../README.md) for Git installation and local development commands. The source release is tag `v1.0.0` in [Rob192/paseo-markdown-comments](https://github.com/Rob192/paseo-markdown-comments). Registry acceptance is a separate review step; a submitted issue is not proof of publication.

No npm publication, database migration, daemon restart, extra service, account or API key is required. The local installation is updated by reloading its source. A Git installation is updated through Paseo's plugin update action. Do not enable plugins globally on another host without that host owner's agreement.

For an existing local installation, keep the plugin ID and reload after typechecking. Comments are not migrated or rewritten by upgrading. They change only after a user saves a comment or its resolution state.

If an update fails, select Paseo's built-in Markdown viewer and reinstall a known Git reference. Disabling or removing the plugin preserves the review metadata inside documents. Never delete metadata as an upgrade-recovery step.

## Environment status

The working source and local runtime are on the author's Linux daemon, where the full journey is tested. No other user's installation has been changed. GitHub publication and catalogue intake must be verified separately before being reported as complete. The catalogue maintainers own approval of the listing.
