# herdr-mermaid

A [Herdr](https://herdr.dev) mod: a pane that shows a Markdown file with its Mermaid diagrams drawn as pictures.

![Mermaid](preview.png)

- Text and tables stay as they are; each ```` ```mermaid ```` block becomes an image. `.mmd` files work too.
- Redraws when the file changes.
- A diagram that fails shows the parser's message and its source.
- Follows Herdr's light and dark appearance.

## Add it

Needs macOS, [mermaid-cli](https://github.com/mermaid-js/mermaid-cli) and Google Chrome (or Chromium, or Microsoft Edge).

```sh
brew install mermaid-cli
git clone https://github.com/numamino/herdr-mermaid
cp -R herdr-mermaid/mods/mermaid ~/.config/herdr-app/mods/
herdr-app check ~/.config/herdr-app/mods/mermaid
```

Or ask your agent in Herdr to add this repo. [RECIPE.md](RECIPE.md) is the brief it reads: what you see, how it behaves, what it is built from and what to watch out for.

## Use it

- Command palette → **Mermaid: view diagrams**, then **Open**.
- Click a `.md` or `.mmd` path in a terminal. It opens to the right when the file has a Mermaid block; other files open the way they did before.
- From a key or another mod: `pane.split {direction: "right", mod: "mermaid", props: {file: "<absolute path>"}}`.

Try it on [example/release-plan.md](example/release-plan.md).

## What it touches

It runs `mmdc` (which starts your Chrome headless), reads the file you open, writes drawn images to `~/.config/herdr-app/mermaid-cache/`, and asks the GitHub API once a day whether a newer mermaid-cli is out. The Chrome that draws diagrams has no network access. See [SECURITY.md](SECURITY.md).

## Keep it current

- mermaid-cli: `brew upgrade mermaid-cli`. The pane shows one line when a newer release is out.
- Chrome: its own updates.
- This mod: pull this repo and copy `mods/mermaid` again.

## License

[Apache-2.0](LICENSE)
