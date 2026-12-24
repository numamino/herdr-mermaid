# Security

## What this mod does

- Reads the file you open and hands each Mermaid block to `mmdc` (mermaid-cli), which draws it to a PNG by running the Chrome installed on your computer headless.
- Once a day, asks `api.github.com` for the latest mermaid-cli release. It sends nothing. If a newer release is out, the pane shows one line.
- Writes only inside `~/.config/herdr-app/mermaid-cache/`.

## Defences

The mod opens Markdown from other people, so diagram content is treated as untrusted.

- The Chrome that draws a diagram cannot reach the network or loopback. An `<img src="http://…">` inside a diagram is not fetched.
- Mermaid runs with `securityLevel: "strict"`, with limits on diagram size and edge count. A draw is stopped after 60 seconds.
- HTML inside the Markdown is shown as literal text.
- Programs run without a shell, with separate arguments. File names are built from a hash of the diagram only.
- The repo has no dependencies, no install script and no CI. Adding it is a file copy.

## Keeping up with new vulnerabilities

The mod relies on two things: mermaid-cli (with the Mermaid and Puppeteer inside it) and Chrome.

- Chrome is the one you already use, so its own updates apply.
- mermaid-cli: `brew upgrade mermaid-cli`. The pane tells you when a newer release is out.
- Advisories are published at https://github.com/mermaid-js/mermaid/security/advisories and https://github.com/mermaid-js/mermaid-cli/security/advisories.

## Reporting

Use **Report a vulnerability** on this repo's Security tab to report privately.
