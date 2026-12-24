# 安全について

## この mod がすること

- 開いたファイルを読み、Mermaid の図を `mmdc`（mermaid-cli）に渡して PNG にする。`mmdc` は、入っている Chrome を画面なしで動かす。
- 1日に1回、`api.github.com` に mermaid-cli の最新の版を聞く。送るものは何もない。新しい版が出ていれば、パネルの上に1行出す。
- 書き込むのは `~/.config/herdr-app/mermaid-cache/` の中だけ。

## 守り

人からもらった Markdown も開くので、図の中身は信用しない前提で作っている。

- 絵にするときの Chrome は、外へも手元のサーバーへもつながらない設定で動かす。図に `<img src="http://…">` を仕込んでも、取りに行かない。
- Mermaid は `securityLevel: "strict"` で動かす。図の大きさと線の数に上限がある。1つの図に60秒かかったら打ち切る。
- Markdown の中の HTML は、そのまま文字として出す。
- プログラムは、シェルを通さず、引数を分けて動かす。ファイルの名前は図の中身のハッシュだけで作る。
- リポジトリに依存のパッケージ、インストールのスクリプト、CI はない。入れるのは `git clone` だけ。

## 新しい脆弱性への追いつき方

この mod が頼っているのは、mermaid-cli（中の Mermaid と Puppeteer）と Chrome の2つ。

- Chrome は、ふだん使っているものをそのまま使うので、Chrome 自身の更新で直る。
- mermaid-cli は `brew upgrade mermaid-cli` で上げる。新しい版が出るとパネルに知らせが出る。
- Mermaid の脆弱性の知らせは https://github.com/mermaid-js/mermaid/security/advisories と https://github.com/mermaid-js/mermaid-cli/security/advisories に出る。
- mod 自身は `git pull` で上げる。

## 見つけたとき

このリポジトリの Security のタブにある「Report a vulnerability」から、非公開で知らせてほしい。
