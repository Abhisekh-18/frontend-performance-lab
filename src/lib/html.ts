/** Small, dependency-free HTML inspection helpers (regex-based, server-side).
 *  Good enough for static audit signals; not a full DOM parser. */

export function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

export function hasAttr(tag: string, name: string): boolean {
  return new RegExp(`\\b${name}(\\s*=|\\s|>|/)`, "i").test(tag);
}

export function findTags(html: string, name: string): string[] {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];
}

export function findElements(html: string, name: string): { tag: string; inner: string }[] {
  const re = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "gi");
  const out: { tag: string; inner: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    out.push({ tag: m[0].slice(0, m[0].indexOf(">") + 1), inner: m[1] });
  }
  return out;
}

export function metaContent(html: string, key: string, kind: "name" | "property" = "name"): string | null {
  for (const tag of findTags(html, "meta")) {
    if ((attr(tag, kind) ?? "").toLowerCase() === key.toLowerCase()) {
      return attr(tag, "content");
    }
  }
  return null;
}

export function linkHref(html: string, rel: string): string | null {
  for (const tag of findTags(html, "link")) {
    if ((attr(tag, "rel") ?? "").toLowerCase().split(/\s+/).includes(rel)) {
      return attr(tag, "href");
    }
  }
  return null;
}

export function titleText(html: string): string | null {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? stripTags(m[1]) || null : null;
}

export function headings(html: string): { level: number; text: string }[] {
  const re = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  const out: { level: number; text: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) out.push({ level: Number(m[1]), text: stripTags(m[2]) });
  return out;
}

export function headSection(html: string): string {
  const m = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  return m ? m[1] : html.slice(0, 4000);
}
