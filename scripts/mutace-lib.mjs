// Sdílené části mutačního testování: lexer (kód / řetězec / šablona / komentář / regulární výraz) a mutační operátory.
// --- lexer: co je kód, řetězec, šablona, komentář, regulární výraz (mutovat jen logiku, ne texty a HTML) ---
// mask[i]: "c" kód, "s" řetězec/text šablony, "r" regulární výraz, "k" komentář
export function lex(src) {
  const mask = new Array(src.length).fill("c");
  let i = 0;
  const stack = []; // vnořené šablony: počet otevřených { v ${…}
  let prevSig = ""; // poslední významný znak kódu (rozlišení regulárního výrazu a dělení)
  const regexAllowed = () => !prevSig || /[(,=:[!&|?{};+\-*%<>~^]$/.test(prevSig) || /\b(?:return|typeof|case|of|in|do|else|void|throw|new|delete|instanceof)$/.test(prevSig);
  const mark = (a, b, t) => { for (let k = a; k < b; k++) mask[k] = t; };
  const tmpl = () => { // uvnitř šablony od pozice i, vrací po ukončení nebo po „${“
    const st = i;
    while (i < src.length) {
      if (src[i] === "\\") { i += 2; continue; }
      if (src[i] === "`") { i++; mark(st, i, "s"); return "end"; }
      if (src[i] === "$" && src[i + 1] === "{") { i += 2; mark(st, i, "s"); return "expr"; }
      i++;
    }
    mark(st, i, "s");
    return "end";
  };
  while (i < src.length) {
    const ch = src[i];
    const nx = src[i + 1];
    if (ch === "/" && nx === "/") { const e = src.indexOf("\n", i); const end = e < 0 ? src.length : e; mark(i, end, "k"); i = end; continue; }
    if (ch === "/" && nx === "*") { const e = src.indexOf("*/", i + 2); const end = e < 0 ? src.length : e + 2; mark(i, end, "k"); i = end; continue; }
    if (ch === "'" || ch === '"') {
      const st = i++;
      while (i < src.length && src[i] !== ch && src[i] !== "\n") i += src[i] === "\\" ? 2 : 1;
      i++;
      mark(st, i, "s");
      prevSig = "x";
      continue;
    }
    if (ch === "`") { i++; if (tmpl() === "expr") stack.push(0); prevSig = "x"; continue; }
    if (stack.length && ch === "{") { stack[stack.length - 1]++; i++; prevSig = "{"; continue; }
    if (stack.length && ch === "}") {
      if (stack[stack.length - 1] === 0) { stack.pop(); mask[i] = "s"; i++; if (tmpl() === "expr") stack.push(0); prevSig = "x"; continue; }
      stack[stack.length - 1]--; i++; prevSig = "}"; continue;
    }
    if (ch === "/" && regexAllowed()) {
      const st = i++;
      let cls = false;
      while (i < src.length && src[i] !== "\n") {
        if (src[i] === "\\") { i += 2; continue; }
        if (src[i] === "[") cls = true;
        else if (src[i] === "]") cls = false;
        else if (src[i] === "/" && !cls) break;
        i++;
      }
      i++;
      while (/[a-z]/.test(src[i] || "")) i++;
      mark(st, i, "r");
      prevSig = "x";
      continue;
    }
    if (!/\s/.test(ch)) {
      if (/[\w$]/.test(ch)) { const m = /^[\w$]+/.exec(src.slice(i, i + 40)); prevSig = m[0]; i += m[0].length; continue; }
      prevSig = ch;
    }
    i++;
  }
  return mask;
}

// --- kandidáti mutací: [regex, náhrada, kde smí být ("c" kód / "r" regulární výraz)] ---
export const OPS = [
  [/===/g, "!==", "c"], [/!==/g, "===", "c"],
  [/(?<![<>=!])<=(?!=)/g, "<", "c"], [/(?<![<>=!=])<(?![=<])/g, "<=", "c"],
  [/(?<![<>=!=])>=(?!=)/g, ">", "c"], [/(?<![<>=!=-])>(?![=>])/g, ">=", "c"],
  [/&&/g, "||", "c"], [/\|\|/g, "&&", "c"],
  [/\btrue\b/g, "false", "c"], [/\bfalse\b/g, "true", "c"],
  [/!(?=[\w(.])(?!==?)/g, "", "c"],
  [/\? "porucha" : "planovana"/g, '? "planovana" : "porucha"', "c"],
  [/\bcontinue;/g, ";", "c"],
  [/\.trim\(\)/g, "", "c"],
  [/\.toLowerCase\(\)/g, "", "c"],
  [/\breturn null;/g, "return undefined;", "x"], // ekvivalentní – vypnuto (x)
  [/\\d\{1,2\}/g, "\\d{2}", "r"], [/\\s\*/g, "\\s", "r"], [/\\s\+/g, " ", "r"], [/\)\?/g, ")", "r"], [/\]\?/g, "]", "r"],
];

/** Kandidáti mutací v textu `src` (volitelně jen v rozsahu řádků [from, to]). */
export function candidates(src, { from = 0, to = Infinity } = {}) {
  const mask = lex(src);
  const lines = src.split("\n");
  const lineStart = [];
  { let p = 0; for (const l of lines) { lineStart.push(p); p += l.length + 1; } }
  const out = [];
  lines.forEach((line, li) => {
    if (li < from || li > to) return;
    if (/console\.(log|error|warn)|Cache-Control|max_tokens|^\s*import /.test(line)) return;
    OPS.forEach(([re, rep, where], oi) => {
      if (where === "x") return;
      re.lastIndex = 0;
      for (const m of line.matchAll(re)) {
        const at = lineStart[li] + m.index;
        let ok = true;
        for (let k = at; k < at + m[0].length; k++) if (mask[k] !== where) { ok = false; break; }
        if (ok) out.push({ li, col: m.index, len: m[0].length, from: m[0], to: rep, op: oi });
      }
    });
  });
  return { lines, cands: out, mask, lineStart };
}

/** Rozsah řádků funkce / konstanty `name` (export function name(, function name(, export const name = …). */
export function functionRange(src, name) {
  const { mask, lineStart } = candidates(src, { from: -1, to: -1 });
  const re = new RegExp(`^(?:export\\s+)?(?:async\\s+)?(?:function\\s+${name}\\s*\\(|const\\s+${name}\\s*=)`, "m");
  const m = re.exec(src);
  if (!m) return null;
  let i = m.index;
  // první „{“ v kódu za hlavičkou, pak párování závorek jen v kódu
  let depth = 0, started = false, end = src.length;
  for (; i < src.length; i++) {
    if (mask[i] !== "c") continue;
    if (src[i] === "{") { depth++; started = true; }
    else if (src[i] === "}") { depth--; if (started && depth === 0) { end = i; break; } }
    else if (!started && src[i] === ";" && /=>/.test(src.slice(m.index, i)) === false && /const/.test(m[0])) { end = i; break; }
  }
  const lineOf = (pos) => { let lo = 0, hi = lineStart.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineStart[mid] <= pos) lo = mid; else hi = mid - 1; } return lo; };
  return { from: lineOf(m.index), to: lineOf(end) };
}
