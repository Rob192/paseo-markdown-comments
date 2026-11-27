// Real browser -> installed Paseo plugin -> daemon file API -> synthetic local .md.
// No messages are sent and pairing credentials stay in process memory.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync, realpathSync, mkdirSync } from 'node:fs';
import { dirname, resolve, basename, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = resolve(dirname(realpathSync(execFileSync('which', ['paseo'], { encoding: 'utf8' }).trim())), '..');
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { connectToDaemon } = await import(pathToFileURL(resolve(cli, 'dist/utils/client.js')));
const { homedir } = await import('node:os');
const js = ts.transpileModule(readFileSync(resolve(root, 'shared/comments.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const { parse, serialize, locate } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const fixture = resolve(root, `.e2e-review-${process.pid}.md`);
const initial = '# Review playground\n\nLaunch on Friday afternoon.\n\nKeep it **simple** and ship early.\n';
const checks = [];
const timeout = 30000;
let browser, client, page;
writeFileSync(fixture, initial, { flag: 'wx' });

async function waitFor(check, message) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await check()) return;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error(message);
}

async function select(page, quote) {
  await page.getByTestId('review-document').evaluate((root, quote) => {
    const all = root.textContent;
    const start = all.indexOf(quote);
    if (start < 0) throw new Error('Test quote missing');
    const range = document.createRange();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n, offset = 0, started = false;
    while ((n = walker.nextNode())) {
      const end = offset + n.textContent.length;
      if (!started && start < end) { range.setStart(n, start - offset); started = true; }
      if (started && start + quote.length <= end) { range.setEnd(n, start + quote.length - offset); break; }
      offset = end;
    }
    const selected = document.getSelection(); selected.removeAllRanges(); selected.addRange(range);
  }, quote);
  await page.getByRole('button', { name: 'Comment on selection', exact: true }).click();
}

try {
  // Format properties protect real document content, including CRLF and HTML delimiters.
  const sample = { id: 'format', quote: 'repeat', prefix: 'one ', suffix: ' two', text: 'test --> <!-- 🐸', author: 'Reviewer', createdAt: new Date().toISOString(), resolved: false };
  const body = '# Heading\r\n\r\nA **document**.\r\n';
  let encoded = serialize(body, [sample]);
  for (let i = 0; i < 10; i++) { const decoded = parse(encoded); assert.equal(decoded.body, body); encoded = serialize(decoded.body, decoded.comments); }
  assert.equal(encoded, serialize(body, [sample]));
  assert.deepEqual(parse(encoded).comments, [sample]);
  assert.equal((encoded.match(/-->/g) || []).length, 1);
  assert.equal(locate('one repeat two repeat', sample), 4);
  assert.equal(locate('repeat repeat', { quote: 'repeat', prefix: '', suffix: '' }), null);
  checks.push('format preserves body, CRLF, Unicode; stable saves; delimiter escaping; duplicate quotes');

  client = await connectToDaemon({ target: { kind: 'instance', home: homedir() + '/.paseo' } });
  const plugin = (await client.listPlugins()).find(p => p.id === 'paseo-markdown-comments');
  assert.equal(plugin?.status, 'running');
  const entry = (await client.getPluginCatalog()).find(p => p.id === plugin.id);
  assert(entry?.clientBundle, 'Live daemon must supply the client bundle');
  checks.push('installed plugin running; live client bundle available');

  const pair = JSON.parse(execFileSync('paseo', ['pair', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(timeout);
  const pluginErrors = [];
  page.on('pageerror', e => { if (/review|markdown.comments/i.test(e.message)) pluginErrors.push(e.message); });
  await page.goto(pair.url, { waitUntil: 'domcontentloaded' });
  await page.getByText(/^(Se connecter|Connect)$/).click();
  await page.getByRole('button', { name: /^(Nouvel espace de travail|New workspace)$/ }).waitFor();
  await page.waitForTimeout(8000); // Let pairing persist before the full-page navigation.
  const agentId = process.env.PASEO_AGENT_ID;
  assert(agentId, 'Run from a Paseo conversation with PASEO_AGENT_ID set');
  const server = client.getLastServerInfoMessage();
  await page.goto(`${new URL(pair.url).origin}/h/${process.env.PASEO_HOST_ID || server.serverId}/agent/${agentId}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  await page.getByRole('button', { name: /explorer|explorateur/i }).click();
  await page.getByText(/^(Fichiers|Files)$/).last().click();
  assert(process.env.PASEO_WORKSPACE_DIR, 'Set PASEO_WORKSPACE_DIR to the current workspace folder');
  const folder = relative(process.env.PASEO_WORKSPACE_DIR, root);
  assert(!folder.startsWith('..'), 'The plugin checkout must be inside the current workspace');
  for (const segment of folder.split(sep).filter(Boolean)) await page.getByText(segment, { exact: true }).click();
  await page.getByText(basename(fixture), { exact: true }).click();
  await page.getByText('Markdown comments — paseo-markdown-comments', { exact: true }).click();
  await page.getByText(/^(Utiliser|Use)$/).click();
  await page.getByTestId('review-document').waitFor();

  await select(page, 'Friday afternoon');
  await page.getByRole('textbox', { name: 'Comment', exact: true }).fill('Launch Monday instead. --> Keep this text.');
  await page.getByRole('button', { name: 'Save comment', exact: true }).click();
  await waitFor(() => parse(readFileSync(fixture, 'utf8')).comments.length === 1, 'UI save did not reach the real file');
  assert.equal(parse(readFileSync(fixture, 'utf8')).body, initial);
  assert.equal(parse(readFileSync(fixture, 'utf8')).comments[0].text, 'Launch Monday instead. --> Keep this text.');
  await waitFor(() => page.evaluate(() => [...CSS.highlights.values()].some(h => h.size === 1)), 'Saved selection was not highlighted');
  checks.push('rendered selection -> UI comment -> real file; body unchanged; highlight visible');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('Markdown comments — paseo-markdown-comments', { exact: true }).click();
  await page.getByText(/^(Utiliser|Use)$/).click();
  await page.getByTestId('review-document').waitFor();
  await page.getByText('Launch Monday instead. --> Keep this text.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Resolve', exact: true }).click();
  await waitFor(() => parse(readFileSync(fixture, 'utf8')).comments[0].resolved, 'Resolve did not persist');
  await page.getByRole('button', { name: 'Reopen', exact: true }).click();
  await waitFor(() => !parse(readFileSync(fixture, 'utf8')).comments[0].resolved, 'Reopen did not persist');
  checks.push('reload restores comment; resolve and reopen persist');

  await select(page, 'it simple and ship');
  await page.getByRole('textbox', { name: 'Comment', exact: true }).fill('Comment spanning bold text.');
  const current = parse(readFileSync(fixture, 'utf8'));
  const changedBody = current.body + '\nExternal agent edit.\n';
  writeFileSync(fixture, serialize(changedBody, current.comments));
  await page.getByRole('button', { name: 'Reload file', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Save comment', exact: true }).isDisabled(), true);
  assert.equal(await page.getByRole('textbox', { name: 'Comment', exact: true }).inputValue(), 'Comment spanning bold text.');
  await page.getByRole('button', { name: 'Reload file', exact: true }).click();
  await page.getByText('External agent edit.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Save comment', exact: true }).click();
  await waitFor(() => parse(readFileSync(fixture, 'utf8')).comments.length === 2, 'Comment after conflict reload did not persist');
  assert.equal(parse(readFileSync(fixture, 'utf8')).body, changedBody);
  assert.equal(parse(readFileSync(fixture, 'utf8')).comments[1].quote, 'it simple and ship');
  checks.push('selection across Markdown formatting; concurrent edit blocks save; reload keeps draft and external edits');

  const artifactDir = resolve(root, 'artifacts'); mkdirSync(artifactDir, { recursive: true });
  const panel = page.getByText('Comments are saved in this Markdown file', { exact: true }).locator('../..');
  await panel.screenshot({ path: resolve(artifactDir, 'desktop.png') });
  const lightBackground = await panel.evaluate(x => getComputedStyle(x).backgroundColor);
  await page.emulateMedia({ colorScheme: 'dark' });
  await waitFor(async () => (await panel.evaluate(x => getComputedStyle(x).backgroundColor)) !== lightBackground, 'Plugin did not follow dark theme');
  await panel.screenshot({ path: resolve(artifactDir, 'desktop-dark.png') });
  await page.setViewportSize({ width: 600, height: 900 });
  await page.getByTestId('review-document').waitFor();
  await waitFor(async () => {
    const docBox = await page.getByTestId('review-document-pane').boundingBox();
    const commentsBox = await page.getByTestId('review-comments-pane').boundingBox();
    return docBox && commentsBox && commentsBox.y >= docBox.y + docBox.height - 1;
  }, 'Narrow panels must stack comments below the document');
  assert(await page.getByText('Comment spanning bold text.', { exact: true }).isVisible());
  await panel.screenshot({ path: resolve(artifactDir, 'compact.png') });
  assert.equal(pluginErrors.length, 0, 'No plugin runtime errors');
  const logs = await client.getPluginLogs('paseo-markdown-comments');
  assert(!logs.some(x => x.stream === 'stderr' && /error|failed|exception/i.test(x.message)));
  checks.push('light/dark themes and compact layout; screenshots; no plugin runtime/startup errors');
  writeFileSync(resolve(artifactDir, 'verification.json'), JSON.stringify({ at: new Date().toISOString(), host: server.hostname, daemon: server.version, checks }, null, 2));
  console.log(JSON.stringify({ ok: true, checks }, null, 2));
} catch (error) {
  // Avoid printing a pairing URL in browser navigation failures.
  console.error(String(error.message).replace(/https?:\/\/\S+/g, '[URL redacted]'));
  if (page) await page.screenshot({path:'/tmp/paseo-review-e2e-failure.png'});
  process.exitCode = 1;
} finally {
  await browser?.close(); await client?.close(); unlinkSync(fixture);
}
