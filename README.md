# Paste Mate

**A Chrome extension for restoring normal copy, cut, and paste behavior on hostnames you choose, with a persistent text scratchpad.**

<p align="center"><img src="assets/logo.png" width="160" alt="Paste Mate paper, pen, and eraser logo"></p>

Paste Mate is a Manifest V3 extension based on [Don't F*** With Paste](https://github.com/jswanner/DontF-WithPaste). It keeps the upstream project's copy, cut, and paste event approach, adds exact-hostname activation rules, and provides a popup scratchpad for text you choose to save or copy.

## Overview

Some websites attach JavaScript handlers to copy, cut, or paste events and cancel the browser's normal action. Paste Mate lets you add a hostname rule for a site where you want those page handlers to stop receiving these events. The browser's normal action can then proceed.

This can help when a site blocks ordinary text editing or copying through DOM event handlers. It does not override every restriction: keyboard handlers, `beforeinput` handlers, browser restrictions, and other mechanisms are outside the extension's event interception.

The popup also includes a persistent scratchpad for text such as notes, commands, addresses, URLs, and code. It does not monitor the system clipboard. Clipboard copying from the scratchpad happens only when you press its **Copy** button.

## Features

- **Hostname rules:** enable protection for an exact hostname. `example.com` does not match `sub.example.com`, `notexample.com`, or `example.com.evil.net`.
- **Per-frame activation:** the background service worker evaluates each content script's own frame URL, including iframe URLs.
- **Copy, cut, and paste event handling:** when active, a capture-phase listener on `window` calls `stopImmediatePropagation()` for those three DOM events.
- **Persistent scratchpad:** a multiline text area with debounced saving, character count, Copy, Select all, and a two-step Clear action.
- **Popup site controls:** inspect the current supported hostname and turn its rule on or off.
- **Options page:** edit the saved hostname rules.
- **No application backend:** the extension source contains no application network requests or telemetry code.

The options page currently uses the older words “pattern” and “regular expression” in its explanatory text. Those labels are out of date: the implementation validates hostnames and matches exact normalized hostnames.

## Interface and screenshots

The repository contains the branding image at [`assets/logo.png`](assets/logo.png), but it does not contain screenshots of the popup or options page. The logo shown above is not a screenshot.

A popup screenshot and an options-page screenshot would help readers preview the interface. They can be added here later after capturing the actual extension UI.

## Installation in Chrome

Paste Mate is not presented here as a Chrome Web Store release. Load the project folder as an unpacked extension:

1. Download the repository as a ZIP from [the Paste Mate GitHub repository](https://github.com/smukherjee-07/Paste-Mate) and extract it, or open a copy you already have.
2. In Chrome, visit `chrome://extensions`.
3. Turn on **Developer mode**.
4. Select **Load unpacked**.
5. Choose the project directory containing `manifest.json` (the repository root, not its `test` directory).
6. Confirm that **Paste Mate** appears in the extensions list.
7. Open the extension popup from Chrome's toolbar. If the icon is not visible, use the Extensions menu to pin it.
8. Visit a regular HTTP or HTTPS site, open the popup, and enable protection for that hostname. Reload the site before testing its page scripts.

After changing extension files, return to `chrome://extensions`, press the extension's **Reload** button, and reload the website tab being tested. A content script already injected into a page does not get replaced merely by reloading the extension.

## How it works

### Extension architecture

The extension uses a Manifest V3 module service worker and a statically declared content script. No build step is configured.

The content script is declared for `<all_urls>`, all frames, at `document_start`. Chrome does not allow content scripts to run on every browser-controlled or otherwise restricted page even when a broad match pattern is declared. The rule matcher also accepts only HTTP and HTTPS page URLs.

### Event and activation flow

1. At `document_start`, `content.js` immediately registers capture-phase `copy`, `cut`, and `paste` listeners on that frame's `window`. Its module-level `active` flag starts as `false`.
2. The content script sends `{ didLoad: true }` to the background service worker.
3. The service worker reads the saved rules, evaluates the URL supplied by the sending frame, and replies with the existing `{ active: true }` or `{ active: false }` state targeted to that frame (using its document ID when available, otherwise its frame ID).
4. When an event reaches the content script's listener while active, the listener calls `stopImmediatePropagation()`. It does **not** call `preventDefault()`.
5. By stopping propagation at the window capture phase, the handler prevents later page event listeners from seeing that event. Since Paste Mate does not cancel the event's default action, the browser can perform its normal copy, cut, or paste action.
6. When the `rules` storage key changes, the service worker refreshes the rules and asks content scripts in open tabs to recheck. Each frame then reports its own URL again. Tab activation and navigation also prompt the service worker to refresh the toolbar title for that tab.

The early listener registration is important, but the listener is initially inactive. It stays inactive until the background has completed a rules read and sent the frame's matching state. Consequently, page initialization can occur during that asynchronous interval. The code retries checks around rule refreshes and service-worker restarts, but this does not make activation synchronous or eliminate every timing race.

`stopImmediatePropagation()` is an event propagation operation, not a keyboard shortcut hook and not a clipboard API. Paste Mate does not intercept Ctrl+V or Cmd+V, does not prevent context menus, and does not block selection. A website using keyboard handling, `beforeinput`, browser-level restrictions, or other logic may still restrict the action. The extension also does not promise that every website or iframe can be modified.

### Hostname matching

Rules are stored as hostname strings, for example `example.com`. Matching is case-insensitive and normalizes a trailing dot. The URL's scheme, path, query, and port do not form part of the rule. Subdomains require separate rules: `example.com` matches `https://example.com:8443/path`, but not `https://www.example.com/`.

Only HTTP and HTTPS URLs are accepted by `Rule.test`. Unsupported or restricted pages such as `chrome://` pages do not have a supported hostname for the popup's current-site control. Missing frame URLs are treated as inactive by the background check.

### Storage and lifecycle

`dfwp.js` selects `browser.storage.sync` for website rules when that API exists, with `browser.storage.local` as a fallback. The scratchpad explicitly uses `browser.storage.local` under the separate `scratchpad` key. Its value has the shape `{ version: 1, text, updatedAt }`.

The popup queues scratchpad writes, waits about 400 ms after typing before saving, and starts a flush on `pagehide`. A resolved write updates the status to **Saved**; a rejected write shows **Couldn't save**. A browser may close a popup while an asynchronous operation is still in flight, so the page-hide flush should not be treated as a guarantee against every possible interruption. The scratchpad does not trim text intentionally in its persistence code.

The service worker reloads rules when it starts and waits for its rule-read cycle before making activation decisions. A failed read is logged and treated as an empty rule set, so protection will be inactive until rules are loaded successfully or another refresh occurs.

## Project structure

```text
Paste-Mate/
├── assets/
│   ├── icon16.png, icon32.png, icon48.png, icon128.png
│   ├── logo.png
│   └── logo-source.png
├── test/
│   ├── hostname-tests.html
│   ├── hostname-tests.js
│   ├── lab.html
│   ├── lab.js
│   ├── lab-frame.html
│   ├── index.html
│   ├── script.js
│   └── iframe.html
├── background.js
├── content.js
├── dfwp.js
├── manifest.json
├── options.html
├── options.js
├── popup.html
├── popup.js
└── styles.css
```

| File | Responsibility |
| --- | --- |
| [`manifest.json`](manifest.json) | Manifest V3 metadata, permissions, popup, options page, service worker, icons, and content-script injection rules. |
| [`background.js`](background.js) | Loads and refreshes rules, decides activation per frame, sends state messages, and updates the toolbar title. |
| [`content.js`](content.js) | Registers the three early event listeners, tracks its frame's active flag, and exchanges activation/recheck messages. |
| [`dfwp.js`](dfwp.js) | Selects the storage API and implements `Rule`, `Rules`, and rule editor helpers. |
| [`popup.html`](popup.html), [`popup.js`](popup.js), [`styles.css`](styles.css) | Popup markup, scratchpad and site/rule controls, and shared styling. |
| [`options.html`](options.html), [`options.js`](options.js) | Full rule editor. |
| [`test/lab.html`](test/lab.html), [`test/lab.js`](test/lab.js), [`test/lab-frame.html`](test/lab-frame.html) | Manual event tests, including a two-port iframe fixture. |
| [`test/hostname-tests.html`](test/hostname-tests.html), [`test/hostname-tests.js`](test/hostname-tests.js) | Browser page that exercises the actual `Rule.test` and validation methods. |
| [`test/index.html`](test/index.html), [`test/script.js`](test/script.js), [`test/iframe.html`](test/iframe.html) | Earlier manual restriction fixture with a same-origin iframe. |
| [`assets/`](assets/) | Extension icons, popup logo, and source branding image. |

## Development setup

### Prerequisites

- A recent Google Chrome version that supports Manifest V3 extensions.
- A text editor such as VS Code.
- Python 3 only if you want to serve the manual test lab over HTTP.

The repository has no `package.json`, build configuration, framework, or installed test runner. The extension is loaded directly from its root folder.

### Working on the extension

1. Open the repository root in your editor.
2. Make a focused change in the file responsible for that behavior (see the structure table).
3. Load or reload the unpacked extension at `chrome://extensions`.
4. Reload the page under test so Chrome injects the current content script.
5. Verify both an unconfigured hostname and a configured hostname, and include a frame case when changing activation or event behavior.

For logs and debugging:

- **Service worker:** open `chrome://extensions`, find Paste Mate, and select its service worker **Inspect** link.
- **Content script:** open DevTools on the test page and select the relevant frame in the Console context selector. Content scripts run in an isolated JavaScript world.
- **Popup:** open the popup, right-click it, and choose **Inspect** while it is open.
- **Options page:** open the options page and use that page's DevTools.

## Testing

There is no configured test runner or CI test command. The hostname test page evaluates its cases when opened in Chrome, while the event fixtures are manual. Their presence is not evidence that all cases have passed.

### Manual event lab

Open two PowerShell windows with the repository root as the current directory. Run one server in each window:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

In the second window, use port 8001:

```powershell
python -m http.server 8001 --bind 127.0.0.1
```

Open [`http://127.0.0.1:8000/test/lab.html`](http://127.0.0.1:8000/test/lab.html). The page embeds `http://127.0.0.1:8001/test/lab-frame.html`. The different ports make the iframe a different origin, while both pages have the same hostname; this is useful for distinguishing origin boundaries from hostname-rule matching.

The labelled cases are:

1. Unblocked paste control.
2. Inline `onpaste="return false"`.
3. Element paste listener calling `preventDefault()`.
4. Document bubble-phase paste listener calling `preventDefault()`.
5. Document capture-phase paste listener calling `preventDefault()`.
6. Window capture-phase paste listener calling `preventDefault()`.
7. Keyboard shortcut handler for Ctrl/Cmd+V.
8. `beforeinput` handler for `insertFromPaste`.
9. Cut controls and equivalent inline, element, document, and window event listeners.
10. Copy-out paragraph with an inline copy blocker and a neutral paste destination.
11. `contextmenu` and `selectstart` informational controls.
12. Cross-origin iframe versions of inline and element paste blockers.

Try the lab first with Paste Mate inactive. Then add `127.0.0.1` as a hostname rule from the popup and reload the lab tab to test with protection active. Record each result by hand. Cases 7, 8, and 11 test mechanisms Paste Mate does not intercept; do not treat a failure there as a broken copy/paste event listener. The extension only stops event propagation when a matching rule is active; results for your browser, operating system, and page should be recorded rather than assumed.

The iframe is served from the second port so it is cross-origin from the main lab page. Because hostname rules ignore ports and both URLs use `127.0.0.1`, a rule for that hostname applies to both frames, subject to Chrome allowing injection in each frame.

### Hostname rule test page

With Paste Mate loaded in Chrome, find its extension ID at `chrome://extensions` and open:

```text
chrome-extension://<extension-id>/test/hostname-tests.html
```

The page runs 15 URL/rule matching cases and 8 hostname validation cases using the implementation in `dfwp.js`; each row displays PASS or FAIL. This page needs the extension's own context because `dfwp.js` obtains the Chrome extension storage API. No test result is asserted by this README.

### Dynamic update and lifecycle checks

These are manual checks; the repository does not automate them:

- Add or remove the current hostname rule in the popup while the page remains open. Try the lab inputs again after the UI reports completion.
- Open two tabs on different local or public hostnames, configure a rule for one, and compare their toolbar titles and event results.
- Put a rule for a different hostname in an iframe fixture if available; verify the iframe's URL is considered separately from the top-level page.
- Reload the extension from `chrome://extensions`, reload the tested page, and repeat. For a service-worker restart check, inspect/stop the worker using Chrome's extension developer tools and then reload a page. Record observed results; storage and worker startup are asynchronous.
- On a restricted page such as `chrome://extensions`, verify that the popup reports the page as unavailable and disables its current-host control. Chrome does not permit ordinary content-script injection into many browser pages.

### Existing earlier fixture

`test/index.html` and its scripts demonstrate inline, property, and element event blockers and a same-origin iframe. It is another manual fixture, not an automated assertion suite. Serve the repository root with the same Python command and open `http://127.0.0.1:8000/test/index.html`.

## Configuration and permissions

The manifest declares these extension permissions:

| Permission or scope | Why it is used | Less privileged alternative |
| --- | --- | --- |
| `storage` | Persist hostname rules and scratchpad text through Chrome extension storage APIs. | Removing it would require giving up persistence. |
| `tabs` | Query the active tab in the popup and get, query, message, and update title state for tabs in the service worker. | `activeTab` is temporary and would not replace rechecking and messaging across open tabs, so it is not a direct substitute for this behavior. |
| Content script match pattern `<all_urls>` | Request static content-script injection for supported URLs in all frames, so a user can choose which hostnames to activate. This broad match scope is separate from the two entries in the manifest's `permissions` array. | An explicit host allowlist would be narrower, but would exclude other sites until the manifest changed. Browser-controlled and restricted pages remain unavailable either way. |

No `clipboardRead`, `clipboardWrite`, `activeTab`, `scripting`, or `contextMenus` permission is declared. The scratchpad's Copy button uses an explicit user action and a fallback; the content script does not read clipboard contents.

To enable a site, add its hostname, such as `example.com`, using the popup or options page. Rules are exact hostname matches: add `sub.example.com` separately if needed. Empty, whitespace-containing, and invalid hostnames are rejected by the rule validation code.

## Data and privacy

- **Website rules:** stored under the `rules` key using `storage.sync` when available, otherwise `storage.local`. Chrome may synchronize `storage.sync` data according to the user's Chrome profile settings.
- **Scratchpad:** stored separately under the `scratchpad` key in `storage.local`; it is not part of website-rule matching.
- **Clipboard:** Paste Mate does not poll, monitor, or automatically save clipboard contents. The user can explicitly press **Copy** to write the scratchpad text to the clipboard.
- **Network:** the inspected extension source contains no application server, analytics, or telemetry calls. Chrome's own sync behavior for `storage.sync` is controlled by Chrome.

These statements describe the code in this repository; they are not a security audit or a guarantee about the user's browser environment.

## Limitations and troubleshooting

| Symptom | Likely explanation and check |
| --- | --- |
| A site still blocks paste | Confirm the exact hostname rule is saved and reload the page. Paste Mate targets DOM `copy`, `cut`, and `paste` propagation. Keyboard handlers, `beforeinput`, browser restrictions, or other page logic are outside that mechanism. |
| A subdomain is not active | Rules are exact hostnames. Add the subdomain as its own rule. A parent hostname does not imply subdomain matching. |
| Protection starts after the page begins loading | The listener is installed at `document_start`, but starts inactive. The service worker must read rules and send the frame state asynchronously. This can leave an initialization window. |
| One iframe differs from its parent | Each frame is checked against its own URL, but Chrome may restrict injection into browser-controlled pages or frames. Inspect the frame's URL and the content script console context. |
| Toolbar title or activation looks stale | Check the service worker console, confirm rules saved, reload the extension, and reload the page. The worker may be starting or refreshing storage. |
| A rule will not save | Check hostname validation and the extension service worker/options console for storage errors. Rules require a hostname, not a URL or regular expression. |
| The popup says the page is unavailable | The active tab may be a browser-internal or otherwise unsupported URL. Current-site controls require a valid HTTP or HTTPS hostname. |
| Scratchpad text is not retained | Wait for the save status, check for **Couldn't save**, and inspect the popup console. A popup closing during an unresolved asynchronous write can interrupt the page-hide flush. |
| A test page does not load as expected | Confirm the local server is running from the repository root and use the URLs above. The cross-origin fixture requires both ports. |

## Roadmap

The items below are proposals, not commitments.

### High priority

- [ ] Reduce the asynchronous inactive window while keeping unrelated hostnames inactive.
- [ ] Expand repeatable coverage for frame-specific activation, navigation, storage changes, and service-worker restarts.
- [ ] Improve rule-read and storage-write diagnostics for users.
- [ ] Update the options page's stale pattern/regular-expression wording.

### Medium priority

- [ ] Improve rule editing and validation feedback in the options page.
- [ ] Review scratchpad save behavior during popup closure and storage failures.
- [ ] Add captured screenshots and improve keyboard/screen-reader usability checks.
- [ ] Consider user-controlled import/export for rules and scratchpad data.

### Longer-term possibilities

- [ ] Evaluate automated Chromium browser tests without adding unnecessary runtime dependencies.
- [ ] Assess additional browser support against each browser's extension APIs and event behavior.
- [ ] Prepare a Chrome Web Store release only after packaging, licensing, and behavior have been reviewed.

## Contributing

1. Fork [the repository](https://github.com/smukherjee-07/Paste-Mate) on GitHub and create a focused branch.
2. Keep changes small and scoped to the relevant component. Avoid new permissions or dependencies unless the feature requires them and their impact is explained.
3. Update the relevant manual tests when changing event handling, rules, frames, storage, or UI behavior.
4. Load the unpacked extension in Chrome, run the hostname page and relevant manual lab cases, and report which checks you performed.
5. Open a pull request describing the reason for the change, implementation, and test results. Use a concise commit message that describes one logical change.

Report bugs and propose enhancements through the repository's GitHub Issues page if Issues are enabled. The repository's issue settings were not verified during this audit.

## Development Principles

1. Correctness before feature quantity.
2. Keep permissions minimal.
3. Test behavior across frames.
4. Keep responsibilities clear between the manifest, service worker, content script, shared rules, and UI.
5. Avoid unnecessary dependencies.
6. Prefer understandable, maintainable code.
7. Test changes before merging and state what was actually tested.
8. Keep documentation aligned with the implementation.
9. Respect upstream licensing and attribution.
10. Avoid unnecessary complexity.

## License and attribution

Paste Mate is based on [jswanner/DontF-WithPaste](https://github.com/jswanner/DontF-WithPaste). The upstream project identifies itself as MIT-licensed and credits **Copyright (c) 2015 Jacob Swanner**.

This repository snapshot contains no root `LICENSE`, `LICENSE.md`, or `COPYING` file. Therefore this README does not claim that the Paste Mate repository has an independently specified license. Before redistributing the fork, confirm and include the applicable license and preserve the upstream notice and license terms for any reused upstream material.

## Acknowledgements

Thanks to Jacob Swanner for the original Don't F*** With Paste project. Paste Mate uses the Chrome Extensions APIs and standard browser technologies including JavaScript, HTML, and CSS.

## Project links

- [Paste Mate repository](https://github.com/smukherjee-07/Paste-Mate)
- [Original Don't F*** With Paste repository](https://github.com/jswanner/DontF-WithPaste)



