# herdr-mermaid

Herdr の中で、Markdown に書いた Mermaid の図を絵にして見る mod。

- Markdown を開くと、文と表はそのまま、```` ```mermaid ```` の所は絵になって並ぶ。`.mmd` のファイルも開ける。
- ファイルを書き換えると、自動で描き直す。
- 描けない図は、エラーの文と元の書き方を出す。
- Herdr の明るい・暗いに合わせて、図の色も変わる。

## 要るもの

- macOS の Herdr
- [mermaid-cli](https://github.com/mermaid-js/mermaid-cli)（`mmdc`）
- Google Chrome（Chromium か Microsoft Edge でもよい）。絵にするときに裏で動かす

```
brew install mermaid-cli
```

## 入れ方

```
git clone https://github.com/numamino/herdr-mermaid ~/.config/herdr-app/mods/mermaid
```

フォルダの名前は `mermaid` にする。Herdr は、置いた時点で読み込む。

## 開き方

- コマンドパレットで「Mermaid: 図を見る」を選び、「開く」からファイルを選ぶ。
- 端末に出た `.md`・`.mmd` のファイル名をクリックする。Mermaid の図が入っているファイルだけ、右のペインで開く。入っていないファイルは、今までどおりの開き方になる。
- ほかの mod やキーから開くなら、`pane.split {direction: "right", mod: "mermaid", props: {file: "<絶対パス>"}}`。

## しくみ

Herdr の mod は HTML や Web ビューを使えないので、図は `mmdc` で PNG にしてから画像として並べている。

- 描いた PNG は `~/.config/herdr-app/mermaid-cache/` にたまる。同じ図は1回しか描かない。消してよい。
- 絵は PNG なので、図の中の文字は選べない。
- 別のマシンの上のファイル（リモートの端末のリンク）は開かない。
- macOS でしか試していない。画像の大きさを読むのに `sips` を使っている。

## 安全と更新

人からもらった Markdown も開けるように、絵にするときの Chrome は外へつながらない設定で動かしている。くわしくは [SECURITY.md](SECURITY.md)。

- mermaid-cli：`brew upgrade mermaid-cli`。新しい版が出ると、パネルの上に1行出る（1日に1回、GitHub に最新の版を聞く）。
- Chrome：ふだんの更新のまま。
- この mod：`git -C ~/.config/herdr-app/mods/mermaid pull`

## 中身

| ファイル | 役目 |
| --- | --- |
| `main.js` | 文書を文と図に分け、図を PNG にして並べる |
| `link.js` | 端末のリンクから開く |
| `mod.json` | コマンドパレットの項目と、リンクの決まり |

直したら `herdr-app check ~/.config/herdr-app/mods/mermaid` で確かめる。
