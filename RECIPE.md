# Mermaid

A pane that shows a Markdown file with its Mermaid diagrams drawn as pictures: text and tables as they are, each ```` ```mermaid ```` block as an image, redrawn when the file changes. This is a piece you add to your own window, not a whole layout.

![Mermaid](preview.png)

This file is the brief: enough to build Mermaid from an empty folder. The files next to it are one build of it. If they don't work on your Herdr, or you want it different, build it again from here.

## What you see

- A header row, 12px padding left and right and 8px top and bottom, with a 1px bottom border: the file name in 13px semibold on the left; on the right the diagram count in 12px dim text ("2 diagrams"), then two bordered 12px buttons, **Reload** and **Open**.
- Below it, a scrolling column with 16px side padding: the document top to bottom. Markdown text and tables render natively at 13px and can be selected. Each diagram is an image at its natural size, scaled down to the pane's width when it is wider, never scaled up.
- A diagram that is still being drawn shows "Drawing…" in dim text. One that fails shows a box with a `blocked`-colored border: "This diagram could not be drawn", the renderer's message and the diagram's source.
- When a newer mermaid-cli is out, one 12px line under the header on the `raised` color: "mermaid-cli 12.3.0 is out (you have 12.2.0): brew upgrade mermaid-cli".
- With no file, one line of muted text saying how to open one.
- Colors come from `theme()`: `surface` background, `foreground` text, `border`, `muted`, `dim`, `hover`. Diagrams use Mermaid's `dark` theme when the `surface` color is dark, otherwise `default`, on a transparent background.

## How it behaves

- **Open** shows the system file picker. The chosen file is remembered and reopened next time.
- Clicking a `.md`, `.markdown` or `.mmd` path in a terminal opens it in a pane to the right of that terminal, but only when the file contains a Mermaid block (or is `.mmd`). Other files pass through to the usual opener.
- The view watches the file's folder and reloads when the file changes. Diagrams whose source did not change are not drawn again.
- **Reload** forgets what was drawn in this view and reads the file again.
- A `.mmd` file is one diagram with no text around it.
- Switching Herdr between light and dark draws the diagrams again in the matching Mermaid theme.
- It shows nothing about agents and has no animation.

## Built from

- **One mod**, `mods/mermaid/`, with `main.js`, `link.js` and `mod.json`. `mod.json` has `place: "none"`, a palette entry (`tab.new {mod: "mermaid", name: "Mermaid"}`) and a link rule `{"kind": "file", "pattern": "(?i)\\.(md|markdown|mmd)$"}`. There is no `layouts/` folder and no `keys.json`.
- **Opening it from elsewhere:** `pane.split {direction: "right", mod: "mermaid", props: {file: "<absolute path>"}}`, or `tab.new` with the same `mod` and `props`.
- **The view** uses `gpui-kit` (`View`, `div`, `image`) and `gpui-base` (`v_flex`, `h_flex`, `TextView`). The document is split on fenced `mermaid` blocks; text parts go to `TextView.markdown(id, text).raw_html(false).selectable(true)`, diagrams to `image(path).w(…).h(…)`. The root has `on_size_change` so wide diagrams can be fitted.
- **Drawing:** Herdr mods have no HTML or web view, so each diagram is drawn outside the app. The diagram source is written to `~/.config/herdr-app/mermaid-cache/<hash>.mmd` and drawn with

  ```
  mmdc -p puppeteer.json -c mermaid.json -i <hash>.mmd -o <hash>.png -s 2 -t dark|default -b transparent -q
  ```

  The hash is of the theme and the source, so a diagram is drawn once. `image()` takes a path relative to the app home: `mermaid-cache/<hash>.png`. The PNG is drawn at 2x; its pixel size, read with `sips -g pixelWidth -g pixelHeight`, is halved for layout.
- **Programs it runs** (`exec`, argument arrays, no shell): `mmdc` (looked for at `/opt/homebrew/bin/mmdc`, `/usr/local/bin/mmdc`, then `PATH`), `test`, `mkdir`, `sips`. `mmdc` starts the installed Google Chrome, Chromium or Microsoft Edge headless.
- **Kept offline:** `puppeteer.json` gives Chrome `--proxy-server=http://127.0.0.1:9 --proxy-bypass-list=<-loopback>` (plus `--disable-extensions --disable-background-networking --no-first-run`), so nothing inside a diagram can fetch from the network or from loopback. `mermaid.json` is `{"securityLevel": "strict", "maxTextSize": 50000, "maxEdges": 500}`. Each draw has a 60 second timeout.
- **Network:** one `fetch` a day to `https://api.github.com/repos/mermaid-js/mermaid-cli/releases/latest`, compared with `mmdc --version`. It sends nothing and stays quiet when it fails. The day and the answer are kept in `localStorage`.
- **Files:** `readTextFile` for the opened document (anywhere on this computer), `writeTextFile` only inside `mermaid-cache/`, `watchFolder` on the document's folder, cancelled in `close()`.
- **Requires:** macOS, `brew install mermaid-cli`, and a Chromium-family browser.

## Watch out

- Disclose before adding: this mod runs programs, reads the file you open wherever it is, writes to `~/.config/herdr-app/mermaid-cache/` and calls the GitHub API once a day.
- mermaid-cli from Homebrew ships no browser. Without the `executablePath` in `puppeteer.json`, `mmdc` fails with "Could not find chrome-headless-shell".
- Don't drop the proxy flags. Without them a label such as `<img src="http://127.0.0.1:8765/x.png">` makes Chrome fetch that URL while drawing, even with `securityLevel: "strict"`.
- Keep the cache outside `mods/`. Saving any file under `mods/<name>/` reloads the mod, so drawing into the mod's own folder restarts it on every diagram.
- Decide light or dark from the luminance of `theme().surface`, and compare it on every render. `settings().dark` is one switch behind while the render that follows an appearance change runs, so a view that trusts it shows dark diagrams on a light pane.
- `writeTextFile(path, text, null)` only creates. To change a config file, read it and pass the old text as `expected`.
- A diagram is a PNG: its text can't be selected and it does not zoom. Diagrams over 50,000 characters are refused.
- Local files only. A link clicked in a terminal on another machine is passed on, not opened.
- `sips` makes this macOS-only. A Linux or Windows build needs another way to read a PNG's size, and other browser paths.
- Mermaid needs quoted labels for text with punctuation: `A["Users・Admins"]`, `subgraph g["Name"]`. Unquoted, the diagram fails to parse; the view shows the parser's message.
- Follow the installed `herdr.d.ts` and `gpui-kit.d.ts`. `herdr-app check` runs `init()` for real, so return early when `checking()` is true before starting `exec` or `fetch`.

## Done when

- `herdr-app check mods/mermaid` passes.
- Opening `example/release-plan.md` shows the heading, a flowchart, a table and a sequence diagram, in that order, as in `preview.png`.
- Editing a diagram in that file and saving redraws it without pressing anything.
- Switching the appearance to light, then back to dark, shows light diagrams, then dark ones.
- A diagram with a syntax error shows the error box with the parser's message, and the rest of the document still renders.
- With a local HTTP server listening, a diagram labelled `<img src="http://127.0.0.1:<port>/x.png">` draws without the server receiving a request.
- Clicking a Markdown path with a Mermaid block in a terminal opens the pane to its right; a Markdown path without one opens the way it did before.
