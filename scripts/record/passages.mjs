// Decides whether a quoted passage really appears in the page text recorded
// when an agent opened a source. Only typography may differ, never wording.

/** One spelling for typographic variants: quotes, dashes, spaces, case, soft hyphens. */
export function normalize(text) {
  return text
    .normalize("NFKC")
    .replace(/[\u00ad\u200b-\u200d\ufeff]/g, "")
    .replace(/[\u2018\u2019\u201a\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"')
    .replace(/[\u2014\u2015]/g, " - ") // an em dash separates words; it never joins them
    .replace(/[\u2010-\u2013\u2212]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function wordCount(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

const isDigit = (char) => char !== undefined && /\d/.test(char);
const isWord = (char) => char !== undefined && /[\p{L}\p{N}]/u.test(char);

/**
 * Drops spaces and hyphens so words broken across lines still match, but keeps
 * the ones that change a number ("15 20", "2024-2025", "-5"). `at` maps each
 * remaining character back to its position in the normalized text.
 */
function compact(text) {
  let out = "";
  const at = [];
  for (let i = 0; i < text.length; ) {
    if (text[i] !== " " && text[i] !== "-") {
      out += text[i];
      at.push(i++);
      continue;
    }
    let end = i;
    while (text[end] === " " || text[end] === "-") end++;
    const run = text.slice(i, end);
    let keep = "";
    if (isDigit(text[i - 1]) && isDigit(text[end])) keep = run.includes("-") ? "-" : " ";
    else if (isDigit(text[end]) && run.endsWith("-") && (i === 0 || run.length > 1)) keep = "-";
    if (keep) {
      out += keep;
      at.push(end - 1);
    }
    i = end;
  }
  return { out, at };
}

/** True unless the match starts or ends inside a larger word, compound or number. */
function standsAlone(text, start, end) {
  const [before, beforeThat] = [text[start - 1], text[start - 2]];
  const [after, afterThat] = [text[end + 1], text[end + 2]];
  if (isWord(before) && isWord(text[start])) return false;
  if (isWord(after) && isWord(text[end])) return false;
  if (before === "-" && isWord(beforeThat)) return false;
  if (after === "-" && isWord(afterThat)) return false;
  if (isDigit(text[start]) && /[.,]/.test(before ?? "") && isDigit(beforeThat)) return false;
  if (isDigit(text[end]) && /[.,]/.test(after ?? "") && isDigit(afterThat)) return false;
  return true;
}

export function passageFound(passage, pageText) {
  const wanted = compact(normalize(passage)).out;
  if (!wanted) return false;
  const text = normalize(pageText);
  const { out, at } = compact(text);
  for (let i = out.indexOf(wanted); i !== -1; i = out.indexOf(wanted, i + 1)) {
    if (standsAlone(text, at[i], at[i + wanted.length - 1])) return true;
  }
  return false;
}
