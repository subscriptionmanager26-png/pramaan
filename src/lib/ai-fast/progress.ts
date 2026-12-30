/** Friendly step label from a shell command (never expose URLs, keys, or raw curl). */
export function toolLabel(command: string | undefined): string {
  const cmd = command ?? "";
  if (!cmd.trim()) return "Querying fund data";

  if (/curl\b[\s\S]*mf\.sqlite\.gz/i.test(cmd)) {
    return "Loading today's fund data";
  }
  if (/curl\b[\s\S]*\/nav\//i.test(cmd)) {
    return "Loading NAV history";
  }

  const schemeParts: string[] = [];
  for (const m of cmd.matchAll(/scheme_name=ilike\.\*([^&"']+)/gi)) {
    const raw = m[1] ?? "";
    const tokens = raw.split("*").map((t) => t.replace(/%20/gi, " ").trim()).filter(Boolean);
    schemeParts.push(...tokens);
  }
  if (schemeParts.length > 0) {
    const label = schemeParts.map(titleToken).join(" ");
    return `Looking up ${label}`;
  }

  const cat = cmd.match(/sebi_category=ilike\.\*([^&"']+)/i);
  if (cat?.[1]) {
    const name = decodeURIComponent(cat[1].replace(/\*/g, " ")).trim();
    return `Screening ${name} funds`;
  }

  if (/select=sebi_category\b/i.test(cmd) && !/scheme_name=/i.test(cmd)) {
    return "Listing fund categories";
  }

  if (/as_of_date/i.test(cmd) && (/\border=/i.test(cmd) || /\bgroup=/i.test(cmd))) {
    return "Checking how fresh the data is";
  }

  if (/python3\b/i.test(cmd) || /\bsqlite3\b/i.test(cmd)) {
    const pySchemeParts: string[] = [];
    for (const m of cmd.matchAll(/scheme_name\s+LIKE\s+["']([^"']+)["']/gi)) {
      const raw = m[1] ?? "";
      pySchemeParts.push(
        ...raw
          .split(/%/)
          .map((t) => t.trim())
          .filter(Boolean),
      );
    }
    for (const m of cmd.matchAll(/scheme_name\s*=\s*'([^']+)'/gi)) {
      pySchemeParts.push(m[1] ?? "");
    }
    if (pySchemeParts.length > 0) {
      const label = pySchemeParts.map(titleToken).join(" ");
      return `Looking up ${label}`;
    }

    const pyCat = cmd.match(/sebi_category\s*(?:=|LIKE)\s*'%?([^%'\n]+)%?'/i);
    if (pyCat?.[1]) {
      return `Screening ${pyCat[1].replace(/%/g, " ").trim()} funds`;
    }

    if (/DISTINCT\s+sebi_category/i.test(cmd)) {
      return "Listing fund categories";
    }

    if (/\bFROM\s+meta\b/i.test(cmd)) {
      return "Checking how fresh the data is";
    }

    if (/\bFROM\s+nav\b/i.test(cmd)) {
      return "Crunching NAV history";
    }

    return "Querying fund data";
  }

  return "Querying fund data";
}

function titleToken(s: string): string {
  return s
    .split(/\s+/)
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : ""))
    .join(" ");
}

/** Last complete sentence of the thinking buffer (≤120 chars), markdown stripped. */
export function thinkingPreview(buffer: string): string {
  const text = buffer.replace(/`[^`]*`/g, " ").replace(/\*+|_+|#+/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return "";

  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  let pick = sentences.length ? sentences[sentences.length - 1]! : text;
  if (pick.length > 120) {
    const trimmed = pick.slice(0, 120);
    const lastSpace = trimmed.lastIndexOf(" ");
    pick = lastSpace > 40 ? trimmed.slice(0, lastSpace) : trimmed;
    pick = pick.replace(/[.,!?;:]+$/, "");
    pick += "…";
  }
  return pick;
}

/** First sentence for narration-derived status labels. */
export function firstSentence(text: string): string {
  const t = text.trim();
  if (!t) return "";
  const m = t.match(/^(.+?[.!?])(\s|$)/);
  return (m?.[1] ?? t.slice(0, 120)).trim();
}