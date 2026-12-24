// Markdown の中の Mermaid の図を、絵にして見せる。
// 絵にするのは mermaid-cli（mmdc）。入っている Chrome を使って PNG にし、その画像を並べる。
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, TextView } from "gpui-base";
import { exec, appHome, readTextFile, writeTextFile, watchFolder, pickFiles, theme, settings, props, checking } from "herdr";

const CACHE = "mermaid-cache";
const CHROMES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
];
const LAST = "mermaid.last";

function hash(text) {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b + text.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

// 文書を、ふつうの文と Mermaid の図に分ける。
function split(path, text) {
  if (/\.mmd$/i.test(path)) return [{ kind: "diagram", code: text }];
  const parts = [];
  const re = /^```mermaid[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;
  let at = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > at) parts.push({ kind: "text", text: text.slice(at, m.index) });
    parts.push({ kind: "diagram", code: m[1] });
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push({ kind: "text", text: text.slice(at) });
  return parts.filter((p) => p.kind === "diagram" || p.text.trim());
}

export default class Mermaid extends View {
  init(_props, cx) {
    this.file = props()?.file ?? localStorage.getItem(LAST) ?? null;
    this.parts = [];
    this.pics = {};      // 図のハッシュ → { path, width, height } か { error }
    this.note = null;
    this.size = { width: 600, height: 400 };
    this.watch = null;
    this.round = 0;
    if (checking()) return;
    if (this.file) this.open(this.file, cx);
  }

  open(file, cx) {
    this.file = file;
    localStorage.setItem(LAST, file);
    this.watch?.cancel();
    const round = ++this.round;
    this.load(cx);
    const dir = file.slice(0, file.lastIndexOf("/")) || "/";
    cx.spawn(async (cx) => {
      while (round === this.round) {
        this.watch = watchFolder(dir);
        const changed = await this.watch.catch(() => []);
        if (round !== this.round) return;
        if (changed.length === 0) return;
        if (changed.some((p) => p === file || p === dir)) this.load(cx);
      }
    });
  }

  load(cx) {
    const file = this.file;
    cx.spawn(async (cx) => {
      const text = await readTextFile(file).catch(() => null);
      if (file !== this.file) return;
      if (text == null) {
        this.parts = [];
        this.note = "読めませんでした: " + file;
        cx.notify();
        return;
      }
      this.note = null;
      this.parts = split(file, text);
      cx.notify();
      const dark = Boolean(settings().dark);
      for (const part of this.parts) {
        if (part.kind !== "diagram") continue;
        part.key = hash((dark ? "d" : "l") + part.code);
        if (this.pics[part.key]?.path) continue;
        this.pics[part.key] = await this.draw(part.key, part.code, dark);
        if (file !== this.file) return;
        cx.notify();
      }
    });
  }

  // 図を1つ PNG にする。同じ図は1回しか描かない。
  async draw(key, code, dark) {
    const dir = `${appHome()}/${CACHE}`;
    const png = `${dir}/${key}.png`;
    try {
      if ((await exec("test", ["-f", png])).code !== 0) {
        await exec("mkdir", ["-p", dir]);
        let chrome = null;
        for (const c of CHROMES) if ((await exec("test", ["-x", c])).code === 0) { chrome = c; break; }
        if (!chrome) return { error: "Chrome が見つかりません。Google Chrome を入れてください。" };
        await writeTextFile(`${dir}/puppeteer.json`, JSON.stringify({ executablePath: chrome }), null).catch(() => null);
        await writeTextFile(`${dir}/${key}.mmd`, code, null).catch(() => null);
        const r = await exec("mmdc", ["-p", `${dir}/puppeteer.json`, "-i", `${dir}/${key}.mmd`, "-o", png,
          "-s", "2", "-t", dark ? "dark" : "default", "-b", "transparent", "-q"], { timeout: 60000 });
        if (r.code !== 0 || (await exec("test", ["-f", png])).code !== 0) {
          const why = (r.stderr || r.stdout || "").split("\n").filter((l) => l.trim() && !/^\s+at /.test(l)).slice(0, 6).join("\n");
          return { error: why || "mmdc が絵にできませんでした（mermaid-cli は入っていますか）" };
        }
      }
      const s = await exec("sips", ["-g", "pixelWidth", "-g", "pixelHeight", png]);
      const w = Number(/pixelWidth: (\d+)/.exec(s.stdout)?.[1] ?? 0), h = Number(/pixelHeight: (\d+)/.exec(s.stdout)?.[1] ?? 0);
      if (!w || !h) return { error: "画像の大きさを読めませんでした" };
      return { path: `${CACHE}/${key}.png`, width: w / 2, height: h / 2 };
    } catch (e) {
      return { error: "絵にできませんでした: " + (e?.message ?? e) + "\n`brew install mermaid-cli` で mmdc を入れてください。" };
    }
  }

  pick(cx) {
    cx.spawn(async (cx) => {
      const files = await pickFiles({ prompt: "Mermaid の入った Markdown か .mmd を選ぶ" }).catch(() => null);
      if (files?.[0]) { this.open(files[0], cx); cx.notify(); }
    });
  }

  button(t, id, label, fn) {
    return div().id(id).px(8).py(3).rounded(5).border(1).border_color(t.border).text_size(12).text_color(t.muted)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click((_e, cx) => fn(cx)).child(label);
  }

  part(t, p, i) {
    if (p.kind === "text") return div().w_full().text_size(13).text_color(t.foreground).child(TextView.markdown(`mm-text-${i}`, p.text).selectable(true));
    const pic = this.pics[p.key];
    if (!pic) return div().py(12).text_size(12).text_color(t.dim).child("図を描いています…");
    if (pic.error) {
      return v_flex().w_full().gap(6).p(10).rounded(6).border(1).border_color(t.blocked)
        .child(div().text_size(12).text_color(t.blocked).child("この図は描けませんでした"))
        .child(div().text_size(12).text_color(t.muted).child(TextView.markdown(`mm-err-${i}`, "```\n" + pic.error + "\n```").selectable(true)))
        .child(div().text_size(12).text_color(t.dim).child(TextView.markdown(`mm-src-${i}`, "```\n" + p.code + "\n```").selectable(true)));
    }
    const room = Math.max(120, this.size.width / (settings().zoom || 1) - 48);
    const k = Math.min(1, room / pic.width);
    return div().py(6).child(image(pic.path).w(Math.round(pic.width * k)).h(Math.round(pic.height * k)).flex_none());
  }

  render(_cx) {
    const t = theme();
    const name = this.file ? this.file.slice(this.file.lastIndexOf("/") + 1) : "Mermaid";
    const count = this.parts.filter((p) => p.kind === "diagram").length;
    return v_flex().id("mm-root").size_full().bg(t.surface).text_color(t.foreground)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .child(h_flex().flex_none().items_center().gap(8).px(12).py(8).border_b(1).border_color(t.border)
        .child(div().flex_1().truncate().text_size(13).font_semibold().child(name))
        .when(Boolean(this.file), (el) => el.child(div().text_size(12).text_color(t.dim).child(`図 ${count}`)))
        .when(Boolean(this.file), (el) => el.child(this.button(t, "mm-reload", "読み直す", (cx) => { this.pics = {}; this.load(cx); })))
        .child(this.button(t, "mm-open", "開く", (cx) => this.pick(cx))))
      .child(v_flex().id("mm-body").flex_1().min_h(0).overflow_y_scrollbar().px(16).py(12).gap(4)
        .when(!this.file, (el) => el.child(div().text_size(13).text_color(t.muted).child("「開く」から、Mermaid の図が入った Markdown か .mmd のファイルを選びます。端末に出たファイル名をクリックしても開けます。")))
        .when(Boolean(this.note), (el) => el.child(div().text_size(13).text_color(t.blocked).child(this.note ?? "")))
        .children(this.parts.map((p, i) => this.part(t, p, i))));
  }

  async close() {
    this.round++;
    this.watch?.cancel();
  }
}
