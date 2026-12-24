// Shows Markdown with its Mermaid diagrams drawn as pictures.
// mermaid-cli (mmdc) draws each diagram to a PNG with the Chrome already installed; the view lays the images out.
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, TextView } from "gpui-base";
import { exec, appHome, readTextFile, writeTextFile, watchFolder, pickFiles, theme, settings, props, checking } from "herdr";

const CACHE = "mermaid-cache";
const CHROMES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
];
const MMDC = ["/opt/homebrew/bin/mmdc", "/usr/local/bin/mmdc"];
const LAST = "mermaid.last";
const CHECKED = "mermaid.checked";
const MAX_CODE = 50000;
// The Chrome that draws a diagram gets no network at all, loopback included: an <img> inside a
// diagram must not be able to fetch anything.
const CHROME_ARGS = ["--proxy-server=http://127.0.0.1:9", "--proxy-bypass-list=<-loopback>",
  "--disable-extensions", "--disable-background-networking", "--no-first-run"];
const MERMAID_CONFIG = { securityLevel: "strict", maxTextSize: MAX_CODE, maxEdges: 500 };

// Writes a config file only when its content differs.
async function put(path, text) {
  const old = await readTextFile(path).catch(() => null);
  if (old !== text) await writeTextFile(path, text, old);
}

function newer(latest, mine) {
  const a = latest.split(".").map(Number), b = mine.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}

// Whether the pane is dark, read from the color the diagrams sit on. A theme can be dark while
// the appearance is light, and settings().dark is one switch behind while a render runs.
function isDark() {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(theme().surface ?? "");
  if (!m) return Boolean(settings().dark);
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

function hash(text) {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b + text.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

// Splits a document into plain Markdown and Mermaid diagrams.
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
    this.pics = {};      // diagram hash → { path, width, height } or { error }
    this.note = null;
    this.size = { width: 600, height: 400 };
    this.watch = null;
    this.round = 0;
    this.mmdc = null;
    this.update = null;  // one line when a newer mermaid-cli is out
    if (checking()) return;
    this.checkUpdate(cx);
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
    const dark = isDark();
    this.dark = dark;
    cx.spawn(async (cx) => {
      const text = await readTextFile(file).catch(() => null);
      if (file !== this.file) return;
      if (text == null) {
        this.parts = [];
        this.note = "Could not read " + file;
        cx.notify();
        return;
      }
      this.note = null;
      this.parts = split(file, text);
      cx.notify();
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

  async tool() {
    if (this.mmdc) return this.mmdc;
    for (const c of MMDC) if ((await exec("test", ["-x", c])).code === 0) return (this.mmdc = c);
    return (this.mmdc = "mmdc");
  }

  // Once a day, asks GitHub for the latest mermaid-cli release. Sends nothing; stays quiet on failure.
  checkUpdate(cx) {
    cx.spawn(async (cx) => {
      try {
        const today = new Date().toISOString().slice(0, 10);
        const saved = JSON.parse(localStorage.getItem(CHECKED) ?? "null");
        let latest = saved?.day === today ? saved.latest : null;
        if (!latest) {
          const r = await fetch("https://api.github.com/repos/mermaid-js/mermaid-cli/releases/latest", { headers: { accept: "application/vnd.github+json" } });
          if (!r.ok) return;
          latest = String((await r.json()).tag_name ?? "").replace(/^v/, "");
          if (!/^\d+\.\d+\.\d+$/.test(latest)) return;
          localStorage.setItem(CHECKED, JSON.stringify({ day: today, latest }));
        }
        const mine = (await exec(await this.tool(), ["--version"], { timeout: 20000 })).stdout.trim();
        if (/^\d+\.\d+\.\d+$/.test(mine) && newer(latest, mine)) {
          this.update = `mermaid-cli ${latest} is out (you have ${mine}): brew upgrade mermaid-cli`;
          cx.notify();
        }
      } catch (_e) { /* offline: nothing to say */ }
    });
  }

  // Draws one diagram to a PNG. The same diagram is drawn once.
  async draw(key, code, dark) {
    const dir = `${appHome()}/${CACHE}`;
    const png = `${dir}/${key}.png`;
    if (code.length > MAX_CODE) return { error: `Diagram too large: ${code.length} characters, limit ${MAX_CODE}` };
    try {
      if ((await exec("test", ["-f", png])).code !== 0) {
        await exec("mkdir", ["-p", dir]);
        let chrome = null;
        for (const c of CHROMES) if ((await exec("test", ["-x", c])).code === 0) { chrome = c; break; }
        if (!chrome) return { error: "No Chrome found. Install Google Chrome, Chromium or Microsoft Edge." };
        await put(`${dir}/puppeteer.json`, JSON.stringify({ executablePath: chrome, args: CHROME_ARGS }));
        await put(`${dir}/mermaid.json`, JSON.stringify(MERMAID_CONFIG));
        await writeTextFile(`${dir}/${key}.mmd`, code, null).catch(() => null);
        const r = await exec(await this.tool(), ["-p", `${dir}/puppeteer.json`, "-c", `${dir}/mermaid.json`, "-i", `${dir}/${key}.mmd`, "-o", png,
          "-s", "2", "-t", dark ? "dark" : "default", "-b", "transparent", "-q"], { timeout: 60000 });
        if (r.code !== 0 || (await exec("test", ["-f", png])).code !== 0) {
          const why = (r.stderr || r.stdout || "").split("\n").filter((l) => l.trim() && !/^\s+at /.test(l)).slice(0, 6).join("\n");
          return { error: why || "mmdc could not draw this. Is mermaid-cli installed?" };
        }
      }
      const s = await exec("sips", ["-g", "pixelWidth", "-g", "pixelHeight", png]);
      const w = Number(/pixelWidth: (\d+)/.exec(s.stdout)?.[1] ?? 0), h = Number(/pixelHeight: (\d+)/.exec(s.stdout)?.[1] ?? 0);
      if (!w || !h) return { error: "Could not read the image size" };
      return { path: `${CACHE}/${key}.png`, width: w / 2, height: h / 2 };
    } catch (e) {
      return { error: "Could not draw: " + (e?.message ?? e) + "\nInstall mmdc with `brew install mermaid-cli`." };
    }
  }

  pick(cx) {
    cx.spawn(async (cx) => {
      const files = await pickFiles({ prompt: "Choose a Markdown or .mmd file" }).catch(() => null);
      if (files?.[0]) { this.open(files[0], cx); cx.notify(); }
    });
  }

  button(t, id, label, fn) {
    return div().id(id).px(8).py(3).rounded(5).border(1).border_color(t.border).text_size(12).text_color(t.muted)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click((_e, cx) => fn(cx)).child(label);
  }

  part(t, p, i) {
    if (p.kind === "text") return div().w_full().text_size(13).text_color(t.foreground).child(TextView.markdown(`mm-text-${i}`, p.text).raw_html(false).selectable(true));
    const pic = this.pics[p.key];
    if (!pic) return div().py(12).text_size(12).text_color(t.dim).child("Drawing…");
    if (pic.error) {
      return v_flex().w_full().gap(6).p(10).rounded(6).border(1).border_color(t.blocked)
        .child(div().text_size(12).text_color(t.blocked).child("This diagram could not be drawn"))
        .child(div().text_size(12).text_color(t.muted).child(TextView.markdown(`mm-err-${i}`, "```\n" + pic.error + "\n```").selectable(true)))
        .child(div().text_size(12).text_color(t.dim).child(TextView.markdown(`mm-src-${i}`, "```\n" + p.code + "\n```").selectable(true)));
    }
    const room = Math.max(120, this.size.width / (settings().zoom || 1) - 48);
    const k = Math.min(1, room / pic.width);
    return div().py(6).child(image(pic.path).w(Math.round(pic.width * k)).h(Math.round(pic.height * k)).flex_none());
  }

  render(cx) {
    const t = theme();
    // Light/dark switched while open: draw the diagrams again in the matching Mermaid theme.
    if (this.file && !checking() && this.dark !== undefined && this.dark !== isDark()) this.load(cx);
    const name = this.file ? this.file.slice(this.file.lastIndexOf("/") + 1) : "Mermaid";
    const count = this.parts.filter((p) => p.kind === "diagram").length;
    return v_flex().id("mm-root").size_full().bg(t.surface).text_color(t.foreground)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .child(h_flex().flex_none().items_center().gap(8).px(12).py(8).border_b(1).border_color(t.border)
        .child(div().flex_1().truncate().text_size(13).font_semibold().child(name))
        .when(Boolean(this.file), (el) => el.child(div().text_size(12).text_color(t.dim).child(count === 1 ? "1 diagram" : `${count} diagrams`)))
        .when(Boolean(this.file), (el) => el.child(this.button(t, "mm-reload", "Reload", (cx) => { this.pics = {}; this.load(cx); })))
        .child(this.button(t, "mm-open", "Open", (cx) => this.pick(cx))))
      .when(Boolean(this.update), (el) => el.child(div().flex_none().px(12).py(5).text_size(12).text_color(t.muted).bg(t.raised).child(this.update ?? "")))
      .child(v_flex().id("mm-body").flex_1().min_h(0).overflow_y_scrollbar().px(16).py(12).gap(4)
        .when(!this.file, (el) => el.child(div().text_size(13).text_color(t.muted).child("Open a Markdown or .mmd file with Mermaid diagrams, or click one in a terminal.")))
        .when(Boolean(this.note), (el) => el.child(div().text_size(13).text_color(t.blocked).child(this.note ?? "")))
        .children(this.parts.map((p, i) => this.part(t, p, i))));
  }

  async close() {
    this.round++;
    this.watch?.cancel();
  }
}
