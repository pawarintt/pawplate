// Refine (Report Writer "Refine" tab). The radiologist pastes a refined
// version of the report (e.g. from a Claude chat) and each changed stretch
// of lines is shown as a red/green diff to accept or skip. Nothing changes
// until a change is accepted. The pasted text stays in memory only: it is
// never saved, sent anywhere or cached.
import { escapeHtml } from "./utils.js?v=20261201-refine-lines";

// --- Report lines, mapped back to the editor's text nodes ------------------

const BLOCK_TAGS = new Set(["P", "DIV", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "PRE", "TD", "TH", "BLOCKQUOTE"]);

function blockOf(node, root) {
  for (let current = node.parentNode; current && current !== root; current = current.parentNode) {
    if (BLOCK_TAGS.has(current.nodeName)) return current;
  }
  return root;
}

// Each paragraph (or each part of one split by a line break) is a line:
// { text, nodes, block, wholeBlock }. Empty lines are left out; they never
// count as a change.
export function editorLines(root) {
  const lines = [];
  if (!root) return lines;
  let current = null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.nodeName === "BR") current = null;
      continue;
    }
    const block = blockOf(node, root);
    if (!current || current.block !== block) {
      current = { text: "", nodes: [], block };
      lines.push(current);
    }
    current.nodes.push(node);
    current.text += String(node.nodeValue || "").replace(/ /g, " ");
  }
  const blockCounts = new Map();
  lines.forEach(line => blockCounts.set(line.block, (blockCounts.get(line.block) || 0) + 1));
  return lines
    .map(line => ({ ...line, wholeBlock: line.block !== root && blockCounts.get(line.block) === 1 }))
    .filter(line => line.text.trim());
}

export function lineRange(line) {
  const range = new Range();
  const first = line.nodes[0];
  const last = line.nodes[line.nodes.length - 1];
  range.setStart(first, 0);
  range.setEnd(last, last.nodeValue.length);
  return range;
}

// --- The pasted version -------------------------------------------------------

// A whole chat answer can be pasted: when it holds a ``` block, the longest
// one is the report. Blank lines are dropped.
export function refinedLines(raw) {
  let text = String(raw || "").replace(/\r/g, "").replace(/ /g, " ");
  const blocks = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map(match => match[1]);
  if (blocks.length) text = blocks.sort((a, b) => b.length - a.length)[0];
  return text.split("\n").map(line => line.replace(/\s+$/, "")).filter(line => line.trim());
}

function norm(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

// --- Line diff ---------------------------------------------------------------

function lcsOps(a, b, same) {
  const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] = same(a[i], b[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && same(a[i], b[j])) {
      ops.push({ type: "same", a: i, b: j });
      i += 1;
      j += 1;
    } else if (i < a.length && (j >= b.length || table[i + 1][j] >= table[i][j + 1])) {
      ops.push({ type: "del", a: i });
      i += 1;
    } else {
      ops.push({ type: "ins", b: j });
      j += 1;
    }
  }
  return ops;
}

function words(text) {
  return norm(text).toLowerCase().match(/[a-z0-9฀-๿]+/g) || [];
}

function similarity(left, right) {
  const a = words(left);
  const b = words(right);
  if (!a.length || !b.length) return 0;
  const counts = new Map();
  a.forEach(word => counts.set(word, (counts.get(word) || 0) + 1));
  let shared = 0;
  b.forEach(word => {
    if (counts.get(word)) {
      shared += 1;
      counts.set(word, counts.get(word) - 1);
    }
  });
  return (2 * shared) / (a.length + b.length);
}

// Inside one changed stretch, an old line and a new line that share most of
// their words are one edited line (shown as a word diff); the rest are
// removed or added lines. Rows keep the new version's order.
export function pairRows(oldLines, newLines) {
  const rows = [];
  let oldIndex = 0;
  newLines.forEach(newText => {
    let best = -1;
    let bestScore = 0.4;
    for (let k = oldIndex; k < oldLines.length; k += 1) {
      const score = similarity(oldLines[k].text, newText);
      if (score > bestScore) {
        best = k;
        bestScore = score;
      }
    }
    if (best < 0) {
      rows.push({ oldLine: null, newText });
      return;
    }
    for (; oldIndex < best; oldIndex += 1) rows.push({ oldLine: oldLines[oldIndex], newText: null });
    rows.push({ oldLine: oldLines[best], newText });
    oldIndex = best + 1;
  });
  for (; oldIndex < oldLines.length; oldIndex += 1) rows.push({ oldLine: oldLines[oldIndex], newText: null });
  return rows;
}

// Identifies a change by its text, so a change kept or resolved stays hidden
// while the report is edited elsewhere.
export function refineKey(oldTexts, newTexts) {
  return JSON.stringify([oldTexts.map(norm), newTexts.map(norm)]);
}

// Changes between the report as it is now and the pasted version, as
// { key, rows, before } where before is the unchanged line just above (or
// null at the top). Recomputed after every edit, so accepted changes drop out.
export function refineChanges(lines, targetLines) {
  const ops = lcsOps(lines, targetLines, (line, text) => norm(line.text) === norm(text));
  const changes = [];
  let current = null;
  let lastSame = null;
  ops.forEach(op => {
    if (op.type === "same") {
      current = null;
      lastSame = lines[op.a];
      return;
    }
    if (!current) {
      current = { oldLines: [], newLines: [], before: lastSame };
      changes.push(current);
    }
    if (op.type === "del") current.oldLines.push(lines[op.a]);
    else current.newLines.push(targetLines[op.b]);
  });
  // One change per line: an edited line, an added line or a removed line.
  // An added line goes after the line above it in the report.
  return changes.flatMap(change => {
    let before = change.before;
    return pairRows(change.oldLines, change.newLines).map(row => {
      const single = {
        key: refineKey(row.oldLine ? [row.oldLine.text] : [], row.newText !== null ? [row.newText] : []),
        before,
        rows: [row]
      };
      if (row.oldLine) before = row.oldLine;
      return single;
    });
  });
}

// --- Word diff for display -----------------------------------------------------

function tokens(text) {
  return String(text || "").match(/\s+|[A-Za-z0-9฀-๿]+|[^\sA-Za-z0-9฀-๿]/g) || [];
}

export function wordDiff(before, after) {
  const ops = lcsOps(tokens(before), tokens(after), (x, y) => x === y);
  const a = tokens(before);
  const b = tokens(after);
  const parts = ops.map(op => ({ type: op.type, text: op.type === "ins" ? b[op.b] : a[op.a] }));
  // A lone space kept between two changes reads better inside them.
  parts.forEach((part, index) => {
    if (part.type === "same" && /^\s+$/.test(part.text) && parts[index - 1] && parts[index - 1].type !== "same" && parts[index + 1] && parts[index + 1].type !== "same") {
      part.type = "both";
    }
  });
  const runs = [];
  let del = "";
  let ins = "";
  const flush = () => {
    if (del) runs.push({ type: "del", text: del });
    if (ins) runs.push({ type: "ins", text: ins });
    del = "";
    ins = "";
  };
  parts.forEach(part => {
    if (part.type === "del") del += part.text;
    else if (part.type === "ins") ins += part.text;
    else if (part.type === "both") {
      del += part.text;
      ins += part.text;
    } else {
      flush();
      const last = runs[runs.length - 1];
      if (last?.type === "same") last.text += part.text;
      else runs.push({ type: "same", text: part.text });
    }
  });
  flush();
  return runs;
}

// Word runs for one side: on "mine" removed words are marked, on
// "refined" added words are.
function sideRunsHtml(runs, side) {
  return runs.map(run => {
    const text = escapeHtml(run.text);
    if (run.type === "same") return text;
    if (side === "mine" && run.type === "del") return `<del>${text}</del>`;
    if (side === "refined" && run.type === "ins") return `<ins>${text}</ins>`;
    return "";
  }).join("");
}

// Git-conflict style: the change's lines in your report, then the refined
// lines, one per row. Edited lines keep their changed words marked.
export function changeSidesHtml(change) {
  const mine = [];
  const refined = [];
  change.rows.forEach(row => {
    const runs = row.oldLine && row.newText !== null ? wordDiff(row.oldLine.text, row.newText) : null;
    if (row.oldLine) mine.push(`<div class="refine-line">${runs ? sideRunsHtml(runs, "mine") : escapeHtml(row.oldLine.text)}</div>`);
    if (row.newText !== null) refined.push(`<div class="refine-line">${runs ? sideRunsHtml(runs, "refined") : escapeHtml(row.newText)}</div>`);
  });
  const where = mine.length
    ? ""
    : `<div class="refine-context">Goes ${change.before ? `after “${escapeHtml(shorten(change.before.text))}”` : "at the top"}</div>`;
  return `${where}
    <div class="refine-side refine-mine">
      <div class="refine-side-label">Yours</div>
      ${mine.join("") || `<div class="refine-line refine-empty">nothing here</div>`}
    </div>
    <div class="refine-side refine-refined">
      <div class="refine-side-label">Refined</div>
      ${refined.join("") || `<div class="refine-line refine-empty">line removed</div>`}
    </div>`;
}

function shorten(text) {
  const value = norm(text);
  return value.length > 60 ? `${value.slice(0, 57).replace(/\s\S*$/, "")}…` : value;
}

export function changeLabel(change) {
  const row = change.rows[0];
  if (!row) return "";
  if (!row.oldLine) return "Added line";
  if (row.newText === null) return "Removed line";
  return "Edited line";
}
