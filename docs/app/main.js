import {
  API,
  AUTH_KEY,
  AUTH_REFRESH_INTERVAL_MS,
  AUTH_REFRESH_LEEWAY_MS,
  AuthSessionError,
  DEFAULT_PALETTE,
  FEATURE_USAGE_DAYS,
  FEATURE_USAGE_SETTINGS_KEY,
  FOLLOW_UP_KEY_PREFIX,
  MODE_ROUTES,
  MUTATION_TIMEOUT_MS,
  OPENAI_TIMEOUT_MS,
  REPORT_NAME_TIMEOUT_MS,
  PALETTE_KEY_PREFIX,
  PERSONAL_DICTIONARY_KEY_PREFIX,
  PERSONAL_NOTES_LIMIT,
  PERSONAL_NOTES_SETTINGS_KEY,
  PERSONAL_NOTE_BOARD_HEIGHT,
  PERSONAL_NOTE_CARD_HEIGHT,
  PERSONAL_NOTE_CARD_MAX_SIZE,
  PERSONAL_NOTE_CARD_MIN_HEIGHT,
  PERSONAL_NOTE_CARD_MIN_WIDTH,
  PERSONAL_NOTE_CARD_WIDTH,
  PERSONAL_NOTE_IMAGE_MAX_HEIGHT,
  PERSONAL_NOTE_IMAGE_MAX_WIDTH,
  PERSONAL_NOTE_IMAGE_MIN_HEIGHT,
  PERSONAL_NOTE_IMAGE_MIN_WIDTH,
  PERSONAL_NOTE_POSITION_MAX,
  POCKETBASE_URL,
  READ_MAX_RETRIES,
  READ_TIMEOUT_MS,
  REFERENCE_ROUTES,
  REPORT_DRAFT_KEY_PREFIX,
  REPORT_NOTES_LIMIT,
  REPORT_NOTES_SETTINGS_KEY,
  RETRY_BASE_DELAY_MS,
  ROUTE_MODES,
  ROUTE_REFERENCES,
  SHORTHAND_SETTINGS_KEY,
  SPELLCHECK_DICTIONARY_URL,
  TEMPLATE_CACHE_KEY_PREFIX,
  TEMPLATE_ORDER_SETTINGS_KEY,
  TIPTAP_BUNDLE_URL,
  TRACKED_FEATURES
} from "./constants.js?v=20261201-refine-lines";
import { collectDom } from "./dom.js?v=20261201-refine-lines";
import { createInitialState } from "./state.js?v=20261201-refine-lines";
import {
  copyText,
  debounce,
  escapeFilter,
  escapeHtml,
  escapeRegex,
  friendlyErrorMessage,
  isHtml,
  plainText,
  reportHtml
} from "./utils.js?v=20261201-refine-lines";
import { createPawletImageNode, docAssets, docFromTextAndImages, docText, isValidDoc, pawletImageNodeAttrs } from "./pawlet-doc.js?v=20261201-refine-lines";
import { markTerms as markPawletTerms, searchPawletNotes, searchTerms } from "./pawlet-search.js?v=20261201-refine-lines";
import { combineTemplateHtml, sectionLabel } from "./template-combine.js?v=20261201-refine-lines";
import { impressionText, suggestReportNames } from "./report-name.js?v=20261201-refine-lines";
import {
  PRIOR_KEY_PREFIX,
  PRIOR_PROMPT,
  PRIOR_SCHEMA,
  cleanPriorText,
  normalizePriorResult,
  priorFromValue,
  priorInput,
  priorOriginalHtml,
  priorSettingsValue,
  priorSummaryHtml
} from "./prior-report.js?v=20261201-refine-lines";
import { changeLabel, changeSidesHtml, editorLines, lineRange, pairRows, refineChanges, refineKey, refinedLines } from "./report-refine.js?v=20261201-refine-lines";
import {
  createReportIndex,
  getIndexedReport,
  indexSize,
  indexedReports,
  removeReport,
  searchReports,
  stripHtml,
  upsertReport
} from "./report-search.js?v=20261201-refine-lines";
const PROOFING_PATTERNS = [
  { pattern: /\bteh\b/gi, label: "teh", suggestion: "the" },
  { pattern: /\badn\b/gi, label: "adn", suggestion: "and" },
  { pattern: /\brecieved\b/gi, label: "recieved", suggestion: "received" },
  { pattern: /\bseperate\b/gi, label: "seperate", suggestion: "separate" },
  { pattern: /\boccured\b/gi, label: "occured", suggestion: "occurred" },
  { pattern: /\bassesment\b/gi, label: "assesment", suggestion: "assessment" },
  { pattern: /\bpersistance\b/gi, label: "persistance", suggestion: "persistence" },
  { pattern: /\bno evidences\b/gi, label: "no evidences", suggestion: "no evidence" },
  { pattern: /\bno significant abnormalities\b/gi, label: "no significant abnormality" },
  { pattern: /\bthere are no evidence\b/gi, label: "there are no evidence", suggestion: "there is no evidence" }
];
const PROOFING_WORDS = new Set(`
a about above absent acute after again age air airway airways all also an and another anterior appear appears are area artery assessment associated at axial
be bilateral body bone bowel brain but by can cancer cardiac case central change changes chest chronic clear cm collection common comparison contrast could ct cta cyst
date decreased defect demonstrates diameter diffuse dilated disease doctor effusion enhancement enlarged evidence exam examination finding findings focal follow for from
gallbladder great has have heart hepatic history hn if in increased inferior is kidney large left lesion line liver lower lung lungs lymph mass may mediastinal mild mm
moderate mri muscle neck new no node nodules non normal noted of old on or organ other pain partial patient per pleural pneumonia position post previous prior process
pulmonary report right seen severe significant size small soft stable study suspicious there this to today upper urinary vascular vein vessels visualized was were with
without within xray
abdomen abdominal abscess accessory acetabulum adenopathy adrenal adnexa aneurysm angiogram appendicitis appendix atelectasis bladder bronchiectasis calculus calcification
carcinoma catheter cavitary cerebellar cerebral cervical cholecystitis clavicle colitis colon compression consolidation contusion cortical cystic diverticulitis duodenum
edema embolism emphysema epidural esophagus extremity femoral femur fibrosis fracture frontal gastrointestinal glioma hematoma hemorrhage hydronephrosis infarct infection
ischemia jejunum joint lacunar lumbar malignancy metastasis metastatic musculoskeletal nodule obstruction occipital opacification pancreas pancreatic parietal patella
pelvis perfusion pericardial peritoneal phlegmon pneumothorax portal prostate radiology renal sacral scapula sclerosis sigmoid spleen splenic sternum stent stone subdural
temporal thoracic thrombus thyroid tibia tumor ultrasound ureter vertebral
`.trim().split(/\s+/));
const PROOFING_ABBREVIATIONS = new Set("ct mri us pa ap lat cta cxr gb cbd cva ckd copd mpa rv lv cm mm hn llq rlq rml lll rul rll lul iv s p".split(/\s+/));
const SNIPPET_SCHEMAS = {
  tirads: {
    label: "TI-RADS",
    modalities: {
      ultrasound: {
        label: "Ultrasound",
        findings: {
          thyroidNodule: {
            label: "Thyroid nodule",
            fields: [
              { key: "side", label: "Side", type: "select", options: ["right", "left", "isthmic"] },
              { key: "region", label: "Region", type: "select", options: ["upper pole", "mid pole", "lower pole", "interpolar region"] },
              { key: "size", label: "Size", type: "text", placeholder: "1.4 x 1.2 x 2.0 cm" },
              { key: "composition", label: "Composition", type: "select", options: ["solid", "predominantly solid", "mixed cystic and solid", "spongiform", "cystic"] },
              { key: "echogenicity", label: "Echogenicity", type: "select", options: ["hypoechoic", "isoechoic", "hyperechoic", "very hypoechoic", "anechoic"] },
              { key: "shape", label: "Shape", type: "select", options: ["wider-than-tall", "taller-than-wide"] },
              { key: "margin", label: "Margin", type: "select", options: ["smooth", "ill-defined", "lobulated", "irregular", "extrathyroidal extension"] },
              { key: "foci", label: "Echogenic foci", type: "select", options: ["none", "comet-tail artifacts", "macrocalcifications", "peripheral rim calcifications", "punctate echogenic foci"] }
            ]
          }
        }
      }
    }
  },
  birads: {
    label: "BI-RADS",
    modalities: {
      mammography: {
        label: "Mammography",
        findings: {
          mass: {
            label: "Mass",
            fields: [
              { key: "breast", label: "Breast", type: "select", options: ["right breast", "left breast"] },
              { key: "location", label: "Location", type: "text", placeholder: "upper outer quadrant" },
              { key: "size", label: "Size", type: "text", placeholder: "1.2 cm" },
              { key: "shape", label: "Shape", type: "select", options: ["oval", "round", "irregular"] },
              { key: "margin", label: "Margin", type: "select", options: ["circumscribed", "obscured", "microlobulated", "indistinct", "spiculated"] },
              { key: "density", label: "Density", type: "select", options: ["high density", "equal density", "low density", "fat-containing"] },
              { key: "associated", label: "Associated", type: "text", placeholder: "no associated suspicious calcifications" }
            ]
          },
          calcification: {
            label: "Calcification",
            fields: [
              { key: "breast", label: "Breast", type: "select", options: ["right breast", "left breast"] },
              { key: "location", label: "Location", type: "text", placeholder: "upper outer quadrant" },
              { key: "morphology", label: "Morphology", type: "select", options: ["amorphous", "coarse heterogeneous", "fine pleomorphic", "fine linear", "fine-linear branching", "round", "rim", "dystrophic"] },
              { key: "distribution", label: "Distribution", type: "select", options: ["diffuse", "regional", "grouped", "linear", "segmental"] }
            ]
          }
        }
      },
      ultrasound: {
        label: "Ultrasound",
        findings: {
          mass: {
            label: "Mass",
            fields: [
              { key: "breast", label: "Breast", type: "select", options: ["right breast", "left breast"] },
              { key: "clock", label: "Clock", type: "text", placeholder: "10 (auto → 10 o'clock)" },
              { key: "size", label: "Size", type: "text", placeholder: "0.8 x 0.5 x 0.4 cm" },
              { key: "shape", label: "Shape", type: "select", options: ["oval", "round", "irregular"] },
              { key: "orientation", label: "Orientation", type: "select", options: ["parallel", "not parallel"] },
              { key: "margin", label: "Margin", type: "select", options: ["circumscribed", "indistinct", "angular", "microlobulated", "spiculated"] },
              { key: "echo", label: "Echo pattern", type: "select", options: ["anechoic", "hyperechoic", "complex cystic and solid", "hypoechoic", "isoechoic", "heterogeneous"] },
              { key: "posterior", label: "Posterior", type: "select", options: ["no posterior features", "posterior enhancement", "posterior shadowing", "combined posterior pattern"] },
              { key: "vascularity", label: "Vascularity", type: "select", options: ["no internal vascularity", "internal vascularity", "peripheral vascularity"] }
            ]
          }
        }
      }
    }
  }
};
const SNIPPET_DEFAULTS = { system: "tirads", modality: "ultrasound", finding: "thyroidNodule", values: {} };

const state = createInitialState(SNIPPET_DEFAULTS);

const els = collectDom();

function protectedFileUrl(url) {
  const value = String(url || "").trim();
  if (!state.guidelineFileToken) return value;
  try {
    const parsed = new URL(value, window.location.href);
    const protectedBase = `${POCKETBASE_URL.replace(/\/$/, "")}/api/files/guidelines/`;
    if (!parsed.href.startsWith(protectedBase)) return value;
    parsed.searchParams.set("token", state.guidelineFileToken);
    return parsed.href;
  } catch {
    return value;
  }
}

function safeMarkdownUrl(url) {
  const value = String(url || "").trim();
  if (/^(https?:|blob:)/i.test(value)) return value;
  return "";
}

function sanitizeGuidelineHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content.querySelectorAll("script, style, iframe, object, embed, form").forEach(node => node.remove());
  template.content.querySelectorAll("*").forEach(node => {
    [...node.attributes].forEach(attribute => {
      const name = attribute.name.toLowerCase();
      if (name.startsWith("on")) node.removeAttribute(attribute.name);
      if ((name === "href" || name === "src") && !safeMarkdownUrl(attribute.value)) node.removeAttribute(attribute.name);
      if (name === "src" && node.hasAttribute(attribute.name)) node.setAttribute(attribute.name, protectedFileUrl(attribute.value));
    });
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
    if (node.tagName === "IMG") {
      node.setAttribute("loading", "lazy");
    }
  });
  return template.innerHTML;
}

function fallbackMarkdown(markdown) {
  let html = escapeHtml(markdown)
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
      const safe = safeMarkdownUrl(src);
      return safe ? `<img src="${escapeHtml(safe)}" alt="${escapeHtml(alt)}">` : "";
    })
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
      const safe = safeMarkdownUrl(href);
      return safe ? `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
    })
    .replace(/^\s*[-*] (.*)$/gm, "<li>$1</li>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br>");
  html = html.replace(/(<li>.*<\/li>)/gs, "<ul>$1</ul>");
  return html;
}

function renderMarkdown(markdown) {
  const raw = String(markdown || "");
  if (window.marked?.parse) {
    try {
      return sanitizeGuidelineHtml(window.marked.parse(raw, { breaks: true, gfm: true }));
    } catch {
      return sanitizeGuidelineHtml(fallbackMarkdown(raw));
    }
  }
  return sanitizeGuidelineHtml(fallbackMarkdown(raw));
}

function getEditorHtml(editor) {
  if (editor?.__pawplateEditor) return editor.__pawplateEditor.getHTML().trim();
  const clone = editor.cloneNode(true);
  clone.querySelectorAll(".proofing-underline").forEach(node => node.replaceWith(document.createTextNode(node.textContent || "")));
  return clone.innerHTML.trim();
}

function getEditorText(editor) {
  if (editor?.__pawplateEditor) {
    try {
      return editor.__pawplateEditor.getText({ blockSeparator: "\n" }).replace(/\u00a0/g, " ");
    } catch {
      return editor.__pawplateEditor.getText().replace(/\u00a0/g, " ");
    }
  }
  return editor.innerText.replace(/\u00a0/g, " ");
}

function setEditorHtml(editor, value) {
  const html = reportHtml(value);
  if (editor?.__pawplateEditor) {
    editor.__pawplateEditor.commands.setContent(html, false, { preserveWhitespace: "full" });
  } else {
    editor.innerHTML = html;
  }
  updateProofing(editor);
}

function focusEditor(editor) {
  if (editor?.__pawplateEditor) {
    editor.__pawplateEditor.commands.focus();
    return;
  }
  editor?.focus();
}

function renderChoiceChips(container, choices, activeValue, group, className = "choice-chip") {
  if (!container) return;
  container.innerHTML = choices.map(choice => `
    <button class="${className} ${choice.value === activeValue ? "active" : ""}" type="button" data-choice-group="${escapeHtml(group)}" data-choice-value="${escapeHtml(choice.value)}">
      ${escapeHtml(choice.label)}
    </button>
  `).join("");
}

function choicesFromSelect(select) {
  return [...(select?.options || [])].map(option => ({ value: option.value, label: option.textContent || option.value }));
}

// Scroll positions of the writer reference panels, keyed by tab, so switching
// tabs (or re-rendering a list) never loses the user's place. Filter inputs
// persist naturally in the DOM; only scroll needs explicit memory.
const REFERENCE_SCROLLABLES = ["templateList", "snippetFields", "snippetFindingList", "writerOldList", "priorResult"];

function saveReferenceScroll(tab) {
  if (!REFERENCE_ROUTES[tab]) return;
  const saved = {};
  REFERENCE_SCROLLABLES.forEach(key => {
    const node = els[key];
    if (node && node.scrollTop) saved[key] = node.scrollTop;
  });
  if (Object.keys(saved).length) {
    state.referenceScroll[tab] = saved;
  } else {
    delete state.referenceScroll[tab];
  }
}

function restoreReferenceScroll(tab) {
  const saved = state.referenceScroll[tab];
  if (!saved) return;
  requestAnimationFrame(() => {
    Object.entries(saved).forEach(([key, top]) => {
      if (els[key]) els[key].scrollTop = top;
    });
  });
}

function showReferenceTab(tab, options = {}) {
  if (!REFERENCE_ROUTES[tab]) tab = "templates";
  if (tab !== state.referenceTab) saveReferenceScroll(state.referenceTab);
  state.referenceTab = tab;
  document.querySelectorAll("[data-reference-tab]").forEach(button => {
    button.classList.toggle("active", button.dataset.referenceTab === tab);
  });
  document.querySelectorAll("[data-reference-panel]").forEach(panel => {
    panel.classList.toggle("active", panel.dataset.referencePanel === tab);
  });
  restoreReferenceScroll(tab);
  if (tab === "old-reports") openWriterOldReports();
  else closeWriterOldReport();
  if (tab === "snippets") renderSnippetGenerator();
  if (tab === "prior") renderPrior();
  if (tab === "refine") renderRefine();
  if (options.updateRoute !== false && state.mode === "writer") updateRoute("writer", tab);
}

// Narrow-screen drawer for the writer reference pane (see the 1240px media
// query). The class is a no-op on wide screens, so callers can toggle it
// unconditionally.
function setReferenceDrawer(open) {
  state.referenceDrawerOpen = open;
  els.writerReferencePane?.classList.toggle("drawer-open", open);
  els.drawerBackdrop?.classList.toggle("hidden", !open);
  els.referenceDrawerBtn?.setAttribute("aria-expanded", String(open));
}

function currentSnippetSchema() {
  const system = SNIPPET_SCHEMAS[state.snippet.system] || SNIPPET_SCHEMAS.tirads;
  const modality = system.modalities[state.snippet.modality] || Object.values(system.modalities)[0];
  const finding = modality.findings[state.snippet.finding] || Object.values(modality.findings)[0];
  return { system, modality, finding };
}

function optionLabel(value) {
  return String(value || "").replace(/([A-Z])/g, " $1").replace(/^./, char => char.toUpperCase());
}

function snippetValue(key) {
  return String(state.snippet.values[key] || "").trim();
}

function setSnippetDefaults() {
  const { finding } = currentSnippetSchema();
  const nextValues = {};
  for (const field of finding.fields) {
    nextValues[field.key] = state.snippet.values[field.key] || (field.type === "select" ? field.options[0] : "");
  }
  state.snippet.values = nextValues;
}

function sentenceCase(value) {
  const text = String(value || "").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "";
}

function indefiniteArticle(phrase) {
  const words = String(phrase || "").trim().split(/\s+/);
  const word = words.find(item => /^[a-z]/i.test(item)) || "";
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

function joinPhrase(parts, separator = " ") {
  return parts.filter(Boolean).join(separator).replace(/\s+/g, " ").trim();
}

function tiradsScore(values) {
  const scoreMap = {
    composition: { cystic: 0, spongiform: 0, "mixed cystic and solid": 1, "predominantly solid": 2, solid: 2 },
    echogenicity: { anechoic: 0, hyperechoic: 1, isoechoic: 1, hypoechoic: 2, "very hypoechoic": 3 },
    shape: { "wider-than-tall": 0, "taller-than-wide": 3 },
    margin: { smooth: 0, "ill-defined": 0, lobulated: 2, irregular: 2, "extrathyroidal extension": 3 },
    foci: { none: 0, "comet-tail artifacts": 0, macrocalcifications: 1, "peripheral rim calcifications": 2, "punctate echogenic foci": 3 }
  };
  const total = Object.entries(scoreMap).reduce((sum, [key, map]) => sum + (map[values[key]] ?? 0), 0);
  const category = total >= 7 ? "TR5" : total >= 4 ? "TR4" : total >= 3 ? "TR3" : total >= 2 ? "TR2" : "TR1";
  return { total, category };
}

function formatClockFace(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  // Already has o'clock in any spelling: normalize spacing.
  if (/o\s*'?clock/i.test(text)) {
    return text
      .replace(/\s*o\s*'?clock/ig, " o'clock")
      .replace(/\s+/g, " ")
      .trim();
  }
  // Bare numbers like "10", "3", "10-11", "2 - 4": append o'clock.
  const range = text.match(/^(\d{1,2})(?:\s*[-\u2013\u2014]\s*(\d{1,2}))?$/);
  if (range) {
    return range[2] ? `${range[1]}-${range[2]} o'clock` : `${range[1]} o'clock`;
  }
  return text;
}

// Simplified suggested BI-RADS from the US mass lexicon (ACR BI-RADS
// Ultrasound, 5th ed. descriptors). Transparent estimate only — the
// radiologist must verify; not a substitute for full assessment.
function biradsUltrasoundAssessment(values) {
  const shapeScore = { oval: 0, round: 1, irregular: 2 };
  const orientationScore = { parallel: 0, "not parallel": 2 };
  const marginScore = { circumscribed: 0, indistinct: 1, microlobulated: 2, angular: 2, spiculated: 3 };
  const echoScore = { anechoic: 0, hyperechoic: 0, isoechoic: 0, hypoechoic: 1, heterogeneous: 1, "complex cystic and solid": 1 };
  const posteriorScore = { "no posterior features": 0, "posterior enhancement": 0, "posterior shadowing": 2, "combined posterior pattern": 2 };
  const vascularityScore = { "no internal vascularity": 0, "peripheral vascularity": 1, "internal vascularity": 1 };
  const total = (shapeScore[values.shape] ?? 0)
    + (orientationScore[values.orientation] ?? 0)
    + (marginScore[values.margin] ?? 0)
    + (echoScore[values.echo] ?? 0)
    + (posteriorScore[values.posterior] ?? 0)
    + (vascularityScore[values.vascularity] ?? 0);
  const flags = [];
  if (values.shape === "irregular") flags.push("irregular shape");
  if (values.shape === "round") flags.push("round shape");
  if (values.orientation === "not parallel") flags.push("not parallel orientation");
  if (values.margin && values.margin !== "circumscribed") flags.push(`${values.margin} margin`);
  if (values.echo === "hypoechoic" || values.echo === "heterogeneous" || values.echo === "complex cystic and solid") flags.push(`${values.echo} echo`);
  if (values.posterior === "posterior shadowing" || values.posterior === "combined posterior pattern") flags.push(values.posterior);
  if (values.vascularity === "internal vascularity") flags.push("internal vascularity");
  // Classic simple cyst pattern reads as benign.
  const isSimpleCyst = values.echo === "anechoic"
    && values.margin === "circumscribed"
    && (values.shape === "oval" || values.shape === "round")
    && values.orientation === "parallel"
    && (values.posterior === "posterior enhancement" || values.posterior === "no posterior features");
  if (isSimpleCyst) return { category: "2", total, flags, label: "benign (simple-cyst pattern)" };
  if (total <= 0) return { category: "3", total, flags, label: "probably benign" };
  if (total <= 2) return { category: "4A", total, flags, label: "low suspicion" };
  if (total <= 4) return { category: "4B", total, flags, label: "moderate suspicion" };
  if (total <= 6) return { category: "4C", total, flags, label: "high suspicion" };
  return { category: "5", total, flags, label: "highly suggestive of malignancy" };
}

function buildSnippetText() {
  const { system, modality, finding } = currentSnippetSchema();
  const values = state.snippet.values;
  if (system === SNIPPET_SCHEMAS.tirads) {
    const score = tiradsScore(values);
    const size = snippetValue("size");
    const location = joinPhrase([values.side === "isthmic" ? "isthmus" : `${values.side} thyroid lobe`, values.region ? `at the ${values.region}` : ""], " ");
    const descriptors = joinPhrase([values.composition, values.echogenicity, values.shape, values.margin, values.foci !== "none" ? `with ${values.foci}` : ""], ", ");
    return sentenceCase(joinPhrase([size ? `A ${size}` : "A", descriptors, "nodule", location ? `is seen in the ${location}` : "is seen"]) + `. ${score.category} (${score.total} points).`);
  }
  if (system === SNIPPET_SCHEMAS.birads && modality.label === "Mammography" && finding.label === "Mass") {
    const descriptor = joinPhrase([values.shape, values.margin, values.density, "mass"]);
    const size = snippetValue("size");
    const lesion = joinPhrase([size ? `${size}` : "", descriptor]);
    const location = joinPhrase([values.breast, snippetValue("location") ? `at the ${snippetValue("location")}` : ""], " ");
    const associated = snippetValue("associated");
    return sentenceCase(joinPhrase([`${size ? "A" : indefiniteArticle(descriptor)}`, lesion, location ? `in the ${location}` : "", associated ? `, with ${associated}` : ""]) + ".");
  }
  if (system === SNIPPET_SCHEMAS.birads && modality.label === "Mammography" && finding.label === "Calcification") {
    const location = joinPhrase([values.breast, snippetValue("location") ? `at the ${snippetValue("location")}` : ""], " ");
    return sentenceCase(joinPhrase([values.distribution, values.morphology, "calcifications are seen", location ? `in the ${location}` : ""]) + ".");
  }
  if (system === SNIPPET_SCHEMAS.birads && modality.label === "Ultrasound" && finding.label === "Mass") {
    const clock = formatClockFace(snippetValue("clock"));
    const location = joinPhrase([
      values.breast,
      clock ? `at ${clock}` : ""
    ], ", ");
    const descriptor = joinPhrase([values.shape, values.orientation, values.margin, values.echo, "mass"]);
    const size = snippetValue("size");
    const lesion = joinPhrase([size ? `${size}` : "", descriptor]);
    const posterior = values.posterior && values.posterior !== "no posterior features" ? ` with ${values.posterior}` : "";
    const vascularity = values.vascularity ? ` and ${values.vascularity}` : "";
    const assessment = biradsUltrasoundAssessment(values);
    const sentence = sentenceCase(joinPhrase([`${size ? "A" : indefiniteArticle(descriptor)}`, lesion, location ? `in the ${location}` : ""]) + `${posterior}${vascularity}`);
    return `${sentence}; BI-RADS ${assessment.category}.`;
  }
  return "";
}

function combinedSnippetText() {
  return state.snippetItems.length ? state.snippetItems.map(item => item.text).join("\n") : buildSnippetText();
}

function renderSnippetGenerator() {
  if (!els.snippetSystemSelect) return;
  els.snippetSystemSelect.innerHTML = Object.entries(SNIPPET_SCHEMAS)
    .map(([value, schema]) => `<option value="${value}">${escapeHtml(schema.label)}</option>`)
    .join("");
  els.snippetSystemSelect.value = state.snippet.system;
  renderChoiceChips(
    els.snippetSystemRadios,
    Object.entries(SNIPPET_SCHEMAS).map(([value, schema]) => ({ value, label: schema.label })),
    state.snippet.system,
    "snippet-system"
  );
  const system = SNIPPET_SCHEMAS[state.snippet.system] || SNIPPET_SCHEMAS.tirads;
  if (!system.modalities[state.snippet.modality]) state.snippet.modality = Object.keys(system.modalities)[0];
  els.snippetModalitySelect.innerHTML = Object.entries(system.modalities)
    .map(([value, schema]) => `<option value="${value}">${escapeHtml(schema.label)}</option>`)
    .join("");
  els.snippetModalitySelect.value = state.snippet.modality;
  renderChoiceChips(
    els.snippetModalityRadios,
    Object.entries(system.modalities).map(([value, schema]) => ({ value, label: schema.label })),
    state.snippet.modality,
    "snippet-modality"
  );
  const modality = system.modalities[state.snippet.modality];
  if (!modality.findings[state.snippet.finding]) state.snippet.finding = Object.keys(modality.findings)[0];
  els.snippetFindingSelect.innerHTML = Object.entries(modality.findings)
    .map(([value, schema]) => `<option value="${value}">${escapeHtml(schema.label)}</option>`)
    .join("");
  els.snippetFindingSelect.value = state.snippet.finding;
  renderChoiceChips(
    els.snippetFindingRadios,
    Object.entries(modality.findings).map(([value, schema]) => ({ value, label: schema.label })),
    state.snippet.finding,
    "snippet-finding"
  );
  setSnippetDefaults();
  const { finding } = currentSnippetSchema();
  els.snippetFields.innerHTML = finding.fields.map(field => {
    const value = state.snippet.values[field.key] || "";
    if (field.type === "select") {
      return `
        <label class="snippet-field">
          <span>${escapeHtml(field.label)}</span>
          <div class="lexicon-chips">
            ${field.options.map(option => `
              <button class="choice-chip lexicon-chip ${option === value ? "active" : ""}" type="button" data-snippet-field="${escapeHtml(field.key)}" data-snippet-value="${escapeHtml(option)}">
                ${escapeHtml(optionLabel(option))}
              </button>
            `).join("")}
          </div>
        </label>
      `;
    }
    return `
      <label class="snippet-field">
        <span>${escapeHtml(field.label)}</span>
        <input data-snippet-field="${escapeHtml(field.key)}" value="${escapeHtml(value)}" placeholder="${escapeHtml(field.placeholder || "")}">
      </label>
    `;
  }).join("");
  const snippet = buildSnippetText();
  els.snippetPreviewText.textContent = snippet || "Pick lexicons to generate a sentence.";
  renderSnippetFindingList();
}

function renderSnippetFindingList() {
  if (!els.snippetFindingList) return;
  if (!state.snippetItems.length) {
    els.snippetFindingList.innerHTML = `<div class="empty mini-empty">Add findings here when there are multiple masses/nodules.</div>`;
    return;
  }
  els.snippetFindingList.innerHTML = state.snippetItems.map((item, index) => `
    <div class="snippet-finding-item">
      <span>${index + 1}.</span>
      <p>${escapeHtml(item.text)}</p>
      <button type="button" data-remove-snippet-item="${index}" aria-label="Remove finding">Remove</button>
    </div>
  `).join("");
}

function insertReportText(text) {
  const value = String(text || "").trim();
  if (!value) return;
  const editor = els.reportTextEditor;
  const tiptap = editor.__pawplateEditor;
  if (tiptap) {
    // Use reportHtml so blank lines become empty paragraphs instead of
    // collapsing into a single block.
    tiptap.chain().focus().insertContent(`${reportHtml(value)}<p></p>`).run();
    updateProofing(editor, { fallback: false });
    return;
  }
  editor.focus();
  document.execCommand("insertText", false, `${value}\n`);
  updateProofing(editor);
}

// Serialize the current selection inside a report/template editor to plain
// text WITHOUT dropping blank lines (native serialization collapses empty
// paragraphs and <br><br> runs when pasting into plain-text targets).
function editorSelectionText(editor) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return null;
  const holder = document.createElement("div");
  holder.appendChild(range.cloneContents());
  holder.querySelectorAll("br").forEach(node => node.replaceWith(document.createTextNode("\n")));
  holder.querySelectorAll("p, div, li, h1, h2, h3, h4, h5, h6").forEach(node => node.append(document.createTextNode("\n")));
  return (holder.textContent || "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n");
}

function handleEditorCopy(event) {
  const editor = event.currentTarget;
  const text = editorSelectionText(editor);
  if (text === null || !event.clipboardData) return;
  event.preventDefault();
  event.clipboardData.setData("text/plain", text);
  try {
    // Keep rich-target pastes scoped to the actual selection, not the whole report.
    const selection = window.getSelection();
    const htmlHolder = document.createElement("div");
    htmlHolder.appendChild(selection.getRangeAt(0).cloneContents());
    if (htmlHolder.innerHTML) event.clipboardData.setData("text/html", htmlHolder.innerHTML);
  } catch {
    // Plain text alone is enough for the paste targets.
  }
}

function updateReportModeBadge() {
  if (!els.reportModeBadge) return;
  const editing = Boolean(state.reportDraftId);
  els.reportModeBadge.textContent = editing ? "Editing saved report" : "New report";
  els.reportModeBadge.classList.toggle("editing", editing);
  if (els.writerFollowUpBtn) updateFollowUpButtons();
}

function updateTemplateModeBadge() {
  if (!els.templateModeBadge) return;
  const editing = Boolean(state.templateDraftId);
  els.templateModeBadge.textContent = editing ? "Editing template" : "New template";
  els.templateModeBadge.classList.toggle("editing", editing);
}

function updateGuidelineModeBadge() {
  if (!els.guidelineModeBadge) return;
  const editing = Boolean(state.guidelineDraftId);
  els.guidelineModeBadge.textContent = editing ? "Editing guideline" : "New guideline";
  els.guidelineModeBadge.classList.toggle("editing", editing);
}

function resetTemplateDraft() {
  state.templateDraftId = null;
  updateTemplateModeBadge();
}

function resetGuidelineDraft() {
  state.guidelineDraftId = null;
  updateGuidelineModeBadge();
}

function resetReportDraft() {
  state.reportDraftId = null;
  state.reportNamedImpression = "";
  state.reportDraftSourceDate = "";
  state.draftFollowUpIds = [];
  updateReportModeBadge();
}

function reportDraftStorageKey() {
  return `${REPORT_DRAFT_KEY_PREFIX}${state.auth?.user?.id || "anonymous"}`;
}

function reportWorkingDraftPayload() {
  return {
    version: 1,
    sourceReportId: state.reportDraftId || "",
    sourceDate: state.reportDraftSourceDate || "",
    title: els.reportTitleInput.value,
    modality: els.reportModalityInput.value,
    topic: state.reportMeta.topic,
    bodyPart: state.reportMeta.bodyPart,
    keywords: state.reportMeta.keywords,
    note: els.reportNoteInput.value,
    isInteresting: els.reportInterestingInput.checked,
    report: getEditorHtml(els.reportTextEditor),
    followUpIds: [...state.draftFollowUpIds],
    prior: state.prior ? priorSettingsValue(state.prior) : null
  };
}

// A pasted prior alone keeps the draft (so it survives a reload) but does not
// count when asking whether to replace the draft: picking a template after
// pasting the prior must not ask.
function hasReportWorkspaceContent(payload = reportWorkingDraftPayload(), { includePrior = true } = {}) {
  return Boolean(
    (includePrior && payload.prior?.text?.trim())
    || plainText(payload.report).trim()
    || payload.title?.trim()
    || payload.modality?.trim()
    || payload.topic?.trim()
    || payload.bodyPart?.trim()
    || payload.keywords?.trim()
    || payload.note?.trim()
    || payload.isInteresting
  );
}

function readLocalWorkingDraft() {
  try {
    return JSON.parse(localStorage.getItem(reportDraftStorageKey()) || "null");
  } catch {
    return null;
  }
}

function writeLocalWorkingDraft(payload, options = {}) {
  const value = {
    payload,
    cleared: Boolean(options.cleared),
    savedAt: options.savedAt || new Date().toISOString()
  };
  try {
    localStorage.setItem(reportDraftStorageKey(), JSON.stringify(value));
  } catch (error) {
    console.warn("Local draft backup unavailable.", error);
  }
  return value;
}

function clearLocalWorkingDraft() {
  localStorage.removeItem(reportDraftStorageKey());
}

function setReportAutosaveStatus(status = "", label = "") {
  if (!els.reportAutosaveStatus) return;
  els.reportAutosaveStatus.className = `autosave-status ${status || "hidden"}`;
  els.reportAutosaveStatus.textContent = label;
  els.reportAutosaveStatus.title = label;
  updateTopbarCrowding();
}

// The mode's own buttons share one line with the mode tabs. When they would
// run under the tabs (laptop widths, a long autosave status), give them a
// second line instead, as narrow screens already do.
function updateTopbarCrowding() {
  const topbar = els.appShell?.querySelector(".topbar");
  const actions = topbar?.querySelector(".topbar-actions");
  if (!topbar || !actions || els.appShell.classList.contains("hidden")) return;
  topbar.classList.remove("is-crowded");
  const context = [...topbar.querySelectorAll(".topbar-mode-context")].find(item => !item.classList.contains("hidden"));
  if (!context || window.matchMedia("(max-width: 1240px)").matches) return;
  const parts = [...context.querySelectorAll(":scope > *, .topbar-primary-actions > *")].filter(item => item.offsetWidth);
  const contextRight = Math.max(0, ...parts.map(item => item.getBoundingClientRect().right));
  topbar.classList.toggle("is-crowded", contextRight > actions.getBoundingClientRect().left - 6);
}

function draftSavedLabel(value = new Date()) {
  const time = value instanceof Date ? value : new Date(value);
  const label = Number.isNaN(time.getTime())
    ? ""
    : time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return label ? `Draft saved ${label}` : "Draft saved";
}

function scheduleReportAutosave(delay = 900) {
  if (state.suppressReportAutosave || !state.auth?.token) return;
  window.clearTimeout(state.reportAutosaveTimer);
  state.reportAutosaveDirty = true;
  const payload = reportWorkingDraftPayload();
  writeLocalWorkingDraft(payload, { cleared: !hasReportWorkspaceContent(payload) });
  setReportAutosaveStatus("unsaved", "Unsaved changes");
  state.reportAutosaveTimer = window.setTimeout(saveWorkingDraft, delay);
}

async function saveWorkingDraft() {
  window.clearTimeout(state.reportAutosaveTimer);
  state.reportAutosaveTimer = 0;
  if (state.suppressReportAutosave || !state.auth?.token) return false;
  if (state.reportAutosaveSaving) {
    state.reportAutosaveDirty = true;
    return false;
  }

  const payload = reportWorkingDraftPayload();
  const hasContent = hasReportWorkspaceContent(payload);
  const saveEpoch = state.reportAutosaveEpoch;
  state.reportAutosaveDirty = false;
  state.reportAutosaveSaving = true;
  writeLocalWorkingDraft(payload, { cleared: !hasContent });
  // Definitely offline: don't burn time on a doomed request, just keep the
  // local backup. It syncs on the next successful save after reconnect.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    state.reportAutosaveDirty = true;
    state.reportAutosaveSaving = false;
    setReportAutosaveStatus("offline", "Offline — draft saved locally");
    return false;
  }
  setReportAutosaveStatus("saving", "Saving draft...");

  try {
    if (!state.workingDraftId && !state.workingDraftChecked) await fetchRemoteWorkingDraft();
    if (!hasContent) {
      if (state.workingDraftId) await pbDelete("report_drafts", state.workingDraftId);
      state.workingDraftId = "";
      clearLocalWorkingDraft();
      setReportAutosaveStatus();
      return true;
    }

    const data = { owner: state.auth?.user?.id || "", payload };
    const saved = state.workingDraftId
      ? await pbUpdate("report_drafts", state.workingDraftId, data)
      : await pbCreate("report_drafts", data);
    if (saveEpoch !== state.reportAutosaveEpoch) {
      try {
        await pbDelete("report_drafts", saved.id);
      } catch {
        // The newer action may already have removed this draft.
      }
      return false;
    }
    state.workingDraftId = saved.id;
    const savedAt = saved.updated || new Date().toISOString();
    writeLocalWorkingDraft(payload, { savedAt });
    setReportAutosaveStatus("saved", draftSavedLabel(savedAt));
    return true;
  } catch (error) {
    console.warn("PocketBase draft autosave unavailable; keeping local backup.", error);
    writeLocalWorkingDraft(payload, { cleared: !hasContent });
    setReportAutosaveStatus("offline", "Draft saved locally");
    return false;
  } finally {
    state.reportAutosaveSaving = false;
    if (state.reportAutosaveDirty) scheduleReportAutosave(250);
  }
}

async function clearWorkingDraft() {
  state.reportAutosaveEpoch += 1;
  window.clearTimeout(state.reportAutosaveTimer);
  state.reportAutosaveTimer = 0;
  state.reportAutosaveDirty = false;
  const draftId = state.workingDraftId;
  state.workingDraftId = "";
  writeLocalWorkingDraft({}, { cleared: true });
  setReportAutosaveStatus();
  if (!draftId) {
    clearLocalWorkingDraft();
    return;
  }
  try {
    await pbDelete("report_drafts", draftId);
    clearLocalWorkingDraft();
  } catch (error) {
    console.warn("Remote draft cleanup will be retried later.", error);
  }
}

function applyWorkingDraft(payload) {
  state.suppressReportAutosave = true;
  state.reportDraftId = payload.sourceReportId || null;
  state.reportDraftSourceDate = payload.sourceDate || "";
  state.draftFollowUpIds = Array.isArray(payload.followUpIds) ? payload.followUpIds.map(String) : [];
  state.selectedTemplate = null;
  els.reportTitleInput.value = payload.title || "";
  els.reportModalityInput.value = payload.modality || "";
  state.reportMeta.topic = payload.topic || "";
  state.reportMeta.bodyPart = payload.bodyPart || "";
  state.reportMeta.keywords = payload.keywords || "";
  els.reportNoteInput.value = payload.note || "";
  els.reportInterestingInput.checked = Boolean(payload.isInteresting);
  setEditorHtml(els.reportTextEditor, payload.report || "");
  setPrior(priorFromValue(payload.prior), { autosave: false });
  updateReportModeBadge();
  state.suppressReportAutosave = false;
  showMode("writer");
}

function showDraftRecoveryDialog(selected, useLocal) {
  const payload = selected.payload || {};
  const savedAt = new Date(selected.savedAt || Date.now());
  const savedLabel = Number.isNaN(savedAt.getTime()) ? "Saved draft" : `Saved ${savedAt.toLocaleString()}`;
  const sourceLabel = useLocal ? "local backup" : "cloud draft";
  const excerpt = plainText(payload.report).replace(/\s+/g, " ").trim();
  els.draftRecoveryReportTitle.textContent = payload.title?.trim() || "Untitled report";
  els.draftRecoveryMeta.textContent = `${savedLabel} · ${sourceLabel}`;
  const priorNote = payload.prior?.text ? "Prior report attached" : "";
  els.draftRecoveryExcerpt.textContent = [excerpt || (priorNote ? "" : "Report metadata only"), priorNote].filter(Boolean).join(" · ");
  state.pendingWorkingDraft = { selected, useLocal };
  if (!els.draftRecoveryDialog.open) els.draftRecoveryDialog.showModal();
}

async function continueRecoveredDraft() {
  const pending = state.pendingWorkingDraft;
  if (!pending) return;
  state.pendingWorkingDraft = null;
  els.draftRecoveryDialog.close();
  applyWorkingDraft(pending.selected.payload);
  if (pending.useLocal) {
    setReportAutosaveStatus("offline", "Recovered local draft");
    scheduleReportAutosave(100);
  } else {
    writeLocalWorkingDraft(pending.selected.payload, { savedAt: pending.selected.savedAt });
    setReportAutosaveStatus("saved", draftSavedLabel(pending.selected.savedAt));
  }
  showToast("Draft restored", pending.selected.payload.title || "Your unfinished report is ready.");
}

async function discardRecoveredDraft() {
  state.pendingWorkingDraft = null;
  els.draftRecoveryDialog.close();
  await clearWorkingDraft();
  showToast("Draft discarded", "Start with a clean report when you are ready.", "info");
}

// Look up the user's server draft (newest wins) and remove stale duplicates
// left behind by earlier failed lookups. Until this succeeds, autosave must
// not create a draft record, or it would duplicate the existing one.
async function fetchRemoteWorkingDraft() {
  const owner = state.auth?.user?.id || "";
  const data = await pbList("report_drafts", {
    perPage: 20,
    sort: "-updated",
    filter: `owner="${owner}"`,
    fields: "id,payload,updated"
  });
  if (owner !== (state.auth?.user?.id || "")) throw new Error("Signed-in user changed during draft lookup.");
  const [remote = null, ...stale] = data.items || [];
  // A concurrent lookup already settled the id (and autosave may have used it).
  if (state.workingDraftChecked) return remote;
  state.workingDraftId = remote?.id || "";
  state.workingDraftChecked = true;
  stale.forEach(item => {
    pbDelete("report_drafts", item.id).catch(error => console.warn("Duplicate draft cleanup failed.", error));
  });
  return remote;
}

async function loadWorkingDraft() {
  state.workingDraftId = "";
  state.workingDraftChecked = false;
  const local = readLocalWorkingDraft();
  let remote = null;
  try {
    remote = await fetchRemoteWorkingDraft();
  } catch (error) {
    console.warn("Remote draft recovery unavailable; checking local backup.", error);
  }

  const remoteTime = remote?.updated ? new Date(remote.updated).getTime() : 0;
  const localTime = local?.savedAt ? new Date(local.savedAt).getTime() : 0;
  const useLocal = Boolean(local && (!remote || localTime > remoteTime));
  const selected = useLocal
    ? local
    : remote
      ? { payload: remote.payload, savedAt: remote.updated, cleared: false }
      : local;

  if (!selected || selected.cleared || !hasReportWorkspaceContent(selected.payload || {})) {
    if (selected?.cleared && remote && useLocal) {
      clearWorkingDraft().catch(error => console.warn("Stale draft cleanup failed.", error));
    } else {
      setReportAutosaveStatus();
    }
    return false;
  }

  showDraftRecoveryDialog(selected, useLocal);
  return true;
}

async function discardWorkingDraft(message) {
  const local = readLocalWorkingDraft();
  const hasDraft = Boolean(
    state.workingDraftId
    || state.reportAutosaveDirty
    || (local && !local.cleared && hasReportWorkspaceContent(local.payload || {}, { includePrior: false }))
  );
  if (hasDraft && hasReportWorkspaceContent(undefined, { includePrior: false }) && !confirm(message)) return false;
  await clearWorkingDraft();
  return true;
}

function editorTextNodeRanges(editor, matcher) {
  const ranges = [];
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue || "";
    matcher.lastIndex = 0;
    let match;
    while ((match = matcher.exec(text))) {
      const range = new Range();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      ranges.push(range);
    }
  }
  return ranges;
}

function normalizeDictionaryWord(word) {
  return String(word || "")
    .replace(/^'+|'+$/g, "")
    .toLowerCase();
}

function isPersonalDictionaryWord(word) {
  const clean = normalizeDictionaryWord(word);
  return Boolean(clean) && state.personalDictionary.has(clean);
}

function isSuspiciousWord(word) {
  const clean = word.replace(/^'+|'+$/g, "");
  if (clean.length < 4) return false;
  if (/^\d/.test(clean)) return false;
  if (/^[A-Z]{2,}$/.test(clean)) return false;
  const lower = clean.toLowerCase();
  if (state.personalDictionary.has(lower)) return false;
  if (PROOFING_WORDS.has(lower) || PROOFING_ABBREVIATIONS.has(lower)) return false;
  if (/^[a-z]+(?:'[a-z]+)?$/.test(clean) && lower.length <= 5 && /^(cm|mm|ml|sec|min)s?$/.test(lower)) return false;
  if (/[A-Z][a-z]*[A-Z][a-z]/.test(clean)) return true;
  if (state.dictionary) return !state.dictionary.check(clean) && !state.dictionary.check(lower);
  if (!/[aeiou]/i.test(clean) && clean.length >= 5) return true;
  if (/(.)\1\1/i.test(clean)) return true;
  if (/[jqxz]{2,}/i.test(clean)) return true;
  if (clean.length >= 7 && !PROOFING_WORDS.has(lower)) return true;
  return clean.length >= 5 && !PROOFING_WORDS.has(lower) && !PROOFING_ABBREVIATIONS.has(lower) && /[bcdfghjklmnpqrstvwxyz]{4,}/i.test(clean);
}

function collectProofingMatches(editor) {
  const matches = [];
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue || "";
    for (const item of PROOFING_PATTERNS) {
      const regex = new RegExp(item.pattern.source, item.pattern.flags);
      let match;
      while ((match = regex.exec(text))) {
        matches.push({
          node,
          start: match.index,
          end: match.index + match[0].length,
          label: match[0],
          suggestion: item.suggestion || item.label,
          kind: "pattern"
        });
      }
    }
    const wordRegex = /\b[A-Za-z][A-Za-z']{2,}\b/g;
    let wordMatch;
    while ((wordMatch = wordRegex.exec(text))) {
      const word = wordMatch[0];
      if (!isSuspiciousWord(word)) continue;
      matches.push({
        node,
        start: wordMatch.index,
        end: wordMatch.index + word.length,
        label: word,
        suggestion: "check spelling",
        kind: "word"
      });
    }
  }
  return matches;
}

function proofingIssues(editor) {
  return collectProofingMatches(editor).map(match => ({
    label: match.label,
    suggestion: match.suggestion,
    kind: match.kind
  }));
}

function wordAtPoint(editor, x, y) {
  const position = document.caretPositionFromPoint?.(x, y);
  let node = position?.offsetNode;
  let offset = position?.offset;
  if (!node && document.caretRangeFromPoint) {
    const range = document.caretRangeFromPoint(x, y);
    node = range?.startContainer;
    offset = range?.startOffset;
  }
  if (!node) return null;
  if (node.nodeType !== Node.TEXT_NODE) {
    node = node.childNodes?.[Math.max(0, Math.min(offset || 0, node.childNodes.length - 1))] || node;
    if (node.nodeType !== Node.TEXT_NODE) return null;
    offset = Math.min(node.nodeValue?.length || 0, offset || 0);
  }
  if (!editor.contains(node)) return null;
  const text = node.nodeValue || "";
  const safeOffset = Math.max(0, Math.min(offset || 0, text.length));
  const wordRegex = /[A-Za-z][A-Za-z']{2,}/g;
  let match;
  while ((match = wordRegex.exec(text))) {
    const start = match.index;
    const end = start + match[0].length;
    if (safeOffset >= start && safeOffset <= end) {
      return { word: match[0], node, start, end };
    }
  }
  return null;
}

function textOffsetForPoint(root, targetNode, targetOffset) {
  let offset = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node === targetNode) return offset + targetOffset;
    offset += node.nodeValue?.length || 0;
  }
  return offset;
}

function pointForTextOffset(root, targetOffset) {
  let offset = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const length = node.nodeValue?.length || 0;
    if (offset + length >= targetOffset) {
      return { node, offset: Math.max(0, targetOffset - offset) };
    }
    offset += length;
  }
  return { node: root, offset: root.childNodes.length };
}

function saveEditorSelection(editor) {
  const selection = window.getSelection();
  if (!selection || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.startContainer) || !editor.contains(range.endContainer)) return null;
  return {
    start: textOffsetForPoint(editor, range.startContainer, range.startOffset),
    end: textOffsetForPoint(editor, range.endContainer, range.endOffset),
    collapsed: range.collapsed
  };
}

function restoreEditorSelection(editor, saved) {
  if (!saved) return;
  const selection = window.getSelection();
  if (!selection) return;
  const start = pointForTextOffset(editor, saved.start);
  const end = pointForTextOffset(editor, saved.collapsed ? saved.start : saved.end);
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  selection.removeAllRanges();
  selection.addRange(range);
}

function clearProofingFallback(editor) {
  const savedSelection = saveEditorSelection(editor);
  editor.querySelectorAll(".proofing-underline").forEach(node => node.replaceWith(document.createTextNode(node.textContent || "")));
  editor.normalize();
  restoreEditorSelection(editor, savedSelection);
}

function markProofingFallback(editor, issues) {
  const savedSelection = saveEditorSelection(editor);
  clearProofingFallback(editor);
  if (!issues.length) {
    restoreEditorSelection(editor, savedSelection);
    return;
  }
  collectProofingMatches(editor)
    .sort((a, b) => (a.node === b.node ? b.start - a.start : 0))
    .slice(0, 80)
    .forEach(({ node, start, end }) => {
      if (!node.parentNode || node.parentNode.closest?.(".proofing-underline")) return;
      const range = new Range();
      range.setStart(node, start);
      range.setEnd(node, end);
      const span = document.createElement("span");
      span.className = "proofing-underline";
      try {
        range.surroundContents(span);
      } catch {
        // If the editor changes under us, skip this mark and continue.
      }
    });
  restoreEditorSelection(editor, savedSelection);
}

function updateProofing(editor, options = {}) {
  if (!editor) return;
  const panel = editor === els.templateTextEditor ? els.templateProofing : els.reportProofing;
  const issues = proofingIssues(editor);
  if (options.fallback !== false && !editor.__pawplateEditor) markProofingFallback(editor, issues);
  if (window.CSS?.highlights) {
    const ranges = collectProofingMatches(editor).map(match => {
      const range = new Range();
      range.setStart(match.node, match.start);
      range.setEnd(match.node, match.end);
      return range;
    });
    if (ranges.length) {
      CSS.highlights.set(`pawplate-${editor.id}`, new Highlight(...ranges));
    } else {
      CSS.highlights.delete(`pawplate-${editor.id}`);
    }
  }
  if (!panel) return;
  if (!issues.length) {
    panel.classList.add("hidden");
    panel.innerHTML = "";
    return;
  }
  const unique = [...new Map(issues.map(issue => [issue.label.toLowerCase(), issue])).values()].slice(0, 6);
  panel.classList.remove("hidden");
  panel.innerHTML = unique.map(issue => (
    `<button type="button" title="Suggested: ${escapeHtml(issue.suggestion)}">${escapeHtml(issue.label)} -> ${escapeHtml(issue.suggestion)}</button>`
  )).join("");
}

function valuesFrom(records, field) {
  return [...new Set(records.map(item => item[field]).filter(Boolean))].sort();
}

function matching(records, filters) {
  return records.filter(item => (
    (!filters.modality || item.modality === filters.modality) &&
    (!filters.topic || item.topic === filters.topic)
  ));
}

function setDatalist(datalist, values) {
  datalist.innerHTML = values.map(value => `<option value="${escapeHtml(value)}"></option>`).join("");
}

async function loadSpellchecker() {
  if (state.dictionaryReady) return;
  state.dictionaryReady = true;
  if (!window.Typo) return;
  try {
    const [affResponse, dicResponse] = await Promise.all([
      fetch(`${SPELLCHECK_DICTIONARY_URL}/en_US.aff`),
      fetch(`${SPELLCHECK_DICTIONARY_URL}/en_US.dic`)
    ]);
    if (!affResponse.ok || !dicResponse.ok) return;
    const [affData, dicData] = await Promise.all([affResponse.text(), dicResponse.text()]);
    state.dictionary = new Typo("en_US", affData, dicData);
    [els.templateTextEditor, els.reportTextEditor].forEach(editor => {
      updateProofing(editor, { fallback: document.activeElement !== editor });
    });
  } catch (error) {
    console.warn("Spellchecker dictionary unavailable; using fallback proofing.", error);
  }
}

function updateEditorDatalists(prefix) {
  const records = prefix === "template" ? state.templateFacetRecords : state.oldFacetRecords;
  const modality = els[`${prefix}ModalityInput`]?.value || "";
  const topicInput = els[`${prefix}TopicInput`];
  const bodyInput = els[`${prefix}BodyPartInput`];
  const topicRecords = modality ? records.filter(item => item.modality === modality) : records;
  const topicValues = valuesFrom(topicRecords, "topic");
  const bodyRecords = matching(records, { modality, topic: topicInput.value });
  const bodyValues = valuesFrom(bodyRecords, "bodyPart");
  setDatalist(els[`${prefix}TopicOptions`], topicValues);
  setDatalist(els[`${prefix}BodyPartOptions`], bodyValues);
}

function setSelectOptions(select, values, allLabel, keepValue) {
  select.innerHTML = optionList(values, allLabel);
  if (values.includes(keepValue)) select.value = keepValue;
}

function updateFilterOptions(scope, changed = "") {
  const records = scope === "old" ? state.oldFacetRecords : state.templateFacetRecords;
  const modalityFilter = els[`${scope}ModalityFilter`];
  const topicFilter = els[`${scope}TopicFilter`];
  const bodyFilter = els[`${scope}BodyPartFilter`];
  if (changed === "modality") {
    topicFilter.value = "";
    bodyFilter.value = "";
  }
  if (changed === "topic") bodyFilter.value = "";
  const modality = modalityFilter.value;
  const topic = topicFilter.value;
  const topicRecords = modality ? records.filter(item => item.modality === modality) : records;
  const bodyRecords = matching(records, { modality, topic });
  setSelectOptions(modalityFilter, valuesFrom(records, "modality"), "All modalities", modality);
  setSelectOptions(topicFilter, valuesFrom(topicRecords, "topic"), "All topics", topic);
  setSelectOptions(bodyFilter, valuesFrom(bodyRecords, "bodyPart"), "All body parts", bodyFilter.value);
  if (scope === "template") {
    renderChoiceChips(els.templateModalityRadios, choicesFromSelect(modalityFilter), modalityFilter.value, "template-modality");
  }
}

function readAuth() {
  try {
    const auth = JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
    if (auth?.token) return auth;
  } catch {
    // Broken auth cache should not block sign-in.
  }
  return null;
}

function setAuth(auth) {
  const previousOwner = state.auth?.user?.id || "";
  const nextOwner = auth?.user?.id || "";
  if (previousOwner !== nextOwner) {
    state.authGeneration += 1;
    invalidateDataLoads();
  }
  state.auth = auth;
  if (auth?.token) {
    localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  } else {
    localStorage.removeItem(AUTH_KEY);
  }
  els.loginView.classList.toggle("hidden", Boolean(auth?.token));
  els.appShell.classList.toggle("hidden", !auth?.token);
}

function paletteKey() {
  return `${PALETTE_KEY_PREFIX}${state.auth?.user?.id || "anonymous"}`;
}

function personalDictionaryKey() {
  return `${PERSONAL_DICTIONARY_KEY_PREFIX}${state.auth?.user?.id || "anonymous"}`;
}

function readLocalPersonalDictionary() {
  try {
    const saved = JSON.parse(localStorage.getItem(personalDictionaryKey()) || "[]");
    if (Array.isArray(saved)) return saved.map(normalizeDictionaryWord).filter(Boolean);
  } catch {
    // Broken dictionary cache should not block proofing.
  }
  return [];
}

function writeLocalPersonalDictionary(words = [...state.personalDictionary]) {
  localStorage.setItem(personalDictionaryKey(), JSON.stringify([...new Set(words.map(normalizeDictionaryWord).filter(Boolean))].sort()));
}

function readPalette() {
  try {
    const saved = JSON.parse(localStorage.getItem(paletteKey()) || "null");
    if (Array.isArray(saved?.text) && Array.isArray(saved?.highlight)) {
      return {
        text: [...DEFAULT_PALETTE.text].map((color, index) => saved.text[index] || color),
        highlight: [...DEFAULT_PALETTE.highlight].map((color, index) => saved.highlight[index] || color)
      };
    }
  } catch {
    // Ignore broken palette cache.
  }
  return structuredClone(DEFAULT_PALETTE);
}

function savePalette(palette) {
  localStorage.setItem(paletteKey(), JSON.stringify(palette));
}

function applyPalette() {
  const palette = readPalette();
  document.querySelectorAll(".format-toolbar").forEach(toolbar => {
    toolbar.querySelectorAll(".color-swatch").forEach((button, index) => {
      const color = palette.text[index] || DEFAULT_PALETTE.text[index] || "#2b2526";
      button.dataset.value = color;
      button.style.backgroundColor = color;
    });
    toolbar.querySelectorAll(".highlight-swatch").forEach((button, index) => {
      const color = palette.highlight[index] || DEFAULT_PALETTE.highlight[index] || "#fff0a8";
      button.dataset.value = color;
      button.style.backgroundColor = color;
    });
  });
}

function customizeSwatch(button) {
  const isHighlight = button.classList.contains("highlight-swatch");
  const groupKey = isHighlight ? "highlight" : "text";
  const swatches = [...button.closest(".format-group").querySelectorAll(isHighlight ? ".highlight-swatch" : ".color-swatch")];
  const index = swatches.indexOf(button);
  if (index < 0) return;
  const input = document.createElement("input");
  input.type = "color";
  input.value = button.dataset.value || (isHighlight ? "#fff0a8" : "#2b2526");
  input.addEventListener("input", () => {
    const palette = readPalette();
    palette[groupKey][index] = input.value;
    savePalette(palette);
    applyPalette();
  });
  input.click();
}

function scheduleEditorProofing(editor) {
  window.clearTimeout(state.editorUpdateTimers.get(editor));
  state.editorUpdateTimers.set(editor, window.setTimeout(() => {
    updateProofing(editor, { fallback: false });
  }, 120));
}

async function loadTiptapModules() {
  const {
    Editor,
    Extension,
    StarterKit,
    Underline,
    TextStyle,
    Color,
    Highlight,
    Placeholder,
    Node
  } = await import(TIPTAP_BUNDLE_URL);
  return { Editor, Extension, StarterKit, Underline, TextStyle, Color, Highlight, Placeholder, Node };
}

async function initTiptapEditors() {
  if (state.tiptapReady) return;
  const editorElements = [els.templateTextEditor, els.reportTextEditor].filter(Boolean);
  const restoreFallbackEditor = (element, initialContent = "") => {
    if (!element || element.__pawplateEditor) return;
    element.classList.remove("tiptap-host");
    element.setAttribute("contenteditable", "true");
    element.setAttribute("spellcheck", "true");
    element.setAttribute("lang", "en-US");
    if (!element.innerHTML && initialContent) element.innerHTML = initialContent;
  };
  try {
    const {
      Editor,
      Extension,
      StarterKit,
      Underline,
      TextStyle,
      Color,
      Highlight,
      Placeholder
    } = await loadTiptapModules();
    const TabSpaces = Extension.create({
      name: "tabSpaces",
      addKeyboardShortcuts() {
        return {
          Tab: () => {
            this.editor.commands.insertContent("    ");
            return true;
          },
          "Shift-Tab": () => {
            this.editor.commands.insertContent("    ");
            return true;
          }
        };
      }
    });
    editorElements.forEach(element => {
      if (!element || element.__pawplateEditor) return;
      const placeholder = element.dataset.placeholder || "";
      const initialContent = element.innerHTML || "";
      try {
        element.removeAttribute("contenteditable");
        element.classList.add("tiptap-host");
        const editor = new Editor({
          element,
          content: initialContent,
          extensions: [
            StarterKit.configure({
              history: true,
              bulletList: false,
              orderedList: false,
              listItem: false,
              heading: false,
              blockquote: false,
              codeBlock: false
            }),
            Underline,
            TextStyle,
            Color,
            Highlight.configure({ multicolor: true }),
            Placeholder.configure({ placeholder }),
            TabSpaces
          ],
          editorProps: {
            attributes: {
              class: "pawplate-prosemirror",
              spellcheck: "true",
              lang: "en-US",
              autocapitalize: "sentences"
            }
          },
          parseOptions: { preserveWhitespace: "full" },
          onUpdate: () => {
            scheduleEditorProofing(element);
            updateShorthandPalette(element);
            if (element === els.reportTextEditor) {
              scheduleReportAutosave();
              scheduleRefineRender();
            }
          },
          onFocus: () => clearProofingFallback(element),
          onBlur: () => {
            closeShorthandPalette();
            updateProofing(element);
          }
        });
        element.__pawplateEditor = editor;
      } catch (error) {
        restoreFallbackEditor(element, initialContent);
        console.warn("TipTap editor could not start; using the editable fallback.", error);
      }
    });
    state.tiptapReady = editorElements.every(element => Boolean(element.__pawplateEditor));
  } catch (error) {
    editorElements.forEach(element => restoreFallbackEditor(element));
    console.warn("TipTap unavailable; using the fallback editor.", error);
  }
}

function authHeaders(extra = {}) {
  return {
    ...extra,
    ...(state.auth?.token ? { Authorization: state.auth.token } : {})
  };
}

function authTokenExpiresAt(token = state.auth?.token) {
  try {
    const encoded = String(token || "").split(".")[1];
    if (!encoded) return 0;
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded));
    return Number(payload.exp || 0) * 1000;
  } catch {
    return 0;
  }
}

function sessionNeedsRefresh(force = false) {
  if (force) return true;
  const expiresAt = authTokenExpiresAt();
  if (!expiresAt || expiresAt <= Date.now() + AUTH_REFRESH_LEEWAY_MS) return true;
  return Date.now() - state.lastAuthRefreshAt >= AUTH_REFRESH_INTERVAL_MS;
}

// Marker for failures worth retrying: timeouts and low-level network errors.
// Most HTTP error statuses are NOT retryable (the server answered); the
// transient ones proxies return on flaky links are in RETRYABLE_STATUSES.
const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

class NetworkError extends Error {
  constructor(message = "Network request failed.", options = {}) {
    super(message, options);
    this.name = "NetworkError";
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// fetch() with no timeout can hang for minutes on a half-dead connection,
// which is the main "junky" feeling on unstable internet. Bound every
// request with an AbortController so failures surface fast instead.
async function fetchWithTimeout(url, options = {}, timeoutMs = READ_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    // Read the body before the timer is cleared. On spotty wifi the headers
    // can arrive and the body then stall forever; an unbounded body read
    // inside the shared auth refresh froze every later request until the
    // user signed out and back in.
    const body = NULL_BODY_STATUSES.has(response.status) ? null : await response.arrayBuffer();
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new NetworkError(`Request timed out after ${Math.round(timeoutMs / 1000)}s. Check your connection and try again.`, { cause: error });
    }
    throw new NetworkError("PawPlate could not reach the server. Check your connection and try again.", { cause: error });
  } finally {
    clearTimeout(timer);
  }
}

// Retry idempotent requests (reads, auth refresh) with exponential backoff so
// single-packet blips self-heal instead of failing the whole view load.
// Mutations must NOT use this: a retry after an ambiguous failure could
// create duplicate records.
async function fetchWithRetry(url, options = {}, { timeoutMs = READ_TIMEOUT_MS, retries = READ_MAX_RETRIES } = {}) {
  let attempt = 0;
  for (;;) {
    try {
      const response = await fetchWithTimeout(url, options, timeoutMs);
      if (!RETRYABLE_STATUSES.has(response.status) || attempt >= retries) return response;
      attempt += 1;
      await sleep(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
    } catch (error) {
      if (!(error instanceof NetworkError) || attempt >= retries) throw error;
      attempt += 1;
      await sleep(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }
}

async function refreshAuthSession(options = {}) {
  if (!state.auth?.token) throw new AuthSessionError("Sign in to continue.");
  if (!sessionNeedsRefresh(Boolean(options.force))) return state.auth;
  if (state.authRefreshPromise) return state.authRefreshPromise;

  state.authRefreshPromise = (async () => {
    let response;
    try {
      // Auth refresh is idempotent (old tokens stay valid), so it is safe to retry.
      response = await fetchWithRetry(`${API}/users/auth-refresh`, {
        method: "POST",
        headers: authHeaders()
      });
    } catch (error) {
      if (error instanceof NetworkError) throw error;
      throw new NetworkError("PawPlate could not reach the server. Your local draft is safe.", { cause: error });
    }

    if (response.status === 401 || response.status === 403) {
      const error = new AuthSessionError();
      logout(error.message);
      throw error;
    }
    if (RETRYABLE_STATUSES.has(response.status)) {
      throw new NetworkError("PawPlate could not reach the server. Your local draft is safe.");
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      // The server answered but would not issue a new token (seen as a 400
      // after a hard refresh). The saved token still works until it expires,
      // so keep using it instead of blocking the whole workspace, and try the
      // refresh again at the normal interval.
      const expiresAt = authTokenExpiresAt();
      if (expiresAt > Date.now()) {
        console.warn(`Session refresh refused (${response.status}); using the current token.`, detail);
        state.lastAuthRefreshAt = Date.now();
        return state.auth;
      }
      console.error(`Session refresh refused (${response.status}).`, detail);
      throw new Error("PawPlate could not verify your session. Please try again.");
    }

    const auth = await response.json();
    if (!auth?.token || !auth?.record) {
      const error = new AuthSessionError();
      logout(error.message);
      throw error;
    }
    setAuth({ token: auth.token, user: auth.record });
    state.lastAuthRefreshAt = Date.now();
    return state.auth;
  })();

  try {
    return await state.authRefreshPromise;
  } finally {
    state.authRefreshPromise = null;
  }
}

async function authenticatedFetch(url, options = {}) {
  await refreshAuthSession();
  const { timeoutMs: explicitTimeout, retries: explicitRetries, ...fetchOptions } = options;
  const method = String(fetchOptions.method || "GET").toUpperCase();
  // Reads retry with backoff (idempotent); mutations get a timeout only so a
  // blind retry can never duplicate a create/update/delete.
  const timeoutMs = explicitTimeout
    ?? (method === "GET" || method === "HEAD" ? READ_TIMEOUT_MS : MUTATION_TIMEOUT_MS);
  const send = () => {
    const sendOptions = { ...fetchOptions, headers: authHeaders(fetchOptions.headers || {}) };
    if (method === "GET" || method === "HEAD") {
      return fetchWithRetry(url, sendOptions, {
        timeoutMs,
        retries: explicitRetries ?? READ_MAX_RETRIES
      });
    }
    return fetchWithTimeout(url, sendOptions, timeoutMs);
  };
  let response;
  try {
    response = await send();
  } catch (error) {
    if (error instanceof NetworkError) throw error;
    throw new NetworkError("PawPlate could not reach the server. Check your connection and try again.", { cause: error });
  }
  if (response.status === 401 || response.status === 403) {
    await refreshAuthSession({ force: true });
    response = await send();
  }
  return response;
}

async function login(identity, password) {
  let response;
  try {
    response = await fetchWithTimeout(`${API}/users/auth-with-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identity, password })
    }, MUTATION_TIMEOUT_MS);
  } catch (error) {
    if (error instanceof NetworkError) throw error;
    throw new NetworkError("Sign in could not reach the server. Check your connection and try again.", { cause: error });
  }
  if (!response.ok) throw new Error("Sign in failed. Check the email and password.");
  const auth = await response.json();
  setAuth({ token: auth.token, user: auth.record });
  state.lastAuthRefreshAt = Date.now();
  await loadApp();
}

function logout(message = "") {
  setAuth(null);
  state.authRefreshPromise = null;
  state.lastAuthRefreshAt = 0;
  state.oldReports = [];
  state.templates = [];
  state.templatesOfflineAt = "";
  state.guidelines = [];
  state.writerGuidelines = [];
  state.workLogReports = [];
  state.worklogStats = [];
  state.worklogStatsLoaded = false;
  resetWorklogSearchIndex();
  state.selectedOldReport = null;
  state.selectedTemplate = null;
  state.templateOrder = [];
  state.templateOrderSettingsId = "";
  state.selectedGuideline = null;
  state.selectedWriterGuideline = null;
  state.writerOld = { ...state.writerOld, reports: [], error: "", selectedId: "", loaded: false };
  closeWriterOldReport();
  state.loadedSettingKeys = new Set();
  state.startupPending = false;
  window.clearTimeout(state.startupRetryTimer);
  state.startupRetryTimer = 0;
  state.startupRetryAttempt = 0;
  state.failedWorkspaceLoads = [];
  window.clearTimeout(state.workspaceRetryTimer);
  state.workspaceRetryTimer = 0;
  state.workspaceRetryAttempt = 0;
  window.clearTimeout(state.featureUsageSaveTimer);
  state.featureUsageSettingsId = "";
  state.featureUsage = emptyFeatureUsage();
  state.featureUsageLoaded = false;
  state.featureUsageLoadPromise = null;
  state.featureUsageSaveTimer = 0;
  state.featureUsageSavePromise = null;
  state.featureUsageDirty = false;
  window.clearTimeout(state.reportNotesSaveTimer);
  state.reportNotesSettingsId = "";
  state.reportNotes = emptyReportNotes();
  state.reportNotesLoaded = false;
  state.reportNotesLoadPromise = null;
  state.reportNotesSaveTimer = 0;
  state.reportNotesSavePromise = null;
  state.reportNotesDirty = false;
  state.reportNotePopoverOpen = false;
  window.clearTimeout(state.personalNotesSaveTimer);
  state.personalNotesSettingsId = "";
  state.personalNotes = emptyPersonalNotes();
  state.personalNotesLoaded = false;
  state.personalNotesLoadPromise = null;
  state.personalNotesSaveTimer = 0;
  state.personalNotesSavePromise = null;
  state.personalNotesDirty = false;
  state.personalNotesEditPending = false;
  state.personalNotesResizeObserver?.disconnect();
  state.personalNotesResizeObserver = null;
  window.clearTimeout(state.personalNotesResizeTrackTimer);
  state.personalNotesResizeTrackTimer = 0;
  state.personalNoteImageTargetId = "";
  state.personalNotePasteTargetId = "";
  state.alwaysNotesOpen = false;
  state.followUps = [];
  state.followUpsLoaded = false;
  state.followUpsLoadPromise = null;
  state.followUpsLoadedAt = 0;
  state.followUpsNotifiedDay = "";
  state.draftFollowUpIds = [];
  setFollowUpsOpen(false);
  closeFollowUpComposer();
  renderFollowUps();
  els.alwaysNotesPopover.classList.add("hidden");
  els.reportNotePopover.classList.add("hidden");
  els.alwaysNotesBtn.setAttribute("aria-expanded", "false");
  els.quickReportNoteBtn.setAttribute("aria-expanded", "false");
  setPersonalNotesStatus("");
  setReportNotesStatus("");
  renderPersonalNotes();
  window.clearTimeout(state.reportAutosaveTimer);
  state.reportAutosaveTimer = 0;
  state.reportAutosaveDirty = false;
  state.reportAutosaveSaving = false;
  state.reportAutosaveEpoch += 1;
  state.workingDraftId = "";
  state.workingDraftChecked = false;
  state.pendingWorkingDraft = null;
  if (els.draftRecoveryDialog.open) els.draftRecoveryDialog.close();
  state.guidelineFileToken = "";
  state.guidelineFileTokenExpiresAt = 0;
  resetGuidelineDraft();
  resetReportDraft();
  setPrior(null, { autosave: false });
  clearRefine();
  state.priorSaved.clear();
  setReportAutosaveStatus();
  els.loginPasswordInput.value = "";
  els.loginError.textContent = message;
  els.loginEmailInput.focus();
}

function highlight(value, query) {
  const escaped = escapeHtml(value);
  const terms = String(query || "").trim().split(/\s+/).filter(Boolean).map(escapeRegex);
  if (!terms.length) return escaped;
  return escaped.replace(new RegExp(`(${terms.join("|")})`, "gi"), "<mark>$1</mark>");
}

function snippet(text, query) {
  const clean = plainText(text).replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const terms = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return clean.slice(0, 210);
  const lowered = clean.toLowerCase();
  let index = -1;
  let matchedLength = 0;
  for (const term of terms) {
    const at = lowered.indexOf(term);
    if (at >= 0 && (index < 0 || at < index)) {
      index = at;
      matchedLength = term.length;
    }
  }
  const start = Math.max(0, index < 0 ? 0 : index - 80);
  const end = Math.min(clean.length, (index < 0 ? 0 : index) + matchedLength + 150);
  return `${start ? "... " : ""}${clean.slice(start, end)}${end < clean.length ? " ..." : ""}`;
}

async function pbList(collection, params = {}) {
  const response = await authenticatedFetch(`${API}/${collection}/records?${new URLSearchParams(params)}`);
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

async function pbCreate(collection, data) {
  const response = await authenticatedFetch(`${API}/${collection}/records`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

// Creating a user_settings record before its load succeeded could duplicate
// an existing record for the same owner/key, so refuse until it has loaded.
function assertSettingLoaded(key) {
  if (!state.loadedSettingKeys.has(key)) {
    throw new Error("Your saved settings have not loaded yet. Check the connection and try again.");
  }
}

async function pbUpdate(collection, id, data) {
  const response = await authenticatedFetch(`${API}/${collection}/records/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

async function pbDelete(collection, id) {
  const response = await authenticatedFetch(`${API}/${collection}/records/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error(await response.text());
}

function emptyFeatureUsage() {
  return { version: 1, features: {} };
}

function normalizeFeatureUsage(value) {
  const normalized = emptyFeatureUsage();
  Object.entries(value?.features || {}).forEach(([feature, entry]) => {
    if (!TRACKED_FEATURES.has(feature) || !entry || typeof entry !== "object") return;
    const daily = Object.fromEntries(Object.entries(entry.daily || {})
      .filter(([day, count]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Number(count)))
      .sort(([left], [right]) => left.localeCompare(right))
      .slice(-FEATURE_USAGE_DAYS)
      .map(([day, count]) => [day, Math.max(0, Number(count))]));
    normalized.features[feature] = {
      count: Math.max(0, Number(entry.count) || 0),
      lastUsedAt: typeof entry.lastUsedAt === "string" ? entry.lastUsedAt : "",
      daily
    };
  });
  return normalized;
}

async function loadFeatureUsage() {
  if (state.featureUsageLoaded) return state.featureUsage;
  if (state.featureUsageLoadPromise) return state.featureUsageLoadPromise;
  const owner = state.auth?.user?.id || "";
  if (!owner) return state.featureUsage;
  const generation = state.authGeneration;
  const loadPromise = (async () => {
    try {
      const filter = `owner="${owner}" && key="${FEATURE_USAGE_SETTINGS_KEY}"`;
      const data = await pbList("user_settings", { perPage: 1, filter, fields: "id,value" });
      if (generation !== state.authGeneration) return state.featureUsage;
      const record = data.items?.[0];
      state.featureUsageSettingsId = record?.id || "";
      state.featureUsage = normalizeFeatureUsage(record?.value);
      state.loadedSettingKeys.add(FEATURE_USAGE_SETTINGS_KEY);
      state.featureUsageLoaded = true;
    } catch (error) {
      console.warn("Feature usage sync unavailable.", error);
    } finally {
      if (state.featureUsageLoadPromise === loadPromise) state.featureUsageLoadPromise = null;
    }
    return state.featureUsage;
  })();
  state.featureUsageLoadPromise = loadPromise;
  return loadPromise;
}

function scheduleFeatureUsageSave(delay = 1200) {
  window.clearTimeout(state.featureUsageSaveTimer);
  state.featureUsageSaveTimer = window.setTimeout(() => {
    saveFeatureUsage().catch(error => console.warn("Feature usage could not be saved.", error));
  }, delay);
}

async function saveFeatureUsage() {
  window.clearTimeout(state.featureUsageSaveTimer);
  state.featureUsageSaveTimer = 0;
  if (!state.auth?.user?.id || !state.featureUsageDirty) return;
  if (state.featureUsageSavePromise) return state.featureUsageSavePromise;
  const owner = state.auth.user.id;
  const savePromise = (async () => {
    while (state.featureUsageDirty && state.auth?.user?.id === owner) {
      state.featureUsageDirty = false;
      const value = structuredClone(state.featureUsage);
      try {
        if (state.featureUsageSettingsId) {
          await pbUpdate("user_settings", state.featureUsageSettingsId, { value });
        } else {
          assertSettingLoaded(FEATURE_USAGE_SETTINGS_KEY);
          const created = await pbCreate("user_settings", {
            owner,
            key: FEATURE_USAGE_SETTINGS_KEY,
            value
          });
          state.featureUsageSettingsId = created.id;
        }
      } catch (error) {
        if (state.auth?.user?.id === owner) state.featureUsageDirty = true;
        throw error;
      }
    }
  })();
  state.featureUsageSavePromise = savePromise;
  try {
    await savePromise;
  } finally {
    if (state.featureUsageSavePromise === savePromise) state.featureUsageSavePromise = null;
  }
}

async function trackFeature(feature) {
  if (!TRACKED_FEATURES.has(feature) || !state.auth?.user?.id) return;
  await loadFeatureUsage();
  if (!state.auth?.user?.id) return;
  const now = new Date().toISOString();
  const day = now.slice(0, 10);
  const current = state.featureUsage.features[feature] || { count: 0, lastUsedAt: "", daily: {} };
  const daily = { ...(current.daily || {}), [day]: (Number(current.daily?.[day]) || 0) + 1 };
  current.count = (Number(current.count) || 0) + 1;
  current.lastUsedAt = now;
  current.daily = Object.fromEntries(Object.entries(daily).sort(([left], [right]) => left.localeCompare(right)).slice(-FEATURE_USAGE_DAYS));
  state.featureUsage.features[feature] = current;
  state.featureUsageDirty = true;
  scheduleFeatureUsageSave();
}

function emptyReportNotes() {
  return { version: 1, notes: {} };
}

function normalizeReportNotes(value) {
  const entries = Object.entries(value?.notes || {})
    .map(([reportId, note]) => {
      const text = String(note?.text || "").replace(/\r/g, "").slice(0, 10000);
      if (!reportId || !text.trim()) return null;
      return [reportId, {
        text,
        updatedAt: typeof note?.updatedAt === "string" ? note.updatedAt : ""
      }];
    })
    .filter(Boolean)
    .sort((left, right) => right[1].updatedAt.localeCompare(left[1].updatedAt))
    .slice(0, REPORT_NOTES_LIMIT);
  return { version: 1, notes: Object.fromEntries(entries) };
}

function reportNoteText(reportId) {
  return state.reportNotes.notes?.[reportId]?.text || "";
}

function setReportNotesStatus(message) {
  els.reportNoteStatus.textContent = message;
}

async function loadReportNotes() {
  if (state.reportNotesLoaded) return state.reportNotes;
  if (state.reportNotesLoadPromise) return state.reportNotesLoadPromise;
  const owner = state.auth?.user?.id || "";
  if (!owner) return state.reportNotes;
  const generation = state.authGeneration;
  const loadPromise = (async () => {
    try {
      const filter = `owner="${owner}" && key="${REPORT_NOTES_SETTINGS_KEY}"`;
      const data = await pbList("user_settings", { perPage: 1, filter, fields: "id,value" });
      if (generation !== state.authGeneration) return state.reportNotes;
      const record = data.items?.[0];
      state.reportNotesSettingsId = record?.id || "";
      state.reportNotes = normalizeReportNotes(record?.value);
      state.loadedSettingKeys.add(REPORT_NOTES_SETTINGS_KEY);
      state.reportNotesLoaded = true;
    } catch (error) {
      console.warn("Report notes sync unavailable.", error);
    } finally {
      if (state.reportNotesLoadPromise === loadPromise) state.reportNotesLoadPromise = null;
    }
    return state.reportNotes;
  })();
  state.reportNotesLoadPromise = loadPromise;
  return loadPromise;
}

function scheduleReportNotesSave(delay = 650) {
  window.clearTimeout(state.reportNotesSaveTimer);
  setReportNotesStatus("Saving...");
  state.reportNotesSaveTimer = window.setTimeout(() => {
    saveReportNotes().catch(error => {
      setReportNotesStatus("Not saved");
      console.warn("Report notes could not be saved.", error);
    });
  }, delay);
}

async function saveReportNotes() {
  window.clearTimeout(state.reportNotesSaveTimer);
  state.reportNotesSaveTimer = 0;
  if (!state.auth?.user?.id || !state.reportNotesDirty) return;
  if (state.reportNotesSavePromise) return state.reportNotesSavePromise;
  const owner = state.auth.user.id;
  const savePromise = (async () => {
    while (state.reportNotesDirty && state.auth?.user?.id === owner) {
      state.reportNotesDirty = false;
      const value = normalizeReportNotes(structuredClone(state.reportNotes));
      try {
        if (state.reportNotesSettingsId) {
          await pbUpdate("user_settings", state.reportNotesSettingsId, { value });
        } else {
          assertSettingLoaded(REPORT_NOTES_SETTINGS_KEY);
          const created = await pbCreate("user_settings", {
            owner,
            key: REPORT_NOTES_SETTINGS_KEY,
            value
          });
          state.reportNotesSettingsId = created.id;
        }
      } catch (error) {
        if (state.auth?.user?.id === owner) state.reportNotesDirty = true;
        throw error;
      }
    }
    setReportNotesStatus("Saved");
    trackFeature("report_note.save");
  })();
  state.reportNotesSavePromise = savePromise;
  try {
    await savePromise;
  } finally {
    if (state.reportNotesSavePromise === savePromise) state.reportNotesSavePromise = null;
  }
}

function setReportNote(reportId, value) {
  if (!reportId) return;
  const text = String(value || "").replace(/\r/g, "").slice(0, 10000);
  if (text.trim()) {
    state.reportNotes.notes[reportId] = { text, updatedAt: new Date().toISOString() };
  } else {
    delete state.reportNotes.notes[reportId];
  }
  state.reportNotesDirty = true;
  scheduleReportNotesSave();
  updateReportNoteButton();
}

function removeReportNote(reportId) {
  if (!state.reportNotes.notes?.[reportId]) return;
  delete state.reportNotes.notes[reportId];
  state.reportNotesDirty = true;
  scheduleReportNotesSave(0);
}

// Follow-ups: personal reminders to recheck a case (e.g. pathology) on a
// date. Each one is its own user_settings record (FOLLOW_UP_KEY_PREFIX + id)
// so two saves never overwrite each other. Once its date arrives a follow-up
// counts as unread on the bell until it is opened or marked read.
function newFollowUpId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeFollowUp(record) {
  const value = record?.value || {};
  const id = String(record?.key || "").slice(FOLLOW_UP_KEY_PREFIX.length);
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(value.dueDate) ? value.dueDate : "";
  if (!id || !dueDate) return null;
  const text = (field, max) => String(value[field] || "").slice(0, max);
  return {
    id,
    settingsId: record.id || "",
    reportId: text("reportId", 40),
    title: text("title", 300),
    hn: text("hn", 300),
    modality: text("modality", 60),
    note: text("note", 500),
    dueDate,
    createdAt: text("createdAt", 40),
    readAt: text("readAt", 40),
    doneAt: text("doneAt", 40)
  };
}

function followUpValue(item) {
  return {
    version: 1,
    reportId: item.reportId,
    title: item.title,
    hn: item.hn,
    modality: item.modality,
    note: item.note,
    dueDate: item.dueDate,
    createdAt: item.createdAt,
    readAt: item.readAt,
    doneAt: item.doneAt
  };
}

function dateFromKey(key) {
  return new Date(`${key}T12:00:00`);
}

function addDaysKey(days, from = new Date()) {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

function addMonthsKey(months, from = new Date()) {
  const lastDay = new Date(from.getFullYear(), from.getMonth() + months + 1, 0).getDate();
  return dateKey(new Date(from.getFullYear(), from.getMonth() + months, Math.min(from.getDate(), lastDay)));
}

function followUpDateLabel(key, { weekday = true } = {}) {
  const date = dateFromKey(key);
  const options = { ...(weekday ? { weekday: "short" } : {}), day: "numeric", month: "short" };
  if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  return date.toLocaleDateString("en-GB", options);
}

function isFollowUpDue(item, today = dateKey(new Date())) {
  return !item.doneAt && item.dueDate <= today;
}

function isFollowUpUnread(item, today = dateKey(new Date())) {
  return isFollowUpDue(item, today) && !item.readAt;
}

function followUpWhenLabel(item, today) {
  if (item.doneAt) {
    const done = new Date(item.doneAt);
    return Number.isNaN(done.getTime()) ? "Done" : `Done ${followUpDateLabel(dateKey(done))}`;
  }
  const days = Math.round((dateFromKey(item.dueDate) - dateFromKey(today)) / 86400000);
  if (days === 0) return "Due today";
  if (days === -1) return "Due yesterday";
  if (days < 0) return `Due ${-days} days ago`;
  if (days === 1) return "Tomorrow";
  if (days < 7) return `In ${days} days`;
  return followUpDateLabel(item.dueDate);
}

// Inbox pill text: overdue items say how late they are, so they read apart from upcoming ones.
function followUpInboxWhen(item, today) {
  if (!item.doneAt && item.dueDate < today) {
    const days = Math.round((dateFromKey(today) - dateFromKey(item.dueDate)) / 86400000);
    return days === 1 ? "Overdue 1 day" : `Overdue ${days} days`;
  }
  return followUpWhenLabel(item, today);
}

function followUpReport(item) {
  if (!item.reportId) return null;
  if (state.selectedWorklogReport?.id === item.reportId) return state.selectedWorklogReport;
  return findWorklogReport(item.reportId);
}

function followUpTitle(item) {
  return followUpReport(item)?.title || item.title || "Untitled report";
}

function followUpHn(item) {
  return followUpReport(item)?.note || item.hn || "";
}

function openFollowUpFor(match) {
  return state.followUps
    .filter(item => !item.doneAt && match(item))
    .sort((left, right) => left.dueDate.localeCompare(right.dueDate))[0] || null;
}

function openFollowUpsByReport() {
  const byReport = new Map();
  state.followUps.forEach(item => {
    if (item.doneAt || !item.reportId) return;
    const current = byReport.get(item.reportId);
    if (!current || item.dueDate < current.dueDate) byReport.set(item.reportId, item);
  });
  return byReport;
}

async function loadFollowUps({ force = false } = {}) {
  if (state.followUpsLoaded && !force) return state.followUps;
  if (state.followUpsLoadPromise) return state.followUpsLoadPromise;
  const owner = state.auth?.user?.id || "";
  if (!owner) return state.followUps;
  const generation = state.authGeneration;
  const loadPromise = (async () => {
    try {
      const records = [];
      for (let page = 1; page < 20; page += 1) {
        const data = await pbList("user_settings", {
          page,
          perPage: 500,
          filter: `owner="${owner}" && key~"${FOLLOW_UP_KEY_PREFIX}%"`,
          fields: "id,key,value"
        });
        records.push(...(data.items || []));
        if (page >= (data.totalPages || 1)) break;
      }
      // A save finishing during the reload would be undone by older data.
      if (generation !== state.authGeneration || state.followUpSaves > 0) return state.followUps;
      state.followUps = records.map(normalizeFollowUp).filter(Boolean);
      state.followUpsLoaded = true;
      state.followUpsLoadedAt = Date.now();
      state.loadedSettingKeys.add(FOLLOW_UP_KEY_PREFIX);
      renderFollowUps();
      notifyDueFollowUps();
    } catch (error) {
      console.warn("Follow-ups unavailable.", error);
    } finally {
      if (state.followUpsLoadPromise === loadPromise) state.followUpsLoadPromise = null;
    }
    return state.followUps;
  })();
  state.followUpsLoadPromise = loadPromise;
  return loadPromise;
}

async function saveFollowUp(item) {
  const owner = state.auth?.user?.id || "";
  if (!owner) throw new Error("Sign in again to save follow-ups.");
  state.followUpSaves += 1;
  try {
    if (item.settingsId) {
      await pbUpdate("user_settings", item.settingsId, { value: followUpValue(item) });
    } else {
      const created = await pbCreate("user_settings", {
        owner,
        key: `${FOLLOW_UP_KEY_PREFIX}${item.id}`,
        value: followUpValue(item)
      });
      item.settingsId = created.id;
    }
  } finally {
    state.followUpSaves -= 1;
  }
}

// Applies a change right away and puts it back if the save fails.
async function updateFollowUp(id, changes) {
  const item = state.followUps.find(entry => entry.id === id);
  if (!item) return false;
  const previous = { ...item };
  Object.assign(item, changes);
  renderFollowUps();
  try {
    await saveFollowUp(item);
    return true;
  } catch (error) {
    Object.assign(item, previous);
    renderFollowUps();
    throw error;
  }
}

async function deleteFollowUp(id) {
  const item = state.followUps.find(entry => entry.id === id);
  if (!item) return;
  if (item.settingsId) await pbDelete("user_settings", item.settingsId);
  state.followUps = state.followUps.filter(entry => entry.id !== id);
  state.draftFollowUpIds = state.draftFollowUpIds.filter(entryId => entryId !== id);
  renderFollowUps();
}

function notifyDueFollowUps() {
  const today = dateKey(new Date());
  if (state.followUpsNotifiedDay === today || !state.auth?.token) return;
  const unread = state.followUps.filter(item => isFollowUpUnread(item, today));
  if (!unread.length) return;
  state.followUpsNotifiedDay = today;
  const names = unread.slice(0, 2).map(followUpTitle).join(", ");
  showToast(
    unread.length === 1 ? "1 follow-up is due" : `${unread.length} follow-ups are due`,
    `${names}${unread.length > 2 ? ", ..." : ""}`,
    "info",
    { actions: [{ label: "Show", run: () => setFollowUpsOpen(true) }], duration: 9000 }
  );
}

function followUpItemHtml(item, today) {
  const due = isFollowUpDue(item, today);
  const unread = isFollowUpUnread(item, today);
  const overdue = due && item.dueDate < today;
  const hn = followUpHn(item);
  const quickNote = item.reportId ? reportNoteText(item.reportId) : "";
  const dot = due
    ? `<button class="follow-up-dot" type="button" data-follow-up-action="toggle-read" aria-label="${unread ? "Mark as read" : "Mark as unread"}" title="${unread ? "Mark as read" : "Mark as unread"}"></button>`
    : '<span class="follow-up-dot" aria-hidden="true"></span>';
  const actions = item.doneAt
    ? `<button type="button" data-follow-up-action="reopen">Reopen</button>
       <button type="button" data-follow-up-action="delete">Delete</button>`
    : `<button type="button" data-follow-up-action="done" title="Checked, remove from the list">Done</button>
       <button type="button" data-follow-up-action="snooze" title="Remind me again in a week">+1 week</button>
       <button type="button" data-follow-up-action="edit">Edit</button>`;
  return `
    <div class="follow-up-item${unread ? " unread" : ""}${due ? " due" : ""}${item.doneAt ? " done" : ""}" data-follow-up-id="${escapeHtml(item.id)}">
      ${dot}
      <button class="follow-up-main" type="button" data-follow-up-action="open" title="${item.reportId ? "Open the report" : "Edit this follow-up"}">
        <span class="follow-up-title">${escapeHtml(followUpTitle(item))}${hn ? ` <span class="follow-up-hn copy-hn" data-copy-hn="${escapeHtml(hn)}" title="Click to copy HN">${escapeHtml(hn)}</span>` : ""}</span>
        ${item.note ? `<span class="follow-up-note">${escapeHtml(item.note)}</span>` : ""}
        ${quickNote ? `<span class="follow-up-quick-note" title="Quick note"><span class="note-dot" aria-hidden="true"></span>${escapeHtml(snippet(quickNote, ""))}</span>` : ""}
      </button>
      <span class="follow-up-when${overdue ? " overdue" : ""}">${escapeHtml(followUpInboxWhen(item, today))}</span>
      <div class="follow-up-actions">${actions}</div>
    </div>`;
}

function renderFollowUps() {
  const today = dateKey(new Date());
  state.followUpsToday = today;
  const open = state.followUps.filter(item => !item.doneAt);
  const due = open.filter(item => item.dueDate <= today).sort((left, right) => left.dueDate.localeCompare(right.dueDate));
  const upcoming = open.filter(item => item.dueDate > today).sort((left, right) => left.dueDate.localeCompare(right.dueDate));
  const done = state.followUps.filter(item => item.doneAt).sort((left, right) => right.doneAt.localeCompare(left.doneAt));
  const unreadCount = due.filter(item => !item.readAt).length;

  els.followUpBadge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
  els.followUpBadge.classList.toggle("hidden", !unreadCount);
  els.followUpBtn.classList.toggle("has-unread", unreadCount > 0);
  const bellLabel = unreadCount ? `Follow-ups, ${unreadCount} due` : "Follow-ups";
  els.followUpBtn.setAttribute("aria-label", bellLabel);
  els.followUpBtn.title = bellLabel;
  els.followUpSummary.textContent = open.length
    ? `${due.length} due · ${upcoming.length} upcoming`
    : "Nothing to check";
  els.markAllFollowUpsReadBtn.disabled = !unreadCount;
  updateFollowUpButtons();
  if (state.mode === "worklog" || state.mode === "interesting") refreshReportNoteLists();
  if (!state.followUpsOpen) return;

  if (!state.followUpsLoaded && !state.followUps.length) {
    els.followUpList.innerHTML = `<div class="empty">${state.followUpsLoadPromise ? "Loading follow-ups..." : "Follow-ups could not load. Check the connection; they will retry."}</div>`;
    return;
  }
  const section = (label, items) => items.length
    ? `<div class="follow-up-section is-${label.toLowerCase()}"><h4><span class="follow-up-section-label">${label}</span><span class="follow-up-count">${items.length}</span></h4>${items.map(item => followUpItemHtml(item, today)).join("")}</div>`
    : "";
  const doneToggle = done.length
    ? `<button class="follow-up-done-toggle quiet-button" type="button" data-follow-up-action="toggle-done">${state.followUpsShowDone ? "Hide done" : `Show done (${done.length})`}</button>`
    : "";
  const empty = open.length
    ? ""
    : `<div class="empty">No follow-ups to check. Press “Follow up” on a report in Report Writer or Work Log, and it will show up here on the date you pick.</div>`;
  els.followUpList.innerHTML = [
    empty,
    section("Due", due),
    section("Upcoming", upcoming),
    doneToggle,
    state.followUpsShowDone ? section("Done", done.slice(0, 50)) : ""
  ].join("");
}

function setFollowUpsOpen(open) {
  state.followUpsOpen = Boolean(open);
  els.followUpPopover.classList.toggle("hidden", !state.followUpsOpen);
  els.followUpBtn.setAttribute("aria-expanded", String(state.followUpsOpen));
  if (!state.followUpsOpen) return;
  setAlwaysNotesOpen(false);
  setShorthandOpen(false);
  renderFollowUps();
  trackFeature("follow_up.open_inbox");
  if (!state.followUpsLoaded || Date.now() - state.followUpsLoadedAt > 30000) {
    loadFollowUps({ force: true }).then(() => {
      if (state.followUpsOpen) renderFollowUps();
    });
  }
}

function writerFollowUp() {
  return openFollowUpFor(item => (
    (state.reportDraftId && item.reportId === state.reportDraftId)
    || state.draftFollowUpIds.includes(item.id)
  ));
}

function updateFollowUpButton(button, item) {
  button.classList.toggle("has-follow-up", Boolean(item));
  button.textContent = item ? `Follow-up · ${followUpDateLabel(item.dueDate, { weekday: false })}` : "Follow up";
  button.title = item ? "Edit the follow-up for this case" : "Remind me to check this case later";
}

function updateFollowUpButtons() {
  updateFollowUpButton(els.writerFollowUpBtn, writerFollowUp());
  const report = state.selectedWorklogReport;
  els.worklogFollowUpBtn.disabled = !report;
  const reportItem = report ? openFollowUpFor(item => item.reportId === report.id) : null;
  updateFollowUpButton(els.worklogFollowUpBtn, reportItem);
  // The Quick note popover shows the same follow-up, so a note and its
  // reminder can be read and changed in one place.
  els.reportNoteFollowUpText.textContent = reportItem
    ? `${followUpWhenLabel(reportItem, dateKey(new Date()))}${reportItem.note ? `: ${reportItem.note}` : ""}`
    : "No follow-up for this report";
  els.reportNoteFollowUpText.classList.toggle("due", Boolean(reportItem && isFollowUpDue(reportItem)));
  els.reportNoteFollowUpDoneBtn.classList.toggle("hidden", !reportItem);
  els.reportNoteFollowUpBtn.textContent = reportItem ? "Edit" : "Remind me later";
}

function positionFollowUpComposer(anchor) {
  const composer = els.followUpComposer;
  const rect = anchor.getBoundingClientRect();
  const width = composer.offsetWidth;
  const height = composer.offsetHeight;
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
  let top = rect.bottom + 6;
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);
  composer.style.left = `${left}px`;
  composer.style.top = `${top}px`;
}

function markFollowUpQuickDate() {
  const value = els.followUpDateInput.value;
  els.followUpQuickDates.querySelectorAll("button").forEach(button => {
    const target = button.dataset.followUpDays
      ? addDaysKey(Number(button.dataset.followUpDays))
      : addMonthsKey(Number(button.dataset.followUpMonths));
    button.classList.toggle("active", target === value);
  });
}

// context: { reportId, title, hn, modality, fromDraft } for a new follow-up.
function openFollowUpComposer({ item = null, context = null, anchor }) {
  state.followUpComposer = { itemId: item?.id || "", context: item ? null : context, anchor };
  const title = item ? followUpTitle(item) : (context.title || "Untitled report");
  const hn = item ? followUpHn(item) : context.hn;
  els.followUpComposerTitle.textContent = item ? "Edit follow-up" : "Follow up";
  els.followUpComposerContext.textContent = `${title}${hn ? ` · ${hn}` : ""}${!item && !context.reportId ? " (not saved yet)" : ""}`;
  els.followUpNoteInput.value = item ? item.note : "Check pathology";
  els.followUpDateInput.min = item && item.dueDate < dateKey(new Date()) ? item.dueDate : dateKey(new Date());
  els.followUpDateInput.value = item ? item.dueDate : addDaysKey(14);
  els.deleteFollowUpBtn.classList.toggle("hidden", !item);
  els.saveFollowUpBtn.textContent = item ? "Save" : "Save follow-up";
  markFollowUpQuickDate();
  els.followUpComposer.classList.remove("hidden");
  positionFollowUpComposer(anchor);
  anchor.setAttribute?.("aria-expanded", "true");
  window.setTimeout(() => {
    els.followUpNoteInput.focus();
    els.followUpNoteInput.select();
  }, 0);
}

function closeFollowUpComposer() {
  state.followUpComposer?.anchor?.setAttribute?.("aria-expanded", "false");
  state.followUpComposer = null;
  els.followUpComposer.classList.add("hidden");
}

async function submitFollowUpComposer() {
  const composer = state.followUpComposer;
  if (!composer) return false;
  const dueDate = els.followUpDateInput.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    showToast("Pick a date", "Choose when you want to be reminded.", "info");
    els.followUpDateInput.focus();
    return false;
  }
  const note = els.followUpNoteInput.value.trim().slice(0, 500);
  if (composer.itemId) {
    const item = state.followUps.find(entry => entry.id === composer.itemId);
    if (!item) {
      closeFollowUpComposer();
      return false;
    }
    await updateFollowUp(item.id, {
      note,
      dueDate,
      ...(dueDate !== item.dueDate ? { readAt: "" } : {})
    });
    closeFollowUpComposer();
    showToast("Follow-up updated", followUpWhenLabel({ dueDate }, dateKey(new Date())));
    return true;
  }
  const context = composer.context;
  const item = {
    id: newFollowUpId(),
    settingsId: "",
    reportId: context.reportId || "",
    title: (context.title || "").slice(0, 300),
    hn: (context.hn || "").slice(0, 300),
    modality: (context.modality || "").slice(0, 60),
    note,
    dueDate,
    createdAt: new Date().toISOString(),
    readAt: "",
    doneAt: ""
  };
  state.followUps.push(item);
  try {
    await saveFollowUp(item);
  } catch (error) {
    state.followUps = state.followUps.filter(entry => entry !== item);
    renderFollowUps();
    throw error;
  }
  // An unsaved report gets its link when it is saved (linkReportFollowUps).
  if (context.fromDraft && !item.reportId) {
    state.draftFollowUpIds.push(item.id);
    scheduleReportAutosave();
  }
  renderFollowUps();
  closeFollowUpComposer();
  trackFeature("follow_up.create");
  showToast("Follow-up saved", `The bell will remind you on ${followUpDateLabel(dueDate)}.`);
  return true;
}

function openWriterFollowUp() {
  const existing = writerFollowUp();
  if (existing) {
    openFollowUpComposer({ item: existing, anchor: els.writerFollowUpBtn });
    return;
  }
  const title = els.reportTitleInput.value.trim();
  const hn = els.reportNoteInput.value.trim();
  if (!state.reportDraftId && !title && !hn && !getEditorText(els.reportTextEditor)) {
    showToast("Nothing to follow up yet", "Start the report or add the HN first.", "info");
    return;
  }
  openFollowUpComposer({
    anchor: els.writerFollowUpBtn,
    context: {
      reportId: state.reportDraftId || "",
      title,
      hn,
      modality: els.reportModalityInput.value.trim(),
      fromDraft: !state.reportDraftId
    }
  });
}

// Right-click menu entry for a saved report row.
function followUpMenuAction(report, anchor) {
  const existing = openFollowUpFor(item => item.reportId === report.id);
  return {
    label: existing ? `Edit follow-up (${followUpDateLabel(existing.dueDate, { weekday: false })})` : "Add follow-up",
    run: () => openFollowUpComposer(existing
      ? { item: existing, anchor }
      : { anchor, context: { reportId: report.id, title: report.title || "", hn: report.note || "", modality: report.modality || "" } })
  };
}

function openWorklogFollowUp(anchor = els.worklogFollowUpBtn) {
  const report = state.selectedWorklogReport;
  if (!report) return;
  const existing = openFollowUpFor(item => item.reportId === report.id);
  if (existing) {
    openFollowUpComposer({ item: existing, anchor });
    return;
  }
  openFollowUpComposer({
    anchor,
    context: { reportId: report.id, title: report.title || "", hn: report.note || "", modality: report.modality || "" }
  });
}

// After a report save: link follow-ups made while it was a draft and keep
// the title/HN copies current (they are shown if the report is not loaded).
async function linkReportFollowUps(reportId, data) {
  if (!reportId) return;
  const draftIds = new Set(state.draftFollowUpIds);
  state.draftFollowUpIds = [];
  const saves = state.followUps
    .filter(item => draftIds.has(item.id) || item.reportId === reportId)
    .filter(item => item.reportId !== reportId || item.title !== data.title || item.hn !== data.note)
    .map(item => updateFollowUp(item.id, {
      reportId,
      title: data.title.slice(0, 300),
      hn: data.note.slice(0, 300),
      modality: data.modality.slice(0, 60)
    }).catch(error => console.warn("Follow-up could not be linked to the saved report.", error)));
  await Promise.all(saves);
}

async function openFollowUpReport(item) {
  if (!item.reportId) {
    openFollowUpComposer({ item, anchor: els.followUpBtn });
    return;
  }
  setFollowUpsOpen(false);
  showMode("worklog", { loadData: false });
  try {
    await loadWorkLog();
  } catch (error) {
    console.warn("Work Log could not load.", error);
  }
  let report = findWorklogReport(item.reportId);
  if (!report) {
    try {
      const data = await pbList("old_reports", {
        perPage: 1,
        filter: `id="${escapeFilter(item.reportId)}"`,
        fields: "id,title,modality,topic,bodyPart,keywords,report,sourceDate,created,updated,note,isInteresting,owner"
      });
      report = data.items?.[0] ? { ...data.items[0], openedFromFollowUp: true } : null;
    } catch (error) {
      console.warn("Follow-up report could not load.", error);
    }
  }
  if (!report) {
    showToast("Report not found", "It may have been deleted. The follow-up keeps its title and HN.", "error");
    return;
  }
  setReportNotePopoverOpen(false);
  state.selectedWorklogReport = report;
  renderWorkLog();
  renderInterestingCases();
  renderWorklogPreview();
  els.worklogList.querySelector(`[data-worklog-id="${CSS.escape(report.id)}"]`)?.scrollIntoView({ block: "nearest" });
  trackFeature("follow_up.open_report");
}

async function runFollowUpAction(id, action) {
  const item = state.followUps.find(entry => entry.id === id);
  if (action === "toggle-done") {
    state.followUpsShowDone = !state.followUpsShowDone;
    renderFollowUps();
    return;
  }
  if (!item) return;
  const now = new Date().toISOString();
  const today = dateKey(new Date());
  if (action === "open") {
    if (isFollowUpUnread(item, today)) updateFollowUp(id, { readAt: now }).catch(error => console.warn("Follow-up read state not saved.", error));
    await openFollowUpReport(item);
    return;
  }
  if (action === "toggle-read") {
    await updateFollowUp(id, { readAt: item.readAt ? "" : now });
    return;
  }
  if (action === "done") {
    await updateFollowUp(id, { doneAt: now, readAt: item.readAt || now });
    trackFeature("follow_up.done");
    showToast("Follow-up done", followUpTitle(item), "success", {
      actions: [{ label: "Undo", run: () => updateFollowUp(id, { doneAt: "" }).catch(error => showToast("Undo failed", friendlyErrorMessage(error) || "Please try again.", "error")) }],
      duration: 6000
    });
    return;
  }
  if (action === "snooze") {
    const dueDate = addDaysKey(7);
    await updateFollowUp(id, { dueDate, readAt: "" });
    trackFeature("follow_up.snooze");
    showToast("Snoozed", `Back on ${followUpDateLabel(dueDate)}.`);
    return;
  }
  if (action === "reopen") {
    await updateFollowUp(id, { doneAt: "", readAt: "" });
    return;
  }
  if (action === "edit") {
    const row = els.followUpList.querySelector(`[data-follow-up-id="${CSS.escape(id)}"]`);
    openFollowUpComposer({ item, anchor: row || els.followUpBtn });
    return;
  }
  if (action === "delete") {
    if (!confirm("Delete this follow-up?")) return;
    await deleteFollowUp(id);
  }
}

async function markAllFollowUpsRead() {
  const today = dateKey(new Date());
  const now = new Date().toISOString();
  const unread = state.followUps.filter(item => isFollowUpUnread(item, today));
  const results = await Promise.allSettled(unread.map(item => updateFollowUp(item.id, { readAt: now })));
  if (results.some(result => result.status === "rejected")) {
    showToast("Some follow-ups were not updated", "Check the connection and try again.", "error");
  }
}

// The badge changes when a date arrives, so recheck while the app stays open.
function checkFollowUpDay() {
  if (!state.auth?.token || !state.followUpsLoaded) return;
  if (dateKey(new Date()) === state.followUpsToday) return;
  renderFollowUps();
  notifyDueFollowUps();
}

function emptyPersonalNotes() {
  return { version: 4, notes: [] };
}

function normalizePersonalNoteAsset(asset) {
  const recordId = String(asset?.recordId || "").trim();
  const filename = String(asset?.filename || "").trim();
  if (!recordId || !filename) return null;
  const width = Number(asset?.width);
  const height = Number(asset?.height);
  return {
    recordId,
    filename,
    alt: String(asset?.alt || imageAltFromName(filename)).replace(/\s+/g, " ").trim().slice(0, 160) || "Pawlet image",
    width: Number.isFinite(width) && width > 0
      ? clampPersonalNoteSize(width, PERSONAL_NOTE_IMAGE_MIN_WIDTH, PERSONAL_NOTE_IMAGE_MAX_WIDTH, PERSONAL_NOTE_IMAGE_MIN_WIDTH)
      : 0,
    height: Number.isFinite(height) && height > 0
      ? clampPersonalNoteSize(height, PERSONAL_NOTE_IMAGE_MIN_HEIGHT, PERSONAL_NOTE_IMAGE_MAX_HEIGHT, PERSONAL_NOTE_IMAGE_MIN_HEIGHT)
      : 0
  };
}

function personalNoteAssets(note) {
  return (Array.isArray(note?.images) ? note.images : []).map(normalizePersonalNoteAsset).filter(Boolean);
}

function personalNoteImageUrl(asset) {
  return protectedFileUrl(pbFileUrl("guidelines", asset.recordId, asset.filename));
}

function titleFromPersonalNoteText(text) {
  const firstLine = String(text || "").split("\n").map(line => line.trim()).find(Boolean) || "Untitled note";
  return firstLine.slice(0, 80);
}

function clampPersonalNotePosition(value) {
  const number = Number(value);
  return Math.round(Math.min(PERSONAL_NOTE_POSITION_MAX, Math.max(12, Number.isFinite(number) ? number : 12)));
}

function clampPersonalNoteSize(value, min, max, fallback) {
  const number = Number(value);
  return Math.round(Math.min(max, Math.max(min, Number.isFinite(number) ? number : fallback)));
}

function normalizePersonalNotes(value) {
  const notes = (Array.isArray(value?.notes) ? value.notes : [])
    .map((note, index) => {
      const text = String(note?.text || "").replace(/\r/g, "").slice(0, 10000);
      const fallbackX = 26 + (index % 6) * 265;
      const fallbackY = 26 + Math.floor(index / 6) * 215;
      const color = Number(note?.color);
      const type = note?.type === "image" ? "image" : "note";
      let images = personalNoteAssets(note).slice(0, 12);
      let doc = null;
      let noteText = text;
      if (type === "note") {
        doc = isValidDoc(note?.doc) ? note.doc : docFromTextAndImages(text, images);
        images = personalNoteAssets({ images: docAssets(doc) });
        noteText = docText(doc).slice(0, 10000);
      }
      const width = clampPersonalNoteSize(note?.width, PERSONAL_NOTE_CARD_MIN_WIDTH, PERSONAL_NOTE_CARD_MAX_SIZE, PERSONAL_NOTE_CARD_WIDTH);
      const height = clampPersonalNoteSize(note?.height, PERSONAL_NOTE_CARD_MIN_HEIGHT, PERSONAL_NOTE_CARD_MAX_SIZE, PERSONAL_NOTE_CARD_HEIGHT);
      return {
        id: String(note?.id || ""),
        type,
        title: String(note?.title || (type === "image" ? images[0]?.alt : titleFromPersonalNoteText(noteText)) || "Untitled note").replace(/\s+/g, " ").trim().slice(0, 120) || "Untitled note",
        text: noteText,
        images,
        ...(doc ? { doc } : {}),
        x: clampPersonalNotePosition(note?.x ?? fallbackX),
        y: clampPersonalNotePosition(note?.y ?? fallbackY),
        width,
        height,
        collapsed: Boolean(note?.collapsed),
        z: Math.max(1, Math.round(Number(note?.z) || index + 1)),
        color: Math.max(0, Math.min(5, Math.round(Number.isFinite(color) ? color : index % 6))),
        createdAt: typeof note?.createdAt === "string" ? note.createdAt : "",
        updatedAt: typeof note?.updatedAt === "string" ? note.updatedAt : ""
      };
    })
    .filter(note => note.id)
    .sort((left, right) => left.z - right.z)
    .slice(-PERSONAL_NOTES_LIMIT);
  return { version: 5, notes };
}

function setPersonalNotesStatus(message) {
  els.alwaysNotesStatus.textContent = message;
}

async function loadPersonalNotes() {
  if (state.personalNotesLoaded) return state.personalNotes;
  if (state.personalNotesLoadPromise) return state.personalNotesLoadPromise;
  const owner = state.auth?.user?.id || "";
  if (!owner) return state.personalNotes;
  const generation = state.authGeneration;
  const loadPromise = (async () => {
    try {
      const filter = `owner="${owner}" && key="${PERSONAL_NOTES_SETTINGS_KEY}"`;
      const data = await pbList("user_settings", { perPage: 1, filter, fields: "id,value" });
      if (generation !== state.authGeneration) return state.personalNotes;
      const record = data.items?.[0];
      state.personalNotesSettingsId = record?.id || "";
      state.personalNotes = normalizePersonalNotes(record?.value);
      state.pawletKnownAssets = new Map();
      state.personalNotes.notes.forEach(item => personalNoteAssets(item).forEach(rememberPawletAsset));
      state.loadedSettingKeys.add(PERSONAL_NOTES_SETTINGS_KEY);
      state.personalNotesLoaded = true;
    } catch (error) {
      console.warn("Personal notes sync unavailable.", error);
    } finally {
      if (state.personalNotesLoadPromise === loadPromise) state.personalNotesLoadPromise = null;
    }
    if (generation === state.authGeneration) renderPersonalNotes();
    return state.personalNotes;
  })();
  state.personalNotesLoadPromise = loadPromise;
  return loadPromise;
}

function schedulePersonalNotesSave(delay = 650) {
  window.clearTimeout(state.personalNotesSaveTimer);
  setPersonalNotesStatus("Saving...");
  state.personalNotesSaveTimer = window.setTimeout(() => {
    savePersonalNotes().catch(error => {
      setPersonalNotesStatus("Not saved");
      console.warn("Personal notes could not be saved.", error);
    });
  }, delay);
}

async function savePersonalNotes() {
  window.clearTimeout(state.personalNotesSaveTimer);
  state.personalNotesSaveTimer = 0;
  if (!state.auth?.user?.id || !state.personalNotesDirty) return;
  if (state.personalNotesSavePromise) return state.personalNotesSavePromise;
  const owner = state.auth.user.id;
  const savePromise = (async () => {
    while (state.personalNotesDirty && state.auth?.user?.id === owner) {
      state.personalNotesDirty = false;
      const value = normalizePersonalNotes(structuredClone(state.personalNotes));
      try {
        if (state.personalNotesSettingsId) {
          await pbUpdate("user_settings", state.personalNotesSettingsId, { value });
        } else {
          assertSettingLoaded(PERSONAL_NOTES_SETTINGS_KEY);
          const created = await pbCreate("user_settings", {
            owner,
            key: PERSONAL_NOTES_SETTINGS_KEY,
            value
          });
          state.personalNotesSettingsId = created.id;
        }
      } catch (error) {
        if (state.auth?.user?.id === owner) state.personalNotesDirty = true;
        throw error;
      }
    }
    setPersonalNotesStatus("Saved");
    if (state.personalNotesEditPending) {
      state.personalNotesEditPending = false;
      trackFeature("always_notes.edit");
    }
  })();
  state.personalNotesSavePromise = savePromise;
  try {
    await savePromise;
  } finally {
    if (state.personalNotesSavePromise === savePromise) state.personalNotesSavePromise = null;
  }
}

function observePersonalNoteSizes() {
  state.personalNotesResizeObserver?.disconnect();
  state.personalNotesResizeObserver = null;
  if (!("ResizeObserver" in window)) return;
  state.personalNotesResizeObserver = new ResizeObserver(entries => {
    let changed = false;
    entries.forEach(entry => {
      let entryChanged = false;
      const card = entry.target;
      const note = state.personalNotes.notes.find(item => item.id === card.dataset.personalNoteId);
      if (!note) return;
      const rect = pawletUnzoomedSize(card);
      if (Math.round(rect.width) !== Number(card.dataset.fitWidth)) {
        card.dataset.fitWidth = String(Math.round(rect.width));
        fitPersonalNoteBodies(card);
      }
      if (rect.width < PERSONAL_NOTE_CARD_MIN_WIDTH || (!note.collapsed && rect.height < PERSONAL_NOTE_CARD_MIN_HEIGHT)) return;
      const width = clampPersonalNoteSize(rect.width, PERSONAL_NOTE_CARD_MIN_WIDTH, PERSONAL_NOTE_CARD_MAX_SIZE, PERSONAL_NOTE_CARD_WIDTH);
      const height = clampPersonalNoteSize(rect.height, PERSONAL_NOTE_CARD_MIN_HEIGHT, PERSONAL_NOTE_CARD_MAX_SIZE, PERSONAL_NOTE_CARD_HEIGHT);
      if (width !== note.width) {
        note.width = width;
        entryChanged = true;
      }
      if (!note.collapsed && height !== note.height) {
        note.height = height;
        entryChanged = true;
      }
      const nextX = clampPersonalNotePosition(note.x);
      const nextY = clampPersonalNotePosition(note.y);
      if (nextX !== note.x || nextY !== note.y) {
        note.x = nextX;
        note.y = nextY;
        card.style.left = `${nextX}px`;
        card.style.top = `${nextY}px`;
        entryChanged = true;
      }
      if (entryChanged) {
        note.updatedAt = new Date().toISOString();
        changed = true;
      }
    });
    if (!changed) return;
    sizePersonalNotesBoard();
    state.personalNotesDirty = true;
    schedulePersonalNotesSave();
    window.clearTimeout(state.personalNotesResizeTrackTimer);
    state.personalNotesResizeTrackTimer = window.setTimeout(() => {
      state.personalNotesResizeTrackTimer = 0;
      trackFeature("always_notes.resize");
    }, 900);
  });
  els.personalNotesBoard.querySelectorAll("[data-personal-note-id]").forEach(card => state.personalNotesResizeObserver.observe(card));
}

// A note's text box grows to fit its text, so images below it push down
// (the note scrolls) instead of squeezing the text into a tiny box.
function fitPersonalNoteBody(textarea) {
  if (!textarea?.isConnected) return;
  const content = textarea.closest(".personal-note-content");
  const scrollTop = content?.scrollTop || 0;
  textarea.style.minHeight = "0px";
  textarea.style.height = "0px";
  const needed = textarea.scrollHeight;
  textarea.style.height = "";
  textarea.style.minHeight = `${Math.max(74, needed)}px`;
  if (content) content.scrollTop = scrollTop;
}

function fitPersonalNoteBodies(root = els.personalNotesBoard) {
  root.querySelectorAll(".personal-note-content [data-note-body]").forEach(fitPersonalNoteBody);
}

function renderPersonalNotes() {
  const notes = state.personalNotes.notes || [];
  els.alwaysNotesCount.textContent = String(notes.length);
  destroyPersonalNoteEditors();
  if (!notes.length) {
    state.personalNotesResizeObserver?.disconnect();
    els.personalNotesBoard.innerHTML = '<div class="personal-notes-empty">Create a note or paste an image, then arrange the board around the way you think.</div>';
    sizePersonalNotesBoard();
    return;
  }
  els.personalNotesBoard.innerHTML = notes.map(note => `
    <div class="personal-note-card ${note.type === "image" ? "is-image-note" : ""} ${note.collapsed ? "is-collapsed" : ""}" data-personal-note-id="${escapeHtml(note.id)}" data-note-color="${note.color}" style="left:${note.x}px;top:${note.y}px;width:${note.width}px;height:${note.collapsed ? 38 : note.height}px;z-index:${note.z}" title="Right-click for actions">
      <div class="personal-note-head" data-note-drag>
        <span class="personal-note-grip" aria-hidden="true" title="Drag note">::</span>
        <input class="personal-note-title" data-note-title maxlength="120" value="${escapeHtml(note.title)}" aria-label="Note title">
        <button class="personal-note-add-image" data-note-add-image type="button" aria-label="Add image to note" title="Add image">Image</button>
        <button class="personal-note-collapse" data-note-collapse type="button" aria-label="${note.collapsed ? "Expand" : "Collapse"} note" title="${note.collapsed ? "Expand" : "Collapse"} note">${note.collapsed ? "+" : "&minus;"}</button>
      </div>
      ${note.type === "image" ? `
        <div class="personal-note-image-body">
          ${personalNoteImageGallery(note, { showEmpty: true })}
        </div>
      ` : !state.pawletEditorFailed ? `
        <div class="personal-note-content is-doc">
          <div class="personal-note-doc" data-note-doc>${escapeHtml(note.text)}</div>
        </div>
      ` : `
        <div class="personal-note-content">
          <textarea class="personal-note-body" data-note-body maxlength="10000" aria-label="Note body">${escapeHtml(note.text)}</textarea>
          ${personalNoteImageGallery(note, { resizable: true })}
        </div>
      `}
      <button class="personal-note-resize" data-note-resize type="button" aria-label="Resize note" title="Resize note"></button>
    </div>
  `).join("");
  fitPersonalNoteBodies();
  observePersonalNoteSizes();
  fitPersonalNotesToBoardWidth();
  sizePersonalNotesBoard();
  applyPawletSearchHighlights();
  mountPersonalNoteEditors()
    .then(() => applyPawletSearchHighlights())
    .catch(() => {});
}

function destroyPersonalNoteEditors() {
  state.personalNoteEditors?.forEach(editor => editor.destroy());
  state.personalNoteEditors = new Map();
}

function loadPawletEditorModules() {
  state.pawletEditorModulesPromise ||= loadTiptapModules().then(modules => ({
    ...modules,
    PawletImage: createPawletImageNode(modules.Node, { imageUrl: personalNoteImageUrl, getZoom: pawletZoom })
  }));
  return state.pawletEditorModulesPromise;
}

// Each text note is one editor: text and images flow together, and an image
// can be pasted or dropped right where the cursor is.
async function mountPersonalNoteEditors() {
  if (!els.personalNotesBoard.querySelector("[data-note-doc]")) return;
  let modules;
  try {
    modules = await loadPawletEditorModules();
  } catch (error) {
    console.warn("Pawlet editor unavailable; using plain text boxes.", error);
    state.pawletEditorFailed = true;
    renderPersonalNotes();
    return;
  }
  const { Editor, StarterKit, Underline, TextStyle, Color, Highlight, Placeholder, PawletImage } = modules;
  els.personalNotesBoard.querySelectorAll("[data-note-doc]").forEach(host => {
    if (!host.isConnected || host.__pawletEditor) return;
    const id = host.closest("[data-personal-note-id]")?.dataset.personalNoteId || "";
    const note = state.personalNotes.notes.find(item => item.id === id);
    if (!note) return;
    host.textContent = "";
    try {
      const editor = new Editor({
        element: host,
        content: note.doc || docFromTextAndImages(note.text, personalNoteAssets(note)),
        extensions: [
          StarterKit.configure({
            bulletList: false,
            orderedList: false,
            listItem: false,
            heading: false,
            blockquote: false,
            codeBlock: false,
            horizontalRule: false
          }),
          Underline,
          TextStyle,
          Color,
          Highlight.configure({ multicolor: true }),
          Placeholder.configure({ placeholder: "Write here, or paste an image" }),
          PawletImage
        ],
        editorProps: {
          attributes: {
            class: "personal-note-prose",
            spellcheck: "true",
            lang: "en-US",
            "aria-label": "Note body"
          },
          // Image files are uploaded by the Pawlet paste/drop handlers, which
          // then put the image at this spot.
          handlePaste: (view, event) => pawletImageFiles(event.clipboardData?.files).length > 0,
          handleDrop: (view, event) => {
            if (!pawletImageFiles(event.dataTransfer?.files).length) return false;
            state.pawletDropTarget = { id, pos: view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? null };
            return true;
          }
        },
        onFocus: () => {
          editor.__pawletTouched = true;
          state.pawletActiveNoteId = id;
          state.personalNotePasteTargetId = id;
        },
        onUpdate: () => syncPersonalNoteFromEditor(id, editor)
      });
      host.__pawletEditor = editor;
      state.personalNoteEditors.set(id, editor);
    } catch (error) {
      console.warn("Pawlet note editor could not start.", error);
      host.textContent = note.text;
    }
  });
}

function syncPersonalNoteFromEditor(id, editor) {
  const note = state.personalNotes.notes.find(item => item.id === id);
  if (!note) return;
  const doc = editor.getJSON();
  note.doc = doc;
  note.images = personalNoteAssets({ images: docAssets(doc) });
  note.text = docText(doc).slice(0, 10000);
  note.images.forEach(rememberPawletAsset);
  note.updatedAt = new Date().toISOString();
  state.personalNotesDirty = true;
  state.personalNotesEditPending = true;
  schedulePersonalNotesSave();
}

function insertPawletImage(editor, asset, at = null) {
  const end = editor.state.doc.content.size;
  const pos = Number.isInteger(at) ? Math.min(at, end) : editor.__pawletTouched ? editor.state.selection.to : end;
  editor.chain().insertContentAt(pos, { type: "pawletImage", attrs: pawletImageNodeAttrs(asset) }).run();
  // Leave the cursor on a fresh line right after the image, so typing carries
  // on there instead of replacing the selected image or joining the next line.
  const { selection } = editor.state;
  if (!selection.node && selection.$from.parent.isTextblock && !selection.$from.parent.content.size) {
    editor.__pawletTouched = true;
    return;
  }
  const after = selection.node ? selection.to : selection.from;
  const next = editor.state.doc.resolve(after).nodeAfter;
  if (!next?.isTextblock || next.content.size) editor.commands.insertContentAt(after, { type: "paragraph" });
  editor.commands.setTextSelection(after + 1);
  editor.__pawletTouched = true;
}

function refreshPawletImageSources() {
  els.personalNotesBoard.querySelectorAll("img[data-note-image-record]").forEach(image => {
    const src = personalNoteImageUrl({ recordId: image.dataset.noteImageRecord, filename: image.dataset.noteImageFile });
    if (image.getAttribute("src") !== src) image.src = src;
  });
}

// Images removed from a note (or cut and never pasted back) are only deleted
// from the server once Pawlet is closed and saved, so undo keeps working.
function rememberPawletAsset(asset) {
  if (asset?.recordId) state.pawletKnownAssets.set(asset.recordId, asset);
}

function sweepPawletAssets() {
  if (!state.personalNotesLoaded || state.personalNotesDirty || !state.pawletKnownAssets.size) return;
  const used = new Set(state.personalNotes.notes.flatMap(note => personalNoteAssets(note).map(asset => asset.recordId)));
  const orphans = [...state.pawletKnownAssets.values()].filter(asset => !used.has(asset.recordId));
  if (orphans.length) deletePawletAssets(orphans);
}

function personalNoteImageGallery(note, { showEmpty = false, resizable = false } = {}) {
  const images = personalNoteAssets(note);
  if (!images.length) return showEmpty ? '<div class="personal-note-image-empty">Add or paste an image</div>' : "";
  return `<div class="personal-note-images ${images.length === 1 ? "is-single" : ""}">${images.map((asset, index) => `
    <figure class="personal-note-image" data-note-image-index="${index}"${resizable ? ` style="width:${asset.width ? `${asset.width}px` : images.length === 1 ? "100%" : "calc(50% - 3px)"}"` : ""}>
      <img src="${escapeHtml(personalNoteImageUrl(asset))}" alt="${escapeHtml(asset.alt)}" loading="lazy" data-note-image-record="${escapeHtml(asset.recordId)}" data-note-image-file="${escapeHtml(asset.filename)}" title="Double-click to view full screen">
      <button class="personal-note-image-remove" type="button" data-note-image-remove="${index}" aria-label="Remove ${escapeHtml(asset.alt)}" title="Remove image">&times;</button>
      ${resizable ? `<button class="personal-note-image-resize" type="button" data-note-image-resize="${index}" aria-label="Resize ${escapeHtml(asset.alt)}" title="Resize image"></button>` : ""}
    </figure>
  `).join("")}</div>`;
}

const PAWLET_ZOOM_MIN = 0.25;
const PAWLET_ZOOM_MAX = 1.5;
const PAWLET_ZOOM_KEY = "pawplate.pawletZoom";

function pawletZoom() {
  return state.pawletZoom || 1;
}

// Size of an element in note units, whatever the board's zoom.
function pawletUnzoomedSize(element) {
  const rect = element.getBoundingClientRect();
  const zoom = pawletZoom();
  return { width: rect.width / zoom, height: rect.height / zoom };
}

function applyPawletZoom(zoom) {
  state.pawletZoom = zoom;
  els.personalNotesBoard.style.zoom = zoom === 1 ? "" : String(zoom);
  els.pawletZoomResetBtn.textContent = `${Math.round(zoom * 100)}%`;
  try {
    localStorage.setItem(PAWLET_ZOOM_KEY, String(zoom));
  } catch {
    // Remembering the zoom is only a convenience.
  }
}

function restorePawletZoom() {
  if (state.pawletZoomRestored) return;
  state.pawletZoomRestored = true;
  let saved = 1;
  try {
    saved = Number(localStorage.getItem(PAWLET_ZOOM_KEY)) || 1;
  } catch {
    saved = 1;
  }
  applyPawletZoom(Math.min(PAWLET_ZOOM_MAX, Math.max(PAWLET_ZOOM_MIN, saved)));
}

// Zooms around a point of the view (the pointer, or the middle) so the spot
// under it stays put.
function setPawletZoom(next, anchor = null) {
  const canvas = els.personalNotesCanvas;
  const previous = pawletZoom();
  const zoom = Math.min(PAWLET_ZOOM_MAX, Math.max(PAWLET_ZOOM_MIN, Math.round(next * 100) / 100));
  if (zoom === previous) return;
  const ax = anchor?.x ?? canvas.clientWidth / 2;
  const ay = anchor?.y ?? canvas.clientHeight / 2;
  const boardX = (canvas.scrollLeft + ax) / previous;
  const boardY = (canvas.scrollTop + ay) / previous;
  applyPawletZoom(zoom);
  const left = Math.max(0, boardX * zoom - ax);
  const top = Math.max(0, boardY * zoom - ay);
  sizePersonalNotesBoard({ reachX: left, reachY: top });
  canvas.scrollLeft = left;
  canvas.scrollTop = top;
  trackFeature("always_notes.zoom");
}

const PAWLET_ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.8, 1, 1.25, 1.5];

// The − and + buttons move between round zoom levels.
function stepPawletZoom(direction) {
  const zoom = pawletZoom();
  const next = direction > 0
    ? PAWLET_ZOOM_STEPS.find(step => step > zoom + .001)
    : [...PAWLET_ZOOM_STEPS].reverse().find(step => step < zoom - .001);
  if (next) setPawletZoom(next);
}

function personalNotesBounds() {
  const notes = state.personalNotes.notes || [];
  if (!notes.length) return null;
  return notes.reduce((bounds, note) => ({
    minX: Math.min(bounds.minX, note.x),
    minY: Math.min(bounds.minY, note.y),
    maxX: Math.max(bounds.maxX, note.x + note.width),
    maxY: Math.max(bounds.maxY, note.y + (note.collapsed ? 38 : note.height))
  }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
}

// Zooms out (never past 100%) until every note fits, starting from the top-left.
function fitPawletBoard() {
  const canvas = els.personalNotesCanvas;
  const bounds = personalNotesBounds();
  if (!bounds) {
    applyPawletZoom(1);
    canvas.scrollLeft = 0;
    canvas.scrollTop = 0;
    return;
  }
  const pad = 40;
  const viewHeight = canvas.clientHeight;
  const zoom = Math.min(1, Math.max(PAWLET_ZOOM_MIN, Math.floor(Math.min(
    canvas.clientWidth / (bounds.maxX - bounds.minX + pad * 2),
    viewHeight / (bounds.maxY - bounds.minY + pad * 2)
  ) * 100) / 100));
  applyPawletZoom(zoom);
  const left = 0;
  const top = Math.max(0, (bounds.minY - pad) * zoom);
  sizePersonalNotesBoard({ reachX: left, reachY: top });
  canvas.scrollLeft = left;
  canvas.scrollTop = top;
  trackFeature("always_notes.zoom_fit");
}

function schedulePawletMinimap() {
  if (state.pawletMinimapFrame) return;
  state.pawletMinimapFrame = window.requestAnimationFrame(() => {
    state.pawletMinimapFrame = 0;
    drawPawletMinimap();
  });
}

// Like VS Code's minimap: the board's full width squeezed into the strip,
// top to bottom. When the notes run taller than the strip, the map scrolls
// along with the view.
function pawletMinimapGeometry() {
  const canvas = els.personalNotesCanvas;
  const map = els.pawletMinimap;
  const zoom = pawletZoom();
  const view = {
    x: 0,
    y: canvas.scrollTop / zoom,
    width: pawletBoardWidth(),
    height: canvas.clientHeight / zoom
  };
  const bounds = personalNotesBounds();
  const scale = map.clientWidth / Math.max(1, pawletBoardWidth());
  const contentHeight = Math.max(bounds ? bounds.maxY + 40 : 0, view.y + view.height);
  const overflow = contentHeight * scale - map.clientHeight;
  const travel = contentHeight - view.height;
  const offsetY = overflow > 0 && travel > 0 ? -(view.y / travel) * overflow : 0;
  return { view, minX: 0, minY: 0, scale, offsetX: 0, offsetY, contentHeight };
}

function drawPawletMinimap() {
  const map = els.pawletMinimap;
  if (!state.alwaysNotesOpen || !map?.clientWidth) return;
  const ratio = window.devicePixelRatio || 1;
  const width = map.clientWidth;
  const height = map.clientHeight;
  if (map.width !== Math.round(width * ratio)) map.width = Math.round(width * ratio);
  if (map.height !== Math.round(height * ratio)) map.height = Math.round(height * ratio);
  const geometry = state.pawletMinimapDragGeometry || pawletMinimapGeometry();
  state.pawletMinimapGeometry = geometry;
  const { scale, offsetX, offsetY, minX, minY, view } = geometry;
  const toMap = (x, y) => [offsetX + (x - minX) * scale, offsetY + (y - minY) * scale];
  const styles = getComputedStyle(document.documentElement);
  const colors = [
    styles.getPropertyValue("--yellow-light").trim() || "#fff3b9",
    "#fbdde0",
    styles.getPropertyValue("--mint-light").trim() || "#dcf0e7",
    "#dff0f3",
    "#eee1f3",
    styles.getPropertyValue("--peach").trim() || "#f8e2d2"
  ];
  const context = map.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  (state.personalNotes.notes || []).forEach(note => {
    const [x, y] = toMap(note.x, note.y);
    const w = Math.max(3, note.width * scale);
    const h = Math.max(3, (note.collapsed ? 38 : note.height) * scale);
    context.fillStyle = colors[note.color] || colors[0];
    context.fillRect(x, y, w, h);
    context.strokeStyle = "rgba(90, 73, 49, .45)";
    context.lineWidth = 1;
    context.strokeRect(x + .5, y + .5, w - 1, h - 1);
  });
  const [vx, vy] = toMap(view.x, view.y);
  context.fillStyle = "rgba(122, 86, 66, .12)";
  context.fillRect(vx, vy, view.width * scale, view.height * scale);
  context.strokeStyle = "rgba(122, 86, 66, .85)";
  context.lineWidth = 1.5;
  context.strokeRect(vx + .75, vy + .75, view.width * scale - 1.5, view.height * scale - 1.5);
}

// Clicking or dragging on the minimap centres the view on that spot.
function movePawletViewToMinimap(event) {
  const geometry = state.pawletMinimapDragGeometry || state.pawletMinimapGeometry || pawletMinimapGeometry();
  const rect = els.pawletMinimap.getBoundingClientRect();
  const canvas = els.personalNotesCanvas;
  const zoom = pawletZoom();
  const boardX = geometry.minX + (event.clientX - rect.left - geometry.offsetX) / geometry.scale;
  const boardY = geometry.minY + (event.clientY - rect.top - geometry.offsetY) / geometry.scale;
  const left = Math.max(0, (boardX - geometry.view.width / 2) * zoom);
  // Clicking below the last note goes no further than the end of the notes.
  const lastTop = Math.max(0, (geometry.contentHeight ?? Infinity) - geometry.view.height);
  const top = Math.max(0, Math.min(lastTop, boardY - geometry.view.height / 2) * zoom);
  sizePersonalNotesBoard({ reachX: left, reachY: top });
  canvas.scrollLeft = left;
  canvas.scrollTop = top;
}

function pawletBoardWidth() {
  return els.personalNotesCanvas.clientWidth;
}

// Keeps a note inside the board's width (the board only scrolls up and down).
function clampPersonalNoteX(x, width) {
  const boardWidth = pawletBoardWidth();
  if (!boardWidth) return x;
  return Math.round(Math.max(12, Math.min(x, boardWidth - width - 12)));
}

// The board always starts at the top note: empty space above it is removed
// (the view scrolls with it, so nothing seems to jump).
function trimPersonalNotesTop() {
  const bounds = personalNotesBounds();
  const gap = bounds ? Math.round(bounds.minY - 12) : 0;
  if (gap <= 0) return false;
  els.personalNotesBoard.querySelectorAll("[data-personal-note-id]").forEach(card => {
    const note = state.personalNotes.notes.find(item => item.id === card.dataset.personalNoteId);
    if (note) card.style.top = `${note.y - gap}px`;
  });
  state.personalNotes.notes.forEach(note => {
    note.y -= gap;
  });
  els.personalNotesCanvas.scrollTop = Math.max(0, els.personalNotesCanvas.scrollTop - gap * pawletZoom());
  return true;
}

// Notes left off to the right (from a wider window, or from before the board
// stopped scrolling sideways) are pulled back into view.
function fitPersonalNotesToBoardWidth() {
  if (!pawletBoardWidth()) return;
  let changed = trimPersonalNotesTop();
  state.personalNotes.notes.forEach(note => {
    const width = Math.min(note.width, Math.max(PERSONAL_NOTE_CARD_MIN_WIDTH, pawletBoardWidth() - 24));
    const x = clampPersonalNoteX(note.x, width);
    if (x === note.x && width === note.width) return;
    note.x = x;
    note.width = width;
    const card = [...els.personalNotesBoard.querySelectorAll("[data-personal-note-id]")].find(item => item.dataset.personalNoteId === note.id);
    if (card) {
      card.style.left = `${x}px`;
      card.style.width = `${width}px`;
    }
    changed = true;
  });
  if (!changed) return;
  state.personalNotesDirty = true;
  schedulePersonalNotesSave();
}

// The board has no far edge: it is always the notes' extent, or the scrolled view,
// plus one more screen, so scrolling right or down never runs out.
function sizePersonalNotesBoard({ reachX = 0, reachY = 0 } = {}) {
  const canvas = els.personalNotesCanvas;
  const board = els.personalNotesBoard;
  // The board is laid out in note units and drawn at the zoom level, so the
  // view and scroll positions (screen pixels) are converted to note units.
  const zoom = pawletZoom();
  const viewWidth = canvas.clientWidth / zoom;
  const viewHeight = canvas.clientHeight / zoom;
  if (!viewWidth || !viewHeight) return;
  const scrollY = Math.max(canvas.scrollTop, reachY) / zoom;
  let bottom = 0;
  (state.personalNotes.notes || []).forEach(note => {
    bottom = Math.max(bottom, note.y + (note.collapsed ? 38 : note.height));
  });
  // Only the height grows; the board is always as wide as the window at 100%.
  const width = pawletBoardWidth();
  const height = Math.max(PERSONAL_NOTE_BOARD_HEIGHT, bottom + viewHeight, scrollY + viewHeight * 2);
  const nextWidth = `${Math.round(width)}px`;
  const nextHeight = `${Math.round(height)}px`;
  if (board.style.width !== nextWidth) board.style.width = nextWidth;
  if (board.style.height !== nextHeight) board.style.height = nextHeight;
  schedulePawletMinimap();
}

function topPersonalNoteZ() {
  return Math.max(0, ...state.personalNotes.notes.map(note => Number(note.z) || 0));
}

function createPersonalNote({ type = "note", title = "", images = [], position = null } = {}) {
  if (state.personalNotes.notes.length >= PERSONAL_NOTES_LIMIT) {
    showToast("Pawlet is full", `Delete a note before adding more than ${PERSONAL_NOTES_LIMIT}.`, "info");
    return null;
  }
  const now = new Date().toISOString();
  const id = crypto.randomUUID?.() || `note-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const offset = state.personalNotes.notes.length * 26;
  const isImage = type === "image";
  const width = isImage ? 320 : PERSONAL_NOTE_CARD_WIDTH;
  const height = isImage ? 280 : PERSONAL_NOTE_CARD_HEIGHT;
  const x = clampPersonalNoteX(clampPersonalNotePosition(position?.x ?? els.personalNotesCanvas.scrollLeft / pawletZoom() + 34 + (offset % 520)), width);
  const y = clampPersonalNotePosition(position?.y ?? els.personalNotesCanvas.scrollTop / pawletZoom() + 34 + (offset % 310));
  state.personalNotes.notes.push({
    id,
    type: isImage ? "image" : "note",
    title: title || (isImage ? "Image" : "New note"),
    text: "",
    images: personalNoteAssets({ images }),
    ...(isImage ? {} : { doc: docFromTextAndImages("", personalNoteAssets({ images })) }),
    x,
    y,
    width,
    height,
    collapsed: false,
    z: topPersonalNoteZ() + 1,
    color: state.personalNotes.notes.length % 6,
    createdAt: now,
    updatedAt: now
  });
  state.personalNotesDirty = true;
  renderPersonalNotes();
  schedulePersonalNotesSave(0);
  trackFeature(isImage ? "always_notes.image_card" : "always_notes.add");
  window.setTimeout(() => {
    const card = [...els.personalNotesBoard.querySelectorAll("[data-personal-note-id]")].find(item => item.dataset.personalNoteId === id);
    const titleInput = card?.querySelector("[data-note-title]");
    if (!isImage) {
      titleInput?.focus();
      titleInput?.select();
    }
  }, 0);
  return id;
}

function pawletImageFiles(source) {
  return [...(source || [])].filter(file => file?.type?.startsWith("image/"));
}

function pawletBoardPosition(event = null) {
  if (!event?.clientX || !event?.clientY) {
    return {
      x: els.personalNotesCanvas.scrollLeft / pawletZoom() + 50,
      y: els.personalNotesCanvas.scrollTop / pawletZoom() + 50
    };
  }
  const rect = els.personalNotesBoard.getBoundingClientRect();
  return { x: (event.clientX - rect.left) / pawletZoom() - 150, y: (event.clientY - rect.top) / pawletZoom() - 28 };
}

async function createPawletImageAsset(file) {
  if (!file?.type?.startsWith("image/")) throw new Error("Choose a PNG, JPG, GIF, WebP, or similar image.");
  const maxImageMb = 8;
  if (file.size > maxImageMb * 1024 * 1024) throw new Error(`Choose an image under ${maxImageMb} MB.`);
  const owner = state.auth?.user?.id || "";
  if (!owner) throw new AuthSessionError();
  const title = `Pawlet image: ${imageAltFromName(file.name)}`.slice(0, 120);
  const created = await pbCreate("guidelines", {
    title,
    modality: "",
    topic: "",
    bodyPart: "",
    tags: "pawlet-asset",
    markdown: "",
    keywords: "pawlet image asset",
    owner
  });
  try {
    const updated = await pbUploadFiles("guidelines", created.id, "images", [file]);
    const filename = [...(updated.images || [])].at(-1);
    if (!filename) throw new Error("PocketBase did not return an uploaded image filename.");
    return { recordId: created.id, filename, alt: imageAltFromName(file.name) };
  } catch (error) {
    pbDelete("guidelines", created.id).catch(() => {});
    throw error;
  }
}

async function uploadPawletImages(files, { targetNoteId = "", position = null } = {}) {
  const images = pawletImageFiles(files);
  if (!images.length) {
    showToast("Image only", "Choose or paste an image file.", "info");
    return;
  }
  const target = state.personalNotes.notes.find(note => note.id === targetNoteId);
  const available = target ? Math.max(0, 12 - personalNoteAssets(target).length) : Math.max(0, PERSONAL_NOTES_LIMIT - state.personalNotes.notes.length);
  if (!available) {
    showToast(target ? "Note images full" : "Pawlet is full", target ? "Each note can hold up to 12 images." : `Pawlet can hold up to ${PERSONAL_NOTES_LIMIT} cards.`, "info");
    return;
  }
  const selected = images.slice(0, available);
  let uploaded = 0;
  let failed = 0;
  for (const [index, file] of selected.entries()) {
    try {
      setPersonalNotesStatus(`Uploading ${index + 1}/${selected.length}`);
      const asset = await createPawletImageAsset(file);
      rememberPawletAsset(asset);
      const editor = target && target.type !== "image" ? state.personalNoteEditors.get(target.id) : null;
      if (editor && !editor.isDestroyed) {
        const drop = state.pawletDropTarget?.id === target.id ? state.pawletDropTarget : null;
        insertPawletImage(editor, asset, index === 0 ? drop?.pos ?? null : null);
      } else if (target) {
        target.images = [...personalNoteAssets(target), asset];
        if (target.type !== "image") target.doc = docFromTextAndImages(target.text, target.images);
        target.updatedAt = new Date().toISOString();
      } else {
        const base = position || pawletBoardPosition();
        createPersonalNote({
          type: "image",
          title: asset.alt,
          images: [asset],
          position: { x: base.x + index * 24, y: base.y + index * 24 }
        });
      }
      uploaded += 1;
    } catch (error) {
      failed += 1;
      console.warn("Pawlet image upload failed.", error);
      showToast("Image upload failed", friendlyErrorMessage(error), "error");
    }
  }
  state.pawletDropTarget = null;
  if (target && uploaded) {
    state.personalNotesDirty = true;
    state.personalNotesEditPending = true;
    trackFeature("always_notes.image_embed");
  }
  if (uploaded) {
    try {
      await ensureGuidelineFileToken();
    } catch (error) {
      console.warn("Pawlet image access token could not be refreshed.", error);
    }
    if (target && state.personalNoteEditors.get(target.id)) refreshPawletImageSources();
    else renderPersonalNotes();
    schedulePersonalNotesSave(0);
    showToast(uploaded === 1 ? "Image added" : `${uploaded} images added`, target ? target.title : "Pawlet board");
  } else {
    setPersonalNotesStatus(failed ? "Not saved" : "");
  }
}

function openPawletImagePicker(targetNoteId = "") {
  state.personalNoteImageTargetId = targetNoteId;
  els.personalNoteImageInput.value = "";
  els.personalNoteImageInput.click();
}

async function deletePawletAssets(assets) {
  assets.forEach(asset => state.pawletKnownAssets.delete(asset?.recordId));
  const results = await Promise.allSettled(personalNoteAssets({ images: assets }).map(asset => pbDelete("guidelines", asset.recordId)));
  if (results.some(result => result.status === "rejected")) {
    showToast("Image removed", "The note was updated, but an unused file could not be cleaned up.", "info");
  }
}

async function removePersonalNoteImage(noteId, imageIndex) {
  const note = state.personalNotes.notes.find(item => item.id === noteId);
  const images = personalNoteAssets(note);
  const asset = images[Number(imageIndex)];
  if (!note || !asset) return;
  if (!confirm(`Remove this image (${asset.alt || "image"})?`)) return;
  note.images = images.filter((_, index) => index !== Number(imageIndex));
  note.updatedAt = new Date().toISOString();
  if (note.type === "image" && !note.images.length) {
    state.personalNotes.notes = state.personalNotes.notes.filter(item => item.id !== note.id);
  }
  state.personalNotesDirty = true;
  renderPersonalNotes();
  schedulePersonalNotesSave(0);
  trackFeature("always_notes.image_delete");
  await deletePawletAssets([asset]);
}

// Index matches data-note-color in style.css.
const PERSONAL_NOTE_COLOR_NAMES = ["Yellow", "Pink", "Mint", "Blue", "Lavender", "Peach"];

function setPersonalNoteColor(id, color) {
  const note = state.personalNotes.notes.find(item => item.id === id);
  if (!note || note.color === color) return;
  note.color = color;
  note.updatedAt = new Date().toISOString();
  const card = [...els.personalNotesBoard.querySelectorAll("[data-personal-note-id]")].find(item => item.dataset.personalNoteId === id);
  if (card) card.dataset.noteColor = String(color);
  schedulePawletMinimap();
  state.personalNotesDirty = true;
  schedulePersonalNotesSave(0);
  trackFeature("always_notes.color");
}

function bringPersonalNoteToFront(id, card) {
  const note = state.personalNotes.notes.find(item => item.id === id);
  if (!note || note.z === topPersonalNoteZ()) return;
  note.z = topPersonalNoteZ() + 1;
  note.updatedAt = new Date().toISOString();
  if (card) card.style.zIndex = String(note.z);
  state.personalNotesDirty = true;
  schedulePersonalNotesSave(900);
}

function startPersonalNoteDrag(event, card) {
  const handle = event.target.closest("[data-note-drag]");
  if (!handle || event.target.closest("input, textarea, button")) return;
  const note = state.personalNotes.notes.find(item => item.id === card.dataset.personalNoteId);
  if (!note) return;
  event.preventDefault();
  bringPersonalNoteToFront(note.id, card);
  const canvas = els.personalNotesCanvas;
  const boardRect = els.personalNotesBoard.getBoundingClientRect();
  const zoom = pawletZoom();
  const grabX = (event.clientX - boardRect.left) / zoom - note.x;
  const grabY = (event.clientY - boardRect.top) / zoom - note.y;
  const originX = note.x;
  const originY = note.y;
  const startX = event.clientX;
  const startY = event.clientY;
  let pointerX = startX;
  let pointerY = startY;
  let moved = false;
  let frame = 0;
  card.classList.add("is-dragging");
  const place = () => {
    // The top edge is fixed; the board only grows downward.
    const rect = els.personalNotesBoard.getBoundingClientRect();
    const nextX = clampPersonalNoteX(clampPersonalNotePosition((pointerX - rect.left) / zoom - grabX), note.width);
    const nextY = clampPersonalNotePosition((pointerY - rect.top) / zoom - grabY);
    moved ||= nextX !== originX || nextY !== originY;
    note.x = nextX;
    note.y = nextY;
    card.style.left = `${nextX}px`;
    card.style.top = `${nextY}px`;
    sizePersonalNotesBoard();
  };
  // Holding a note near the top or bottom of the view keeps scrolling that way
  // (down forever, up until the top of the board).
  const autoScroll = () => {
    frame = 0;
    const rect = canvas.getBoundingClientRect();
    const edge = 48;
    const speed = distance => Math.min(24, Math.ceil(Math.max(0, edge - distance) / 3));
    // Only scroll toward an edge the note is being moved toward, so picking up a
    // note that already sits near an edge doesn't send the board sliding.
    let dy = (pointerY > startY + 8 ? speed(rect.bottom - pointerY) : 0) - (pointerY < startY - 8 ? speed(pointerY - rect.top) : 0);
    if (dy < 0 && canvas.scrollTop <= 0) dy = 0;
    if (!dy) return;
    sizePersonalNotesBoard({ reachY: canvas.scrollTop + Math.max(0, dy) });
    canvas.scrollTop += dy;
    place();
    frame = window.requestAnimationFrame(autoScroll);
  };
  const move = moveEvent => {
    pointerX = moveEvent.clientX;
    pointerY = moveEvent.clientY;
    place();
    if (!frame) frame = window.requestAnimationFrame(autoScroll);
  };
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    window.cancelAnimationFrame(frame);
    frame = 0;
    card.classList.remove("is-dragging");
    sizePersonalNotesBoard();
    if (!moved) return;
    note.updatedAt = new Date().toISOString();
    state.personalNotesDirty = true;
    schedulePersonalNotesSave();
    trackFeature("always_notes.move");
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

// Pressing on empty board space and dragging pans the view, like a map.
function startPersonalNotesPan(event) {
  if (event.button !== 0) return;
  const canvas = els.personalNotesCanvas;
  const startX = event.clientX;
  const startY = event.clientY;
  const originLeft = canvas.scrollLeft;
  const originTop = canvas.scrollTop;
  let panning = false;
  const move = moveEvent => {
    const dx = moveEvent.clientX - startX;
    const dy = moveEvent.clientY - startY;
    if (!panning && Math.hypot(dx, dy) < 4) return;
    if (!panning) {
      panning = true;
      els.personalNotesBoard.classList.add("is-panning");
    }
    const left = originLeft - dx;
    const top = originTop - dy;
    sizePersonalNotesBoard({ reachX: left, reachY: top });
    canvas.scrollLeft = left;
    canvas.scrollTop = top;
  };
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    els.personalNotesBoard.classList.remove("is-panning");
    sizePersonalNotesBoard();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

function startPersonalNoteResize(event, card) {
  if (!event.target.closest("[data-note-resize]") || card.classList.contains("is-collapsed")) return;
  const note = state.personalNotes.notes.find(item => item.id === card.dataset.personalNoteId);
  if (!note) return;
  event.preventDefault();
  event.stopPropagation();
  bringPersonalNoteToFront(note.id, card);
  const startX = event.clientX;
  const startY = event.clientY;
  const zoom = pawletZoom();
  const { width: originWidth, height: originHeight } = pawletUnzoomedSize(card);
  let resized = false;
  card.classList.add("is-resizing");
  const move = moveEvent => {
    const roomRight = pawletBoardWidth() ? pawletBoardWidth() - note.x - 12 : PERSONAL_NOTE_CARD_MAX_SIZE;
    const width = clampPersonalNoteSize(originWidth + (moveEvent.clientX - startX) / zoom, PERSONAL_NOTE_CARD_MIN_WIDTH, Math.max(PERSONAL_NOTE_CARD_MIN_WIDTH, Math.min(PERSONAL_NOTE_CARD_MAX_SIZE, roomRight)), PERSONAL_NOTE_CARD_WIDTH);
    const height = clampPersonalNoteSize(originHeight + (moveEvent.clientY - startY) / zoom, PERSONAL_NOTE_CARD_MIN_HEIGHT, PERSONAL_NOTE_CARD_MAX_SIZE, PERSONAL_NOTE_CARD_HEIGHT);
    resized ||= width !== originWidth || height !== originHeight;
    note.width = width;
    note.height = height;
    note.x = clampPersonalNotePosition(note.x);
    note.y = clampPersonalNotePosition(note.y);
    card.style.width = `${width}px`;
    card.style.height = `${height}px`;
    card.style.left = `${note.x}px`;
    card.style.top = `${note.y}px`;
    sizePersonalNotesBoard();
  };
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    card.classList.remove("is-resizing");
    if (!resized) return;
    note.updatedAt = new Date().toISOString();
    state.personalNotesDirty = true;
    schedulePersonalNotesSave();
    trackFeature("always_notes.resize");
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

function startPersonalNoteImageResize(event, card, handle) {
  if (!handle || card.classList.contains("is-collapsed")) return;
  const note = state.personalNotes.notes.find(item => item.id === card.dataset.personalNoteId);
  const images = personalNoteAssets(note);
  const imageIndex = Number(handle.dataset.noteImageResize);
  const asset = images[imageIndex];
  const figure = handle.closest("[data-note-image-index]");
  if (!note || !asset || !figure) return;
  event.preventDefault();
  event.stopPropagation();
  bringPersonalNoteToFront(note.id, card);
  const startX = event.clientX;
  const startY = event.clientY;
  const zoom = pawletZoom();
  const { width: originWidth, height: originHeight } = pawletUnzoomedSize(figure);
  const maxWidth = Math.max(PERSONAL_NOTE_IMAGE_MIN_WIDTH, Math.min(PERSONAL_NOTE_IMAGE_MAX_WIDTH, card.clientWidth - 24));
  let resized = false;
  figure.classList.add("is-resizing");
  // Images in a text note keep their shape: dragging the corner sets the width
  // (either direction of the drag works) and the height follows.
  const aspect = originHeight / originWidth || 1;
  const move = moveEvent => {
    const dx = (moveEvent.clientX - startX) / zoom;
    const dy = (moveEvent.clientY - startY) / zoom / aspect;
    const width = clampPersonalNoteSize(originWidth + (Math.abs(dx) > Math.abs(dy) ? dx : dy), PERSONAL_NOTE_IMAGE_MIN_WIDTH, maxWidth, originWidth);
    resized ||= width !== Math.round(originWidth);
    asset.width = width;
    asset.height = clampPersonalNoteSize(width * aspect, PERSONAL_NOTE_IMAGE_MIN_HEIGHT, PERSONAL_NOTE_IMAGE_MAX_HEIGHT, PERSONAL_NOTE_IMAGE_MIN_HEIGHT);
    figure.style.width = `${width}px`;
  };
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    figure.classList.remove("is-resizing");
    if (!resized) return;
    note.images = images;
    note.updatedAt = new Date().toISOString();
    state.personalNotesDirty = true;
    schedulePersonalNotesSave();
    trackFeature("always_notes.image_resize");
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

function togglePersonalNoteCollapsed(id, card, button) {
  const note = state.personalNotes.notes.find(item => item.id === id);
  if (!note) return;
  if (!note.collapsed) {
    const rect = pawletUnzoomedSize(card);
    note.width = clampPersonalNoteSize(rect.width, PERSONAL_NOTE_CARD_MIN_WIDTH, PERSONAL_NOTE_CARD_MAX_SIZE, PERSONAL_NOTE_CARD_WIDTH);
    note.height = clampPersonalNoteSize(rect.height, PERSONAL_NOTE_CARD_MIN_HEIGHT, PERSONAL_NOTE_CARD_MAX_SIZE, PERSONAL_NOTE_CARD_HEIGHT);
  }
  note.collapsed = !note.collapsed;
  note.updatedAt = new Date().toISOString();
  card.classList.toggle("is-collapsed", note.collapsed);
  card.style.width = `${note.width}px`;
  card.style.height = `${note.collapsed ? 38 : note.height}px`;
  button.textContent = note.collapsed ? "+" : "-";
  button.setAttribute("aria-label", `${note.collapsed ? "Expand" : "Collapse"} note`);
  button.title = `${note.collapsed ? "Expand" : "Collapse"} note`;
  state.personalNotesDirty = true;
  schedulePersonalNotesSave();
  trackFeature("always_notes.collapse");
}

async function deletePersonalNote(id) {
  const note = state.personalNotes.notes.find(item => item.id === id);
  if (!note || !confirm("Delete this note?")) return;
  state.personalNotes.notes = state.personalNotes.notes.filter(item => item.id !== id);
  state.personalNotesDirty = true;
  renderPersonalNotes();
  schedulePersonalNotesSave(0);
  trackFeature("always_notes.delete");
  await deletePawletAssets(note.images);
}

// --- Pawlet search ---------------------------------------------------------
// Type to list matching notes; click one (or press Enter for the top match)
// to scroll the board to it. Enter again goes to the next match.

const pawletSearch = { results: [], active: 0, jumped: -1 };

function pawletSearchOpen(open) {
  const show = Boolean(open) && Boolean(els.pawletSearchInput.value.trim());
  els.pawletSearchResults.classList.toggle("hidden", !show);
  els.pawletSearchInput.setAttribute("aria-expanded", String(show));
}

function updatePawletSearchCount() {
  const total = pawletSearch.results.length;
  let label = "";
  if (els.pawletSearchInput.value.trim()) {
    if (!total) label = "None";
    else if (pawletSearch.jumped >= 0) label = `${pawletSearch.jumped + 1} of ${total}`;
    else label = String(total);
  }
  els.pawletSearchCount.textContent = label;
}

function renderPawletSearchResults() {
  const terms = searchTerms(els.pawletSearchInput.value);
  const { results, active } = pawletSearch;
  els.pawletSearchResults.innerHTML = results.length
    ? results.map(({ note, snippet }, index) => `
      <button class="pawlet-search-result ${index === active ? "is-active" : ""}" type="button" role="option" aria-selected="${index === active}" data-pawlet-search-index="${index}">
        <span class="pawlet-search-swatch" data-note-color="${note.color}" aria-hidden="true"></span>
        <span class="pawlet-search-text">
          <strong>${markPawletTerms(note.title, terms, escapeHtml)}</strong>
          ${snippet ? `<span>${markPawletTerms(snippet, terms, escapeHtml)}</span>` : ""}
        </span>
      </button>
    `).join("")
    : '<div class="pawlet-search-empty">No notes match</div>';
  els.pawletSearchResults.querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
}

function runPawletSearch() {
  pawletSearch.results = searchPawletNotes(state.personalNotes.notes, els.pawletSearchInput.value);
  pawletSearch.active = 0;
  pawletSearch.jumped = -1;
  renderPawletSearchResults();
  updatePawletSearchCount();
  pawletSearchOpen(true);
  applyPawletSearchHighlights();
}

function clearPawletSearch() {
  els.pawletSearchInput.value = "";
  pawletSearch.results = [];
  pawletSearch.active = 0;
  pawletSearch.jumped = -1;
  els.pawletSearchResults.innerHTML = "";
  updatePawletSearchCount();
  pawletSearchOpen(false);
  applyPawletSearchHighlights();
}

function movePawletSearchActive(step) {
  const total = pawletSearch.results.length;
  if (!total) return;
  pawletSearch.active = (pawletSearch.active + step + total) % total;
  renderPawletSearchResults();
  pawletSearchOpen(true);
}

function jumpToPawletSearchResult(index) {
  const result = pawletSearch.results[index];
  if (!result) return;
  pawletSearch.active = index;
  pawletSearch.jumped = index;
  updatePawletSearchCount();
  pawletSearchOpen(false);
  jumpToPawletNote(result.note.id);
  trackFeature("always_notes.search_jump");
}

// Marks every search word inside the notes on the board (CSS Custom
// Highlight API; skipped quietly where the browser lacks it).
function applyPawletSearchHighlights() {
  const highlights = globalThis.CSS?.highlights;
  if (!highlights || typeof Highlight === "undefined") return;
  const terms = state.alwaysNotesOpen ? searchTerms(els.pawletSearchInput?.value || "") : [];
  if (!terms.length) {
    highlights.delete("pawlet-search");
    return;
  }
  const ranges = [];
  const walker = document.createTreeWalker(els.personalNotesBoard, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const lower = node.nodeValue.toLowerCase();
    for (const term of terms) {
      let from = 0;
      while (from < lower.length) {
        const index = lower.indexOf(term, from);
        if (index < 0) break;
        const range = new Range();
        range.setStart(node, index);
        range.setEnd(node, index + term.length);
        ranges.push(range);
        from = index + term.length;
      }
    }
  }
  highlights.set("pawlet-search", new Highlight(...ranges));
}

function jumpToPawletNote(id) {
  const note = state.personalNotes.notes.find(item => item.id === id);
  let card = els.personalNotesBoard.querySelector(`[data-personal-note-id="${CSS.escape(id)}"]`);
  if (!note || !card) return;
  if (note.collapsed) {
    const button = card.querySelector("[data-note-collapse]");
    if (button) togglePersonalNoteCollapsed(id, card, button);
  }
  bringPersonalNoteToFront(id, card);
  // Small zoom makes a note hard to read, so come back to 100% first.
  if (pawletZoom() < 0.8) applyPawletZoom(1);
  const zoom = pawletZoom();
  const canvas = els.personalNotesCanvas;
  const pad = 28;
  const width = note.width * zoom;
  const height = (note.collapsed ? 38 : note.height) * zoom;
  const left = width + pad * 2 <= canvas.clientWidth
    ? note.x * zoom - (canvas.clientWidth - width) / 2
    : note.x * zoom - pad;
  const top = height + pad * 2 <= canvas.clientHeight
    ? note.y * zoom - (canvas.clientHeight - height) / 3
    : note.y * zoom - pad;
  sizePersonalNotesBoard({ reachX: Math.max(0, left), reachY: Math.max(0, top) });
  const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  canvas.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: smooth ? "smooth" : "auto" });
  schedulePawletMinimap();
  scrollPawletNoteToMatch(card);
  card.classList.remove("is-search-hit");
  void card.offsetWidth;
  card.classList.add("is-search-hit");
  window.clearTimeout(card.__searchHitTimer);
  card.__searchHitTimer = window.setTimeout(() => card.classList.remove("is-search-hit"), 1800);
}

// Long notes scroll inside themselves: bring the first match into view.
function scrollPawletNoteToMatch(card) {
  const scroller = card.querySelector(".personal-note-content");
  const terms = searchTerms(els.pawletSearchInput.value);
  if (!scroller || !terms.length) return;
  const walker = document.createTreeWalker(scroller, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const lower = node.nodeValue.toLowerCase();
    const index = Math.min(...terms.map(term => lower.indexOf(term)).filter(at => at >= 0));
    if (!Number.isFinite(index)) continue;
    const range = new Range();
    range.setStart(node, index);
    range.setEnd(node, index + 1);
    const zoom = pawletZoom();
    const offset = (range.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / zoom;
    if (offset < 0 || offset > scroller.clientHeight - 24) {
      scroller.scrollTop = Math.max(0, scroller.scrollTop + offset - scroller.clientHeight / 3);
    }
    return;
  }
}

els.pawletSearchInput.addEventListener("input", debounce(runPawletSearch, 120));
els.pawletSearchInput.addEventListener("focus", () => {
  if (els.pawletSearchInput.value.trim() && pawletSearch.jumped < 0) pawletSearchOpen(true);
});
els.pawletSearchInput.addEventListener("blur", () => pawletSearchOpen(false));
els.pawletSearchInput.addEventListener("keydown", event => {
  const listOpen = !els.pawletSearchResults.classList.contains("hidden");
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!listOpen && els.pawletSearchInput.value.trim()) {
      pawletSearchOpen(true);
      renderPawletSearchResults();
      return;
    }
    movePawletSearchActive(event.key === "ArrowDown" ? 1 : -1);
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    if (!pawletSearch.results.length) return;
    const index = listOpen || pawletSearch.jumped < 0
      ? pawletSearch.active
      : (pawletSearch.jumped + (event.shiftKey ? -1 : 1) + pawletSearch.results.length) % pawletSearch.results.length;
    jumpToPawletSearchResult(index);
    return;
  }
  if (event.key === "Escape") {
    if (listOpen) {
      event.stopPropagation();
      pawletSearchOpen(false);
    } else if (els.pawletSearchInput.value) {
      event.stopPropagation();
      clearPawletSearch();
    }
  }
});
els.pawletSearchInput.addEventListener("search", () => {
  if (!els.pawletSearchInput.value) clearPawletSearch();
});
// Keep focus in the box while picking a result with the mouse.
els.pawletSearchResults.addEventListener("mousedown", event => event.preventDefault());
els.pawletSearchResults.addEventListener("click", event => {
  const row = event.target.closest("[data-pawlet-search-index]");
  if (row) jumpToPawletSearchResult(Number(row.dataset.pawletSearchIndex));
});

function setAlwaysNotesOpen(open) {
  state.alwaysNotesOpen = Boolean(open);
  if (state.alwaysNotesOpen) setShorthandOpen(false);
  els.alwaysNotesPopover.classList.toggle("hidden", !state.alwaysNotesOpen);
  els.alwaysNotesBtn.setAttribute("aria-expanded", String(state.alwaysNotesOpen));
  if (state.alwaysNotesOpen) {
    state.personalNotePasteTargetId = "";
    restorePawletZoom();
    renderPersonalNotes();
    if (state.personalNotes.notes.some(note => personalNoteAssets(note).length)) {
      ensureGuidelineFileToken()
        .then(() => {
          if (state.alwaysNotesOpen) refreshPawletImageSources();
        })
        .catch(error => console.warn("Pawlet image access could not be refreshed.", error));
    }
    trackFeature("always_notes.open");
  } else {
    pawletSearchOpen(false);
    applyPawletSearchHighlights();
    Promise.resolve(savePersonalNotes()).then(sweepPawletAssets).catch(() => {});
  }
}

function openPawletImageLightbox(image) {
  const card = image.closest("[data-personal-note-id]");
  const noteTitle = card?.querySelector("[data-note-title]")?.value?.trim();
  const caption = image.alt?.trim() || noteTitle || "Pawlet image";
  els.pawletImageLightboxImage.src = image.currentSrc || image.src;
  els.pawletImageLightboxImage.alt = caption;
  els.pawletImageLightboxCaption.textContent = caption;
  if (!els.pawletImageLightbox.open) els.pawletImageLightbox.showModal();
  trackFeature("always_notes.image_view");
}

function closePawletImageLightbox() {
  if (els.pawletImageLightbox.open) els.pawletImageLightbox.close();
}

function updateReportNoteButton() {
  const hasNote = Boolean(reportNoteText(state.selectedWorklogReport?.id));
  els.quickReportNoteBtn.classList.toggle("has-note", hasNote);
  els.quickReportNoteDot.classList.toggle("hidden", !hasNote);
}

function setReportNotePopoverOpen(open) {
  const canOpen = Boolean(state.selectedWorklogReport);
  state.reportNotePopoverOpen = Boolean(open && canOpen);
  els.reportNotePopover.classList.toggle("hidden", !state.reportNotePopoverOpen);
  els.quickReportNoteBtn.setAttribute("aria-expanded", String(state.reportNotePopoverOpen));
  if (state.reportNotePopoverOpen) {
    els.reportPersonalNoteInput.value = reportNoteText(state.selectedWorklogReport.id);
    setReportNotesStatus(els.reportPersonalNoteInput.value ? "Saved" : "");
    trackFeature("report_note.open");
    window.setTimeout(() => els.reportPersonalNoteInput.focus(), 0);
  }
}

function openReportNote(reportId = "") {
  if (reportId && state.selectedWorklogReport?.id !== reportId) selectWorklogReport(reportId);
  setReportNotePopoverOpen(true);
}

async function ensureGuidelineFileToken() {
  if (!state.auth?.token) return "";
  if (state.guidelineFileToken && Date.now() < state.guidelineFileTokenExpiresAt) return state.guidelineFileToken;
  const response = await authenticatedFetch(`${POCKETBASE_URL.replace(/\/$/, "")}/api/files/token`, { method: "POST" });
  if (!response.ok) {
    console.warn("Protected file token unavailable.", await response.text());
    return "";
  }
  const data = await response.json();
  state.guidelineFileToken = data.token || "";
  state.guidelineFileTokenExpiresAt = Date.now() + 90 * 1000;
  return state.guidelineFileToken;
}

async function pbUploadFiles(collection, id, field, files) {
  const formData = new FormData();
  [...files].forEach(file => formData.append(`${field}+`, file));
  const response = await authenticatedFetch(`${API}/${collection}/records/${id}`, {
    method: "PATCH",
    body: formData
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

function pbFileUrl(collection, recordId, filename) {
  return `${POCKETBASE_URL.replace(/\/$/, "")}/api/files/${collection}/${recordId}/${encodeURIComponent(filename)}`;
}

async function loadPersonalDictionary() {
  state.userSettingsId = "";
  state.personalDictionary = new Set(readLocalPersonalDictionary());
  try {
    const filter = `owner="${state.auth?.user?.id || ""}" && key="personalDictionary"`;
    const data = await pbList("user_settings", {
      perPage: 1,
      filter,
      fields: "id,value"
    });
    const record = data.items?.[0];
    state.loadedSettingKeys.add("personalDictionary");
    if (!record) return;
    state.userSettingsId = record.id;
    const words = Array.isArray(record.value?.words) ? record.value.words : [];
    state.personalDictionary = new Set(words.map(normalizeDictionaryWord).filter(Boolean));
    writeLocalPersonalDictionary();
  } catch (error) {
    console.warn("Personal dictionary sync unavailable; using local cache.", error);
  }
}

async function savePersonalDictionary() {
  const value = { words: [...state.personalDictionary].sort() };
  writeLocalPersonalDictionary(value.words);
  try {
    if (state.userSettingsId) {
      await pbUpdate("user_settings", state.userSettingsId, { value });
      return;
    }
    assertSettingLoaded("personalDictionary");
    const created = await pbCreate("user_settings", {
      owner: state.auth?.user?.id || "",
      key: "personalDictionary",
      value
    });
    state.userSettingsId = created.id;
  } catch (error) {
    console.warn("Personal dictionary saved locally only.", error);
  }
}

async function addPersonalDictionaryWord(word, editor = document.activeElement) {
  const clean = normalizeDictionaryWord(word);
  if (!clean) return;
  state.personalDictionary.add(clean);
  await savePersonalDictionary();
  [els.templateTextEditor, els.reportTextEditor].forEach(item => {
    updateProofing(item, { fallback: document.activeElement !== item });
  });
  showToast("Added to dictionary", clean);
}

function optionList(values, allLabel) {
  return [`<option value="">${allLabel}</option>`]
    .concat(values.filter(Boolean).map(value => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`))
    .join("");
}

function beginDataLoad(key) {
  const epoch = (state.dataLoadEpochs[key] || 0) + 1;
  state.dataLoadEpochs[key] = epoch;
  return { epoch, owner: state.auth?.user?.id || "" };
}

function isCurrentDataLoad(key, request) {
  return state.dataLoadEpochs[key] === request.epoch
    && (state.auth?.user?.id || "") === request.owner;
}

function invalidateDataLoads() {
  Object.keys(state.dataLoadEpochs).forEach(key => {
    state.dataLoadEpochs[key] += 1;
  });
}

async function loadFacets() {
  const request = beginDataLoad("facets");
  const records = [];
  for (let page = 1; page < 80; page += 1) {
    const data = await pbList("old_reports", {
      page,
      perPage: 500,
      fields: "modality,topic,bodyPart"
    });
    records.push(...data.items);
    if (page >= data.totalPages) break;
  }
  if (!isCurrentDataLoad("facets", request)) return false;
  state.oldFacetRecords = records;
  updateFilterOptions("old");
  renderWriterOldChips();
  await loadTemplateFacets();
  return true;
}

async function loadTemplateFacets() {
  const request = beginDataLoad("templateFacets");
  const data = await pbList("templates", {
    page: 1,
    perPage: 500,
    sort: "modality,topic,bodyPart",
    fields: "modality,topic,bodyPart"
  });
  if (!isCurrentDataLoad("templateFacets", request)) return false;
  state.templateFacetRecords = data.items;
  updateFilterOptions("template");
  updateEditorDatalists("template");
  return true;
}

function routeState() {
  const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const mode = ROUTE_MODES[parts[0]] || "builder";
  const referenceTab = mode === "writer" ? (ROUTE_REFERENCES[parts[1]] || "templates") : state.referenceTab;
  const validMode = Boolean(ROUTE_MODES[parts[0]]);
  const validChild = mode !== "writer" || !parts[1] || Boolean(ROUTE_REFERENCES[parts[1]]);
  return { mode, referenceTab, valid: validMode && validChild && parts.length <= (mode === "writer" ? 2 : 1) };
}

function routeUrl(mode = state.mode, referenceTab = state.referenceTab) {
  const root = MODE_ROUTES[mode] || MODE_ROUTES.builder;
  const child = mode === "writer" ? REFERENCE_ROUTES[referenceTab] || REFERENCE_ROUTES.templates : "";
  return `#/${root}${child ? `/${child}` : ""}`;
}

function updateRoute(mode = state.mode, referenceTab = state.referenceTab, replace = false) {
  const target = routeUrl(mode, referenceTab);
  if (window.location.hash === target) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", target);
}

function syncRouteFromLocation(options = {}) {
  const route = routeState();
  if (options.force || state.mode !== route.mode) {
    showMode(route.mode, { updateRoute: false, loadData: options.loadData });
  }
  if (route.mode === "writer" && (options.force || state.referenceTab !== route.referenceTab)) {
    showReferenceTab(route.referenceTab, { updateRoute: false });
  }
  if (!route.valid || !window.location.hash) updateRoute(route.mode, route.referenceTab, options.replace !== false);
}

function loadViewData(promise, label) {
  Promise.resolve(promise).catch(error => {
    if (error instanceof AuthSessionError) return;
    console.error(`${label} could not be loaded.`, error);
    if (error?.offlineCopyShown) return;
    showToast(`${label} unavailable`, "Check the connection and try again.", "error");
  });
}

async function loadInitialWorkspaceData(labels = null, { quiet = false } = {}) {
  const loaders = {
    filters: loadFacets,
    "old reports": loadOldReports,
    templates: loadTemplates,
    "work log": loadWorkLog
  };
  const loads = (labels || Object.keys(loaders)).map(label => [label, loaders[label]()]);
  const results = await Promise.allSettled(loads.map(([, promise]) => promise));
  const authFailure = results.find(result => result.status === "rejected" && result.reason instanceof AuthSessionError);
  if (authFailure) throw authFailure.reason;
  const failures = results
    .map((result, index) => ({ result, label: loads[index][0] }))
    .filter(item => item.result.status === "rejected");
  failures.forEach(item => console.error(`${item.label} could not be loaded.`, item.result.reason));
  state.failedWorkspaceLoads = failures.map(item => item.label);
  if (failures.length && !quiet) {
    showToast(
      "Some data is unavailable",
      `${failures.map(item => item.label).join(", ")} will retry automatically.`,
      "error"
    );
  }
  return failures.length === 0;
}

function missingSettingLoaders() {
  return [
    ["personalDictionary", loadPersonalDictionary],
    [REPORT_NOTES_SETTINGS_KEY, loadReportNotes],
    [PERSONAL_NOTES_SETTINGS_KEY, loadPersonalNotes],
    [TEMPLATE_ORDER_SETTINGS_KEY, loadTemplateOrder],
    [SHORTHAND_SETTINGS_KEY, loadShorthands],
    [FEATURE_USAGE_SETTINGS_KEY, loadFeatureUsage],
    [FOLLOW_UP_KEY_PREFIX, loadFollowUps]
  ].filter(([key]) => !state.loadedSettingKeys.has(key));
}

// Re-run any per-user settings load that failed (e.g. on a weak connection)
// so saves are unblocked and synced data appears once the network recovers.
async function reloadMissingSettings() {
  await Promise.all(missingSettingLoaders().map(([, load]) => load()));
}

// Feature usage is background bookkeeping, so it never holds up the retry.
function workspaceIncomplete() {
  return state.failedWorkspaceLoads.length > 0
    || missingSettingLoaders().some(([key]) => key !== FEATURE_USAGE_SETTINGS_KEY);
}

// A weak connection often stays "online", so the online event never fires
// and nothing retried what failed at startup; users had to sign out and back
// in. Keep retrying failed loads with backoff until everything has loaded.
function scheduleWorkspaceRetry() {
  if (state.workspaceRetryTimer || !workspaceIncomplete()) return;
  const delay = Math.min(60000, 5000 * 2 ** state.workspaceRetryAttempt);
  state.workspaceRetryAttempt += 1;
  state.workspaceRetryTimer = window.setTimeout(async () => {
    state.workspaceRetryTimer = 0;
    if (!state.auth?.token || state.startupPending) return;
    if (typeof navigator === "undefined" || navigator.onLine !== false) {
      try {
        await retryFailedWorkspaceLoads();
      } catch (error) {
        if (error instanceof AuthSessionError) return;
        console.warn("Workspace retry failed.", error);
      }
    }
    if (!workspaceIncomplete()) {
      state.workspaceRetryAttempt = 0;
      showToast("Workspace loaded", "Everything that failed to load earlier is now available.", "info");
      return;
    }
    scheduleWorkspaceRetry();
  }, delay);
}

async function retryFailedWorkspaceLoads() {
  await refreshAuthSession();
  await Promise.all([
    reloadMissingSettings(),
    state.failedWorkspaceLoads.length
      ? loadInitialWorkspaceData(state.failedWorkspaceLoads, { quiet: true })
      : null
  ]);
}

async function reloadActiveView() {
  if (state.mode === "builder") {
    await Promise.all([loadFacets(), loadOldReports(), loadTemplates()]);
    return;
  }
  if (state.mode === "writer") {
    await loadTemplates();
    return;
  }
  if (state.mode === "worklog" || state.mode === "interesting") {
    await loadWorkLog();
    return;
  }
}

function showMode(mode, options = {}) {
  closeWriterOldReport();
  if (!MODE_ROUTES[mode]) mode = "builder";
  if (mode !== "writer") setReferenceDrawer(false);
  state.mode = mode;
  [
    [els.builderModeBtn, "builder"],
    [els.writerModeBtn, "writer"],
    [els.worklogModeBtn, "worklog"],
    [els.interestingModeBtn, "interesting"]
  ].forEach(([link, linkMode]) => {
    const active = mode === linkMode;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  els.builderView.classList.toggle("hidden", mode !== "builder");
  els.writerView.classList.toggle("hidden", mode !== "writer");
  els.worklogView.classList.toggle("hidden", mode !== "worklog" && mode !== "interesting");
  els.builderTopbarContext.classList.toggle("hidden", mode !== "builder");
  els.writerTopbarContext.classList.toggle("hidden", mode !== "writer");
  els.worklogTopbarContext.classList.toggle("hidden", mode !== "worklog");
  els.interestingTopbarContext.classList.toggle("hidden", mode !== "interesting");
  els.worklogSummary.classList.toggle("hidden", mode !== "worklog");
  els.worklogMain.classList.toggle("hidden", mode !== "worklog");
  els.interestingCasesMain.classList.toggle("hidden", mode !== "interesting");
  if (mode === "writer" && options.loadData !== false) {
    loadViewData(loadTemplates(), "Templates");
  }
  if ((mode === "worklog" || mode === "interesting") && options.loadData !== false) {
    loadViewData(loadWorkLog(), mode === "interesting" ? "Interesting Cases" : "Work Log");
  }
  document.title = `PawPlate · ${{
    builder: "Template Builder",
    writer: "Report Writer",
    worklog: "Work Log",
    interesting: "Interesting Cases"
  }[mode]}`;
  if (options.updateRoute !== false) updateRoute(mode);
  updateTopbarCrowding();
}

function skeletonRows(count = 6) {
  return Array.from({ length: count }, () => '<div class="skeleton-row" aria-hidden="true"></div>').join("");
}

function setListLoading(listEl, isFirstLoad) {
  if (!listEl) return;
  listEl.setAttribute("aria-busy", "true");
  if (isFirstLoad) {
    listEl.innerHTML = skeletonRows();
  } else {
    listEl.classList.add("is-updating");
  }
}

function clearListLoading(listEl) {
  if (!listEl) return;
  listEl.removeAttribute("aria-busy");
  listEl.classList.remove("is-updating");
}

function hasOldFilters() {
  return Boolean(
    els.oldSearchInput.value.trim()
    || els.oldModalityFilter.value
    || els.oldTopicFilter.value
    || els.oldBodyPartFilter.value
    || els.oldTypeFilter.value
    || els.oldDateFilter.value.trim()
    || els.oldInterestingFilter.checked
  );
}

function hasTemplateFilters() {
  return Boolean(
    els.templateSearchInput.value.trim()
    || els.templateModalityFilter.value
    || els.templateTopicFilter.value
    || els.templateBodyPartFilter.value
  );
}

function clearOldFilters() {
  els.oldSearchInput.value = "";
  els.oldModalityFilter.value = "";
  els.oldTopicFilter.value = "";
  els.oldBodyPartFilter.value = "";
  els.oldTypeFilter.value = "";
  els.oldDateFilter.value = "";
  els.oldInterestingFilter.checked = false;
  updateFilterOptions("old");
  state.selectedOldReport = null;
  loadViewData(loadOldReports(), "Old Reports");
}

function clearTemplateFilters() {
  els.templateSearchInput.value = "";
  els.templateModalityFilter.value = "";
  els.templateTopicFilter.value = "";
  els.templateBodyPartFilter.value = "";
  updateFilterOptions("template");
  loadViewData(loadTemplates(), "Templates");
}

function oldReportFilter() {
  const clauses = [];
  const query = els.oldSearchInput.value.trim();
  if (query) {
    const q = escapeFilter(query);
    clauses.push(`(title~"${q}" || report~"${q}" || keywords~"${q}" || bodyPart~"${q}" || topic~"${q}" || modality~"${q}")`);
  }
  if (els.oldModalityFilter.value) clauses.push(`modality="${escapeFilter(els.oldModalityFilter.value)}"`);
  if (els.oldTopicFilter.value) clauses.push(`topic="${escapeFilter(els.oldTopicFilter.value)}"`);
  if (els.oldBodyPartFilter.value) clauses.push(`bodyPart="${escapeFilter(els.oldBodyPartFilter.value)}"`);
  if (els.oldTypeFilter.value) clauses.push(`kind="${escapeFilter(els.oldTypeFilter.value)}"`);
  if (els.oldDateFilter.value.trim()) clauses.push(`sourceDate~"${escapeFilter(els.oldDateFilter.value.trim())}"`);
  if (els.oldInterestingFilter.checked) clauses.push("isInteresting=true");
  return clauses.join(" && ");
}

async function loadOldReports() {
  const request = beginDataLoad("oldReports");
  const query = els.oldSearchInput.value.trim();
  setListLoading(els.oldReportList, !state.oldReports.length && !state.oldReportsError);
  try {
    const data = await pbList("old_reports", {
      page: 1,
      perPage: 80,
      sort: "-created",
      filter: oldReportFilter(),
      fields: "id,title,modality,topic,bodyPart,kind,keywords,report,sourceType,sourceDate,note,isInteresting,owner"
    });
    if (!isCurrentDataLoad("oldReports", request)) return false;
    state.oldReports = data.items;
    state.oldReportsError = "";
    renderOldReports(query);
    if (!state.selectedOldReport && data.items.length) selectOldReport(data.items[0].id);
    return true;
  } catch (error) {
    if (!isCurrentDataLoad("oldReports", request)) return false;
    state.oldReportsError = friendlyErrorMessage(error);
    renderOldReports(query);
    throw error;
  } finally {
    clearListLoading(els.oldReportList);
  }
}

function renderOldReports(query = els.oldSearchInput.value.trim()) {
  if (state.oldReportsError) {
    els.oldReportList.innerHTML = `<div class="list-error" role="alert">
      <strong>Old reports unavailable</strong>
      <span>${escapeHtml(state.oldReportsError)} Check the connection and try again.</span>
      <button type="button" data-retry="old-reports">Retry</button>
    </div>`;
    return;
  }
  if (!state.oldReports.length) {
    els.oldReportList.innerHTML = hasOldFilters()
      ? `<div class="empty">No matches for these filters. Try fewer words or clear the filters.
        <br><button type="button" data-clear-filters="old-reports">Clear filters</button></div>`
      : `<div class="empty">Search old reports from the Excel corpus. Saved full reports will appear here too.</div>`;
    return;
  }
  const scrollTop = els.oldReportList.scrollTop;
  els.oldReportList.innerHTML = state.oldReports.map((item, index) => `
    <button class="result-item ${state.selectedOldReport?.id === item.id ? "active" : ""}" data-old-id="${item.id}" type="button">
      <span class="result-no">${index + 1}.</span>
      <span>
        <span class="result-title">${highlight(item.title || "Untitled", query)}${item.isInteresting ? '<span class="interesting-badge">Interesting</span>' : ""}</span>
        <span class="result-meta">${escapeHtml(item.modality || "Modality")} / ${escapeHtml(item.topic || "Topic")} / ${escapeHtml(item.bodyPart || "Body part")}</span>
        <span class="result-snippet">${highlight(snippet(item.report, query), query)}</span>
      </span>
    </button>
  `).join("");
  els.oldReportList.scrollTop = scrollTop;
}

function selectOldReport(id) {
  const report = state.oldReports.find(item => item.id === id);
  if (!report) return;
  state.selectedOldReport = report;
  els.oldPreviewTitle.textContent = report.title || "Untitled";
  els.oldPreviewText.innerHTML = reportHtml(report.report);
  renderOldReports();
}

// Report Writer "Old Reports" tab: a quick look at how others worded similar
// cases while writing. Every search word must match somewhere, so
// "CT appendicitis perforated" narrows instead of matching the literal phrase.
function renderWriterOldChips() {
  const modalities = valuesFrom(state.oldFacetRecords, "modality");
  if (state.writerOld.modality && !modalities.includes(state.writerOld.modality)) state.writerOld.modality = "";
  setSelectOptions(els.writerOldModalitySelect, modalities, "All modalities", state.writerOld.modality);
  els.writerOldSourceSelect.value = state.writerOld.source;
}

function writerOldQuery() {
  return els.writerOldSearchInput.value.trim();
}

function writerOldFilter() {
  const clauses = writerOldQuery().split(/\s+/).filter(Boolean).slice(0, 8).map(term => {
    const q = escapeFilter(term);
    return `(title~"${q}" || report~"${q}" || keywords~"${q}" || bodyPart~"${q}" || topic~"${q}" || modality~"${q}")`;
  });
  if (state.writerOld.modality) clauses.push(`modality="${escapeFilter(state.writerOld.modality)}"`);
  if (state.writerOld.source) clauses.push(`kind="${escapeFilter(state.writerOld.source)}"`);
  return clauses.join(" && ");
}

async function loadWriterOldReports() {
  const request = beginDataLoad("writerOldReports");
  setListLoading(els.writerOldList, !state.writerOld.reports.length && !state.writerOld.error);
  try {
    const data = await pbList("old_reports", {
      page: 1,
      perPage: 40,
      sort: "-created",
      filter: writerOldFilter(),
      fields: "id,title,modality,topic,bodyPart,kind,keywords,report,sourceDate,isInteresting"
    });
    if (!isCurrentDataLoad("writerOldReports", request)) return false;
    state.writerOld.reports = data.items;
    state.writerOld.error = "";
    state.writerOld.loaded = true;
    renderWriterOldReports();
    return true;
  } catch (error) {
    if (!isCurrentDataLoad("writerOldReports", request)) return false;
    state.writerOld.error = friendlyErrorMessage(error);
    renderWriterOldReports();
    throw error;
  } finally {
    clearListLoading(els.writerOldList);
  }
}

function renderWriterOldReports() {
  const query = writerOldQuery();
  if (state.writerOld.error) {
    els.writerOldList.innerHTML = `<div class="list-error" role="alert">
      <strong>Old reports unavailable</strong>
      <span>${escapeHtml(state.writerOld.error)} Check the connection and try again.</span>
      <button type="button" data-retry="writer-old">Retry</button>
    </div>`;
  } else if (!state.writerOld.reports.length) {
    els.writerOldList.innerHTML = query || state.writerOld.modality
      ? '<div class="empty">No matches. Try fewer words, another modality, or include your own reports.</div>'
      : '<div class="empty">Type a diagnosis or finding to see how others reported it.</div>';
  } else {
    const scrollTop = els.writerOldList.scrollTop;
    els.writerOldList.innerHTML = state.writerOld.reports.map((item, index) => `
      <button class="result-item ${state.writerOld.selectedId === item.id ? "active" : ""}" data-writer-old-id="${item.id}" type="button">
        <span class="result-no">${index + 1}.</span>
        <span>
          <span class="result-title">${highlight(item.title || "Untitled", query)}${item.isInteresting ? '<span class="interesting-badge">Interesting</span>' : ""}</span>
          <span class="result-meta">${escapeHtml(writerOldMeta(item))}</span>
          <span class="result-snippet">${highlight(snippet(item.report, query), query)}</span>
        </span>
      </button>
    `).join("");
    els.writerOldList.scrollTop = scrollTop;
  }
}

function writerOldMeta(item) {
  return [item.modality || "Modality", item.bodyPart || item.topic || "Body part", item.sourceDate].filter(Boolean).join(" / ");
}

// Wrap search words in <mark> inside the rendered report so the sentence
// being looked for stands out; text nodes only, so markup stays intact.
function markTerms(container, query) {
  const terms = String(query || "").trim().split(/\s+/).filter(term => term.length > 1).map(escapeRegex);
  if (!terms.length) return;
  const pattern = new RegExp(`(${terms.join("|")})`, "gi");
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    if (!pattern.test(node.nodeValue)) return;
    pattern.lastIndex = 0;
    const holder = document.createElement("span");
    holder.innerHTML = escapeHtml(node.nodeValue).replace(pattern, "<mark>$1</mark>");
    node.replaceWith(...holder.childNodes);
  });
}

// The popup sits over the editor and leaves the Old Reports list visible,
// so other results can be opened without closing it.
function positionWriterOldPopover() {
  const pane = els.writerReferencePane.getBoundingClientRect();
  const right = window.innerWidth - pane.left + 8;
  const roomy = pane.width > 0 && pane.left - 20 >= 480 && !state.referenceDrawerOpen;
  els.writerOldPopover.style.right = roomy ? `${right}px` : "";
  els.writerOldPopover.classList.toggle("full-width", !roomy);
}

function openWriterOldReport(id) {
  const report = state.writerOld.reports.find(item => item.id === id);
  if (!report) return;
  state.writerOld.selectedId = id;
  renderWriterOldReports();
  els.writerOldPreviewTitle.textContent = report.title || "Untitled";
  els.writerOldPreviewMeta.textContent = writerOldMeta(report);
  els.writerOldPreviewText.innerHTML = reportHtml(report.report);
  markTerms(els.writerOldPreviewText, writerOldQuery());
  positionWriterOldPopover();
  els.writerOldPopover.classList.remove("hidden");
  els.writerOldPreviewText.scrollTop = 0;
  els.writerOldPreviewText.querySelector("mark")?.scrollIntoView({ block: "center" });
  trackFeature("writer_old_report.preview");
}

function closeWriterOldReport() {
  els.writerOldPopover.classList.add("hidden");
}

// Fill the search from the report being written: its keywords (or title)
// and modality. Returns false when the report has nothing to match on.
function matchWriterOldToReport() {
  const words = state.reportMeta.keywords.trim() || els.reportTitleInput.value.trim();
  const modality = els.reportModalityInput.value.trim().toLowerCase();
  if (!words && !modality) return false;
  els.writerOldSearchInput.value = words.replace(/[,;/]+/g, " ").replace(/\s+/g, " ").trim();
  state.writerOld.modality = valuesFrom(state.oldFacetRecords, "modality").find(value => value.toLowerCase() === modality) || "";
  renderWriterOldChips();
  return true;
}

function openWriterOldReports() {
  renderWriterOldChips();
  if (!writerOldQuery()) matchWriterOldToReport();
  if (!state.auth?.user?.id) return;
  if (!state.writerOld.loaded) {
    loadViewData(loadWriterOldReports(), "Old Reports");
  } else {
    renderWriterOldReports();
  }
}

// Prior report (Report Writer "Prior" tab): the prior pasted from PACS for
// the case being written, with GPT's key findings and the original shown
// with key sentences marked. It rides along in the working draft and is
// saved with the report as its own user_settings record (PRIOR_KEY_PREFIX +
// report id), so reopening the report or its Work Log preview shows it.
function setPrior(prior, { autosave = true } = {}) {
  state.priorRequest += 1;
  state.prior = prior || null;
  state.priorLoading = false;
  state.priorError = "";
  state.priorEditing = false;
  if (!prior && els.priorInput) els.priorInput.value = "";
  renderPrior();
  if (autosave) scheduleReportAutosave();
}

function priorStatusHtml() {
  const prior = state.prior;
  const removed = prior?.removed
    ? `<span class="prior-removed-note">${prior.removed} identifier${prior.removed === 1 ? "" : "s"} removed before sending.</span>`
    : "";
  if (state.priorLoading) return `<span class="prior-loading">Reading the prior...</span>${removed}`;
  if (state.priorError) {
    return `<span class="prior-error" role="alert">Highlights unavailable: ${escapeHtml(state.priorError)}</span>
      <button type="button" class="quiet-button" data-prior-retry>Retry</button>`;
  }
  if (prior && !prior.result) {
    return `<span>Not highlighted yet.</span> <button type="button" class="quiet-button" data-prior-retry>Highlight</button>`;
  }
  return removed;
}

function renderPrior() {
  if (!els.priorResult) return;
  const prior = state.prior;
  const pasting = !prior || state.priorEditing;
  els.priorPasteForm.classList.toggle("hidden", !pasting);
  els.priorResult.classList.toggle("hidden", pasting);
  els.editPriorBtn.classList.toggle("hidden", !prior);
  els.editPriorBtn.textContent = state.priorEditing ? "Back" : "Paste again";
  els.clearPriorBtn.classList.toggle("hidden", !prior);
  els.priorTabDot.classList.toggle("hidden", !prior);
  els.highlightPriorBtn.disabled = state.priorLoading;
  if (pasting) return;
  els.priorStatus.innerHTML = priorStatusHtml();
  els.priorStatus.classList.toggle("hidden", !els.priorStatus.innerHTML.trim());
  els.priorSummary.innerHTML = state.priorLoading ? "" : priorSummaryHtml(prior.result, { reviewed: prior.reviewed });
  els.priorOriginal.innerHTML = priorOriginalHtml(prior.text, state.priorLoading ? null : prior.result);
}

// Today's exam without any " - diagnosis" part of the title, so GPT knows
// which region matters without being steered by today's diagnosis.
function priorExamTitle() {
  const title = els.reportTitleInput.value.trim().replace(/^untitled.*$/i, "").split(" - ")[0].trim();
  return title || [els.reportModalityInput.value.trim(), state.reportMeta.bodyPart.trim()].filter(Boolean).join(" ");
}

async function highlightPrior(rawText) {
  const { text, removed } = cleanPriorText(rawText);
  if (!text) {
    showToast("Nothing to highlight", "Paste a prior report first.", "info");
    return false;
  }
  const keptRemoved = state.prior?.text === text ? Math.max(removed, state.prior.removed || 0) : removed;
  setPrior({ text, result: null, removed: keptRemoved, highlightedAt: "", reviewed: [] });
  const request = state.priorRequest;
  state.priorLoading = true;
  renderPrior();
  els.priorResult.scrollTop = 0;
  try {
    const output = await askOpenAI({
      instructions: PRIOR_PROMPT,
      input: priorInput(text, priorExamTitle()),
      schema: PRIOR_SCHEMA
    });
    if (request !== state.priorRequest) return false;
    const result = normalizePriorResult(output, text);
    if (!result) throw new Error("No highlights came back.");
    state.prior.result = result;
    state.prior.highlightedAt = new Date().toISOString();
    trackFeature("prior.highlight");
    return true;
  } catch (error) {
    if (request !== state.priorRequest) return false;
    console.warn("Prior highlights failed.", error);
    state.priorError = friendlyErrorMessage(error) || "Please try again.";
    return false;
  } finally {
    if (request === state.priorRequest) {
      state.priorLoading = false;
      renderPrior();
      scheduleReportAutosave();
    }
  }
}

// Adds a line at the report cursor. Before the report has been clicked the
// cursor sits at the very top, so it goes to the end instead.
function addPriorTextToReport(text) {
  const value = String(text || "").trim();
  if (!value) return;
  const editor = els.reportTextEditor;
  const tiptap = editor.__pawplateEditor;
  if (tiptap) {
    const chain = tiptap.chain();
    (tiptap.state.selection.from <= 1 ? chain.focus("end") : chain.focus())
      .insertContent(`<p>${escapeHtml(value)}</p>`)
      .run();
    updateProofing(editor, { fallback: false });
  } else {
    editor.focus();
    document.execCommand("insertText", false, `${value}\n`);
    updateProofing(editor);
  }
  scheduleReportAutosave();
}

// Refine (Report Writer "Refine" tab): a refined version of the report is
// pasted (e.g. from a Claude chat) and each changed stretch of lines is shown
// as a red/green diff to accept or skip. The changes are worked out again from
// the live report after every edit, so an accepted change simply drops out.
// The pasted text lives in memory only and is cleared with the report.
function clearRefine() {
  state.refine = null;
  state.refineEditing = false;
  state.refineSkipped.clear();
  state.refineResolved.clear();
  state.refineDrafts.clear();
  state.refineAccepted = 0;
  state.refineUndoDoc = null;
  if (els.refineInput) els.refineInput.value = "";
  renderRefine();
}

function startRefine(raw) {
  const lines = refinedLines(raw);
  if (!lines.length) {
    showToast("Nothing to compare", "Paste the refined report first.", "info");
    return false;
  }
  state.refine = { lines };
  state.refineEditing = false;
  state.refineSkipped.clear();
  state.refineResolved.clear();
  state.refineDrafts.clear();
  state.refineAccepted = 0;
  state.refineUndoDoc = null;
  renderRefine();
  els.refineResult.scrollTop = 0;
  trackFeature("refine.compare");
  return true;
}

let refineRenderTimer = 0;
function scheduleRefineRender() {
  if (!state.refine) return;
  window.clearTimeout(refineRenderTimer);
  refineRenderTimer = window.setTimeout(renderRefine, 180);
}

function currentRefineChanges() {
  if (!state.refine) return [];
  return refineChanges(editorLines(els.reportTextEditor), state.refine.lines)
    .filter(change => !state.refineSkipped.has(change.key) && !state.refineResolved.has(change.key));
}

function refineUndoAvailable() {
  const tiptap = els.reportTextEditor.__pawplateEditor;
  return Boolean(tiptap && state.refineUndoDoc && tiptap.state.doc === state.refineUndoDoc);
}

function renderRefine() {
  if (!els.refineResult) return;
  const pasting = !state.refine || state.refineEditing;
  els.refinePasteForm.classList.toggle("hidden", !pasting);
  els.refineResult.classList.toggle("hidden", pasting);
  els.editRefineBtn.classList.toggle("hidden", !state.refine);
  els.editRefineBtn.textContent = state.refineEditing ? "Back" : "Paste again";
  els.clearRefineBtn.classList.toggle("hidden", !state.refine);
  const changes = pasting ? [] : currentRefineChanges();
  state.refineChanges = changes;
  els.refineTabDot.classList.toggle("hidden", !changes.length);
  els.refineAcceptAllBtn.classList.toggle("hidden", changes.length < 2);
  setRefineHighlights(changes);
  if (pasting) return;
  const skipped = state.refineSkipped.size;
  const undo = refineUndoAvailable() ? `<button type="button" class="quiet-button" data-refine-undo>Undo</button>` : "";
  const skippedNote = skipped ? `<span>${skipped} kept as yours</span> <button type="button" class="quiet-button" data-refine-unskip>Show again</button>` : "";
  els.refineStatus.innerHTML = changes.length
    ? `<span>${changes.length} change${changes.length === 1 ? "" : "s"} to review${state.refineAccepted ? ` · ${state.refineAccepted} done` : ""}</span>${undo}${skippedNote}`
    : `<span class="refine-done">✓ ${state.refineAccepted ? "All changes reviewed." : "Your report already matches the refined version."}</span>${undo}${skippedNote}`;
  els.refineList.innerHTML = changes.map((change, index) => {
    const draft = state.refineDrafts.get(change.key);
    const editing = draft !== undefined;
    const actions = editing
      ? `<textarea class="refine-edit" data-refine-draft="${index}" rows="2" spellcheck="true" lang="en-US" aria-label="Edit this change">${escapeHtml(draft)}</textarea>
        <div class="refine-actions">
          <button type="button" class="quiet-button refine-use" data-refine-apply="${index}">Apply</button>
          <button type="button" class="quiet-button" data-refine-start-mine="${index}" title="Start the edit from your own lines">From yours</button>
          <button type="button" class="quiet-button" data-refine-cancel="${index}">Cancel</button>
        </div>`
      : `<div class="refine-actions">
          <button type="button" class="quiet-button refine-use" data-refine-accept="${index}">Use refined</button>
          <button type="button" class="quiet-button" data-refine-skip="${index}">Keep mine</button>
          <button type="button" class="quiet-button" data-refine-edit="${index}">Edit</button>
        </div>`;
    return `
    <article class="refine-card${editing ? " editing" : ""}" data-refine-index="${index}">
      <div class="refine-card-head">${escapeHtml(changeLabel(change))}</div>
      <div class="refine-diff report-document">${changeSidesHtml(change)}</div>
      ${actions}
    </article>`;
  }).join("");
  els.refineList.querySelectorAll(".refine-edit").forEach(fitRefineEdit);
}

function fitRefineEdit(box) {
  box.style.height = "auto";
  box.style.height = `${box.scrollHeight + 2}px`;
}

// The lines a change would replace are tinted in the report; the change
// under the pointer gets a stronger tint.
function changeRanges(change) {
  const ranges = change.rows.filter(row => row.oldLine).map(row => lineRange(row.oldLine));
  if (!ranges.length && change.before) ranges.push(lineRange(change.before));
  return ranges;
}

function setRefineHighlights(changes, focusIndex = -1) {
  if (!window.CSS?.highlights) return;
  try {
    const all = changes.flatMap(change => change.rows.filter(row => row.oldLine).map(row => lineRange(row.oldLine)));
    if (all.length) CSS.highlights.set("pawplate-refine", new Highlight(...all));
    else CSS.highlights.delete("pawplate-refine");
    const focus = changes[focusIndex] ? changeRanges(changes[focusIndex]) : [];
    if (focus.length) CSS.highlights.set("pawplate-refine-focus", new Highlight(...focus));
    else CSS.highlights.delete("pawplate-refine-focus");
  } catch (error) {
    console.warn("Refine highlights failed.", error);
  }
}

function focusRefineChange(index, { scroll = false } = {}) {
  const changes = state.refineChanges || [];
  setRefineHighlights(changes, index);
  if (!scroll || !changes[index]) return;
  const range = changeRanges(changes[index])[0];
  const node = range?.startContainer?.parentElement;
  if (!node) return;
  const box = range.getBoundingClientRect();
  if (box.top < 80 || box.bottom > window.innerHeight - 40) node.scrollIntoView({ block: "center", behavior: "smooth" });
}

// Writes one change into the report. Edited lines keep their formatting
// (the new text takes the style of the line's first letter); added lines are
// new paragraphs after the line above them.
function applyRefineChange(change, editedLines = null) {
  if (editedLines) {
    const oldLines = change.rows.filter(row => row.oldLine).map(row => row.oldLine);
    change = { ...change, rows: pairRows(oldLines, editedLines) };
  }
  const editor = els.reportTextEditor;
  const tiptap = editor.__pawplateEditor;
  if (tiptap) {
    const view = tiptap.view;
    const schema = tiptap.schema;
    const doc = tiptap.state.doc;
    const textBounds = line => {
      const last = line.nodes[line.nodes.length - 1];
      return { from: view.posAtDOM(line.nodes[0], 0), to: view.posAtDOM(last, last.nodeValue.length) };
    };
    const blockBounds = line => {
      const $pos = doc.resolve(view.posAtDOM(line.nodes[0], 0));
      return { from: $pos.before(), to: $pos.after() };
    };
    const ops = [];
    let insertAt = change.before ? (change.before.wholeBlock ? blockBounds(change.before).to : textBounds(change.before).to) : 0;
    change.rows.forEach(row => {
      if (row.oldLine) {
        const text = textBounds(row.oldLine);
        const block = row.oldLine.wholeBlock ? blockBounds(row.oldLine) : text;
        if (row.newText !== null) ops.push({ type: "replace", from: text.from, to: text.to, text: row.newText });
        else ops.push({ type: "delete", from: block.from, to: block.to });
        insertAt = block.to;
      } else {
        ops.push({ type: "insert", at: insertAt, text: row.newText });
      }
    });
    tiptap.chain().command(({ tr }) => {
      ops.forEach(op => {
        if (op.type === "replace") tr.insertText(op.text, tr.mapping.map(op.from, -1), tr.mapping.map(op.to, 1));
        else if (op.type === "delete") tr.delete(tr.mapping.map(op.from, 1), tr.mapping.map(op.to, -1));
        else tr.insert(tr.mapping.map(op.at, 1), schema.nodes.paragraph.create(null, op.text ? schema.text(op.text) : null));
      });
      return true;
    }).run();
    state.refineUndoDoc = tiptap.state.doc;
  } else {
    let anchor = change.before ? change.before.block : null;
    change.rows.forEach(row => {
      if (row.oldLine) {
        if (row.newText !== null) {
          row.oldLine.nodes.forEach((node, index) => { node.nodeValue = index ? "" : row.newText; });
        } else if (row.oldLine.wholeBlock) {
          row.oldLine.block.remove();
        } else {
          row.oldLine.nodes.forEach(node => { node.nodeValue = ""; });
        }
        anchor = row.oldLine.block;
      } else {
        const paragraph = document.createElement("p");
        paragraph.textContent = row.newText;
        if (anchor && anchor !== editor && anchor.isConnected) anchor.after(paragraph);
        else editor.prepend(paragraph);
        anchor = paragraph;
      }
    });
    updateProofing(editor);
    scheduleReportAutosave();
  }
  state.refineAccepted += 1;
}

function acceptRefineChange(index) {
  const change = (state.refineChanges || [])[index];
  if (!change) return;
  applyRefineChange(change);
  trackFeature("refine.accept");
  renderRefine();
}

// Writes the edited text in place of the change's lines. When it differs
// from the refined text, the leftover difference is settled, not shown again.
function applyRefineEdit(index) {
  const change = (state.refineChanges || [])[index];
  if (!change) return;
  const draft = state.refineDrafts.get(change.key) || "";
  const edited = draft.replace(/\r/g, "").split("\n").map(line => line.replace(/\s+$/, "")).filter(line => line.trim());
  const refined = change.rows.filter(row => row.newText !== null).map(row => row.newText);
  state.refineDrafts.delete(change.key);
  // The edited lines will differ from the refined ones line by line; those
  // differences are settled so they do not come back as new changes.
  pairRows(edited.map(text => ({ text })), refined).forEach(row => {
    state.refineResolved.add(refineKey(row.oldLine ? [row.oldLine.text] : [], row.newText !== null ? [row.newText] : []));
  });
  applyRefineChange(change, edited);
  trackFeature("refine.edit");
  renderRefine();
}

function acceptAllRefineChanges() {
  for (let guard = 0; guard < 300; guard += 1) {
    const change = currentRefineChanges()[0];
    if (!change) break;
    applyRefineChange(change);
  }
  trackFeature("refine.accept_all");
  renderRefine();
}

// The clicked finding says "Added" for a moment instead of a toast, so
// adding several in a row does not stack toasts over the panel.
function markPriorAdded(node) {
  node.classList.add("prior-just-added");
  const hint = node.querySelector(".prior-add-hint");
  if (hint) hint.textContent = "✓ Added";
  window.setTimeout(() => {
    node.classList.remove("prior-just-added");
    if (hint) hint.textContent = "+ Add";
  }, 1400);
}

function jumpToPriorSentences(numbers) {
  const nodes = numbers
    .map(n => els.priorOriginal.querySelector(`[data-prior-sentence="${n}"]`))
    .filter(Boolean);
  if (!nodes.length) return;
  nodes[0].scrollIntoView({ block: "center", behavior: "smooth" });
  nodes.forEach(node => {
    node.classList.remove("prior-flash");
    void node.offsetWidth;
    node.classList.add("prior-flash");
  });
}

function priorRecordFilter(reportId) {
  return `owner="${escapeFilter(state.auth?.user?.id || "")}" && key="${escapeFilter(`${PRIOR_KEY_PREFIX}${reportId}`)}"`;
}

async function findPriorRecord(reportId) {
  const data = await pbList("user_settings", { perPage: 1, filter: priorRecordFilter(reportId), fields: "id,value" });
  return data.items?.[0] || null;
}

// Resolves with the saved prior (or null). Cached per report for the Work Log.
async function loadSavedPrior(reportId) {
  if (!reportId || !state.auth?.user?.id) return null;
  if (state.priorSaved.has(reportId)) return state.priorSaved.get(reportId);
  try {
    const record = await findPriorRecord(reportId);
    const prior = record ? priorFromValue(record.value) : null;
    state.priorSaved.set(reportId, prior);
    return prior;
  } catch (error) {
    console.warn("Saved prior unavailable.", error);
    return null;
  }
}

// Saves (or removes) the prior for a just-saved report. A failure leaves
// the report saved and says so; returns false then.
async function saveReportPrior(reportId) {
  if (!reportId) return true;
  const owner = state.auth?.user?.id || "";
  try {
    const record = await findPriorRecord(reportId);
    if (!state.prior) {
      if (record) await pbDelete("user_settings", record.id);
      state.priorSaved.set(reportId, null);
      return true;
    }
    const value = priorSettingsValue(state.prior);
    if (record) {
      await pbUpdate("user_settings", record.id, { value });
    } else {
      await pbCreate("user_settings", { owner, key: `${PRIOR_KEY_PREFIX}${reportId}`, value });
    }
    state.priorSaved.set(reportId, priorFromValue(value));
    return true;
  } catch (error) {
    console.warn("Prior could not be saved with the report.", error);
    state.priorSaved.delete(reportId);
    showToast("Report saved, prior not attached", friendlyErrorMessage(error) || "The prior report could not be saved.", "error");
    return false;
  }
}

async function deleteSavedPrior(reportId) {
  state.priorSaved.delete(reportId);
  try {
    const record = await findPriorRecord(reportId);
    if (record) await pbDelete("user_settings", record.id);
  } catch (error) {
    console.warn("Saved prior cleanup failed.", error);
  }
}

// Work Log preview: the attached prior, folded under the report.
function renderWorklogPrior(reportId) {
  if (!els.worklogPrior) return;
  const show = prior => {
    els.worklogPrior.classList.toggle("hidden", !prior);
    els.worklogPriorSummary.innerHTML = prior?.result ? priorSummaryHtml(prior.result, { reviewed: prior.reviewed, readOnly: true }) : "";
    els.worklogPriorOriginal.innerHTML = prior ? priorOriginalHtml(prior.text, prior.result) : "";
  };
  if (!reportId) {
    show(null);
    return;
  }
  if (state.priorSaved.has(reportId)) {
    show(state.priorSaved.get(reportId));
    return;
  }
  show(null);
  els.worklogPrior.open = false;
  loadSavedPrior(reportId).then(prior => {
    if (state.selectedWorklogReport?.id === reportId) show(prior);
  });
}

function blankTemplate() {
  resetTemplateDraft();
  els.templateTitleInput.value = "";
  els.templateModalityInput.value = "";
  els.templateTopicInput.value = "";
  els.templateBodyPartInput.value = "";
  setTemplateKind("normal");
  setEditorHtml(els.templateTextEditor, "");
}

// Normal/Disease is no longer shown; keep a template's stored kind unchanged on save.
let templateKind = "normal";

function setTemplateKind(kind) {
  templateKind = kind || "normal";
}

function getTemplateKind() {
  return templateKind;
}

function useOldReportAsTemplate() {
  if (!state.selectedOldReport) return;
  const report = state.selectedOldReport;
  resetTemplateDraft();
  els.templateTitleInput.value = report.title || "";
  els.templateModalityInput.value = report.modality || "";
  els.templateTopicInput.value = report.topic || "";
  els.templateBodyPartInput.value = report.bodyPart || "";
  setTemplateKind(report.kind === "reference-template" ? "normal" : "disease");
  setEditorHtml(els.templateTextEditor, report.report || "");
  updateEditorDatalists("template");
  trackFeature("old_report.use_as_template");
}

function templateData() {
  return {
    title: els.templateTitleInput.value.trim() || "Untitled template",
    modality: els.templateModalityInput.value.trim(),
    topic: els.templateTopicInput.value.trim(),
    bodyPart: els.templateBodyPartInput.value.trim(),
    kind: getTemplateKind(),
    report: getEditorHtml(els.templateTextEditor),
    keywords: `${els.templateTitleInput.value} ${els.templateTopicInput.value} ${els.templateBodyPartInput.value}`,
    sourceType: "personal-template",
    owner: state.auth?.user?.id || ""
  };
}

async function saveTemplate() {
  const data = templateData();
  if (!getEditorText(els.templateTextEditor)) {
    showToast("Nothing to save", "Write a template first.", "info");
    return false;
  }
  const wasExisting = Boolean(state.templateDraftId);
  if (wasExisting) {
    await pbUpdate("templates", state.templateDraftId, data);
  } else {
    const created = await pbCreate("templates", data);
    state.templateDraftId = created.id;
    updateTemplateModeBadge();
  }
  await loadTemplateFacets();
  await loadTemplates();
  trackFeature(wasExisting ? "template.save.updated" : "template.save.created");
  showToast("Template saved", data.title);
  return true;
}

function templateFilter() {
  const clauses = [];
  const query = els.templateSearchInput.value.trim();
  if (query) {
    const q = escapeFilter(query);
    clauses.push(`(title~"${q}" || report~"${q}" || keywords~"${q}" || bodyPart~"${q}" || topic~"${q}" || modality~"${q}")`);
  }
  if (els.templateModalityFilter.value) clauses.push(`modality="${escapeFilter(els.templateModalityFilter.value)}"`);
  if (els.templateTopicFilter.value) clauses.push(`topic="${escapeFilter(els.templateTopicFilter.value)}"`);
  if (els.templateBodyPartFilter.value) clauses.push(`bodyPart="${escapeFilter(els.templateBodyPartFilter.value)}"`);
  return clauses.join(" && ");
}

const TEMPLATE_LIST_LIMIT = 80;
const TEMPLATE_FIELDS = "id,title,modality,topic,bodyPart,kind,keywords,report,owner";

// Offline copy of the user's templates (no patient data), kept in
// localStorage so templates stay usable when the connection drops.
function templateCacheKey() {
  return `${TEMPLATE_CACHE_KEY_PREFIX}${state.auth?.user?.id || "anonymous"}`;
}

function readTemplateCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(templateCacheKey()) || "null");
    return Array.isArray(cached?.items) ? cached : null;
  } catch {
    return null;
  }
}

function writeTemplateCache(items) {
  try {
    localStorage.setItem(templateCacheKey(), JSON.stringify({ savedAt: new Date().toISOString(), items }));
  } catch (error) {
    console.warn("Offline template copy unavailable.", error);
  }
}

// An unfiltered list load already holds every template unless there are more
// than the list shows; only then is a full fetch needed for the copy, at most
// every five minutes.
async function refreshTemplateCache(data) {
  if (data.totalItems <= data.items.length) {
    writeTemplateCache(data.items);
    return;
  }
  const cached = readTemplateCache();
  if (cached && Date.now() - Date.parse(cached.savedAt) < 5 * 60 * 1000) return;
  try {
    const all = await pbList("templates", { page: 1, perPage: 500, sort: "-updated", fields: TEMPLATE_FIELDS });
    writeTemplateCache(all.items);
  } catch (error) {
    console.warn("Offline template copy not refreshed.", error);
  }
}

// Local version of templateFilter() for searching the offline copy.
function filterCachedTemplates(items) {
  const query = els.templateSearchInput.value.trim().toLowerCase();
  const modality = els.templateModalityFilter.value;
  const topic = els.templateTopicFilter.value;
  const bodyPart = els.templateBodyPartFilter.value;
  return items.filter(item => (
    (!modality || item.modality === modality)
    && (!topic || item.topic === topic)
    && (!bodyPart || item.bodyPart === bodyPart)
    && (!query || ["title", "report", "keywords", "bodyPart", "topic", "modality"]
      .some(field => String(item[field] || "").toLowerCase().includes(query)))
  )).slice(0, TEMPLATE_LIST_LIMIT);
}

async function loadTemplates() {
  const request = beginDataLoad("templates");
  const query = els.templateSearchInput.value.trim();
  setListLoading(els.templateList, !state.templates.length && !state.templatesError);
  try {
    const filter = templateFilter();
    const data = await pbList("templates", {
      page: 1,
      perPage: TEMPLATE_LIST_LIMIT,
      sort: "-updated",
      filter,
      fields: TEMPLATE_FIELDS
    });
    if (!isCurrentDataLoad("templates", request)) return false;
    state.templates = sortTemplatesByCustomOrder(data.items);
    state.templatesError = "";
    state.templatesOfflineAt = "";
    renderTemplates(query);
    if (!filter) refreshTemplateCache(data);
    return true;
  } catch (error) {
    if (!isCurrentDataLoad("templates", request)) return false;
    const cached = !(error instanceof AuthSessionError) && readTemplateCache();
    if (cached) {
      state.templates = sortTemplatesByCustomOrder(filterCachedTemplates(cached.items));
      state.templatesError = "";
      state.templatesOfflineAt = cached.savedAt;
    } else {
      state.templatesError = friendlyErrorMessage(error);
      state.templatesOfflineAt = "";
    }
    renderTemplates(query);
    // Still rejects so the usual retry picks templates up once the
    // connection returns; the list notice replaces the error toast.
    if (cached) error.offlineCopyShown = true;
    throw error;
  } finally {
    clearListLoading(els.templateList);
  }
}

function formatOfflineTime(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "earlier" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function renderTemplates(query = els.templateSearchInput.value.trim()) {
  if (state.templatesError) {
    els.templateList.innerHTML = `<div class="list-error" role="alert">
      <strong>Templates unavailable</strong>
      <span>${escapeHtml(state.templatesError)} Check the connection and try again.</span>
      <button type="button" data-retry="templates">Retry</button>
    </div>`;
    return;
  }
  const offlineNotice = state.templatesOfflineAt
    ? `<div class="list-notice" role="status">
      <span>Offline copy from ${escapeHtml(formatOfflineTime(state.templatesOfflineAt))}</span>
      <button type="button" data-retry="templates">Retry</button>
    </div>`
    : "";
  if (!state.templates.length) {
    els.templateList.innerHTML = offlineNotice + (hasTemplateFilters()
      ? `<div class="empty">No matches for these filters. Try fewer words or clear the filters.
        <br><button type="button" data-clear-filters="templates">Clear filters</button></div>`
      : `<div class="empty">No personal templates yet. Build one in Template Builder first.</div>`);
    return;
  }
  const scrollTop = els.templateList.scrollTop;
  els.templateList.innerHTML = offlineNotice + state.templates.map((item, index) => `
    <button class="result-item" draggable="true" data-template-id="${item.id}" type="button">
      <span class="result-no">${index + 1}.</span>
      <span>
        <span class="result-title">${highlight(item.title || "Untitled", query)}</span>
        <span class="result-meta">${escapeHtml(item.modality || "Modality")} / ${escapeHtml(item.topic || "Topic")} / ${escapeHtml(item.bodyPart || "Body part")}</span>
      </span>
    </button>
  `).join("");
  els.templateList.scrollTop = scrollTop;
  markSelectedTemplate();
}

// Personal template order, persisted per user in user_settings so a custom
// arrangement survives reloads and devices. Templates missing from the order
// (new ones) keep their server relative order at the end.
function sortTemplatesByCustomOrder(items) {
  if (!state.templateOrder.length) return items;
  const position = new Map(state.templateOrder.map((id, index) => [id, index]));
  return [...items].sort((left, right) => {
    const leftPos = position.get(left.id);
    const rightPos = position.get(right.id);
    if (leftPos === undefined && rightPos === undefined) return 0;
    if (leftPos === undefined) return 1;
    if (rightPos === undefined) return -1;
    return leftPos - rightPos;
  });
}

async function loadTemplateOrder() {
  state.templateOrderSettingsId = "";
  state.templateOrder = [];
  try {
    const filter = `owner="${state.auth?.user?.id || ""}" && key="${TEMPLATE_ORDER_SETTINGS_KEY}"`;
    const data = await pbList("user_settings", { perPage: 1, filter, fields: "id,value" });
    const record = data.items?.[0];
    if (record) {
      state.templateOrderSettingsId = record.id;
      const order = Array.isArray(record.value?.order) ? record.value.order : [];
      state.templateOrder = order.map(String).filter(Boolean);
    }
    state.loadedSettingKeys.add(TEMPLATE_ORDER_SETTINGS_KEY);
  } catch (error) {
    console.warn("Template order unavailable; using server order.", error);
  }
  if (state.templates.length) {
    state.templates = sortTemplatesByCustomOrder(state.templates);
    renderTemplates();
  }
}

async function saveTemplateOrder() {
  if (!state.auth?.user?.id) return;
  const value = { version: 1, order: state.templateOrder };
  try {
    if (state.templateOrderSettingsId) {
      await pbUpdate("user_settings", state.templateOrderSettingsId, { value });
    } else {
      assertSettingLoaded(TEMPLATE_ORDER_SETTINGS_KEY);
      const created = await pbCreate("user_settings", {
        owner: state.auth.user.id,
        key: TEMPLATE_ORDER_SETTINGS_KEY,
        value
      });
      state.templateOrderSettingsId = created.id;
    }
  } catch (error) {
    console.warn("Template order could not be saved.", error);
    showToast("Order not saved", "The new arrangement is active for this session only. Check the connection.", "error");
  }
}

// Personal shorthands: short @codes expanding to reusable report sentences,
// persisted per user in user_settings so they sync across devices.
function normalizeShorthands(value) {
  const items = Array.isArray(value?.items) ? value.items : [];
  const seen = new Set();
  return items
    .filter(item => item && typeof item.code === "string" && typeof item.text === "string")
    .map(item => ({ code: item.code.trim().toLowerCase(), text: item.text.trim() }))
    .filter(item => item.code && item.text && !seen.has(item.code) && (seen.add(item.code), true))
    .slice(0, 500);
}

function normalizeShorthandCode(raw) {
  return String(raw || "").trim().toLowerCase().replace(/^@+/, "");
}

async function loadShorthands() {
  state.shorthandSettingsId = "";
  state.shorthands = [];
  try {
    const filter = `owner="${state.auth?.user?.id || ""}" && key="${SHORTHAND_SETTINGS_KEY}"`;
    const data = await pbList("user_settings", { perPage: 1, filter, fields: "id,value" });
    const record = data.items?.[0];
    if (record) {
      state.shorthandSettingsId = record.id;
      state.shorthands = normalizeShorthands(record.value);
    }
    state.loadedSettingKeys.add(SHORTHAND_SETTINGS_KEY);
  } catch (error) {
    console.warn("Shorthands unavailable; @ expansion disabled for this session.", error);
  }
  state.shorthandLoaded = true;
  renderShorthands();
}

async function persistShorthands() {
  if (!state.auth?.user?.id) return false;
  const value = { version: 1, items: state.shorthands };
  try {
    if (state.shorthandSettingsId) {
      await pbUpdate("user_settings", state.shorthandSettingsId, { value });
    } else {
      assertSettingLoaded(SHORTHAND_SETTINGS_KEY);
      const created = await pbCreate("user_settings", {
        owner: state.auth.user.id,
        key: SHORTHAND_SETTINGS_KEY,
        value
      });
      state.shorthandSettingsId = created.id;
    }
    return true;
  } catch (error) {
    console.warn("Shorthands could not be saved.", error);
    showToast("Shorthand not saved", "Check the connection and try again.", "error");
    return false;
  }
}

// Personal shorthands: type @code in a report/template editor to expand a
// reusable sentence. Detection runs on Tiptap updates; the fallback editable
// path has no palette.
let shorthandPalette = null;
let editingShorthandCode = "";

function previewShorthand(text) {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  return flat.length > 90 ? `${flat.slice(0, 90)}…` : flat;
}

function matchShorthands(query) {
  const q = String(query || "").toLowerCase();
  const starts = [];
  const contains = [];
  state.shorthands.forEach(item => {
    if (item.code.startsWith(q)) starts.push(item);
    else if (q && item.code.includes(q)) contains.push(item);
  });
  return [...starts, ...contains].slice(0, 8);
}

function closeShorthandPalette() {
  shorthandPalette = null;
  els.shorthandPalette?.classList.add("hidden");
}

function updateShorthandPalette(hostEl) {
  const tiptap = hostEl?.__pawplateEditor;
  if (!tiptap || !state.shorthandLoaded || !state.shorthands.length) {
    closeShorthandPalette();
    return;
  }
  const { empty, $from } = tiptap.state.selection;
  if (!empty || !$from) {
    closeShorthandPalette();
    return;
  }
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, null, "\ufffc");
  const match = /@([A-Za-z0-9_-]*)$/.exec(textBefore);
  if (!match) {
    closeShorthandPalette();
    return;
  }
  const hits = matchShorthands(match[1]);
  if (!hits.length) {
    closeShorthandPalette();
    return;
  }
  shorthandPalette = {
    hostEl,
    editor: tiptap,
    from: $from.pos - match[0].length,
    to: $from.pos,
    active: 0,
    hits
  };
  renderShorthandPalette();
}

function renderShorthandPalette() {
  const palette = els.shorthandPalette;
  if (!shorthandPalette) {
    palette.classList.add("hidden");
    return;
  }
  palette.innerHTML = shorthandPalette.hits.map((item, index) => `
    <button class="${index === shorthandPalette.active ? "active" : ""}" role="option"
      aria-selected="${index === shorthandPalette.active}" data-shorthand-index="${index}" type="button">
      <span class="shorthand-palette-code">@${escapeHtml(item.code)}</span>
      <span class="shorthand-palette-preview">${escapeHtml(previewShorthand(item.text))}</span>
    </button>`).join("");
  palette.classList.remove("hidden");
  const coords = shorthandPalette.editor.view.coordsAtPos(shorthandPalette.from);
  const width = Math.min(340, window.innerWidth - 16);
  palette.style.width = `${width}px`;
  let left = Math.max(8, Math.min(coords.left, window.innerWidth - width - 8));
  let top = coords.bottom + 6;
  if (top + palette.offsetHeight > window.innerHeight - 8) {
    top = Math.max(8, coords.top - palette.offsetHeight - 6);
  }
  palette.style.left = `${left}px`;
  palette.style.top = `${top}px`;
  palette.querySelector(".active")?.scrollIntoView({ block: "nearest" });
}

function acceptShorthandPalette() {
  const active = shorthandPalette;
  closeShorthandPalette();
  if (!active) return;
  const item = active.hits[active.active];
  if (!item) return;
  const parts = String(item.text).split(/\n+/).map(part => part.trim()).filter(Boolean);
  const content = parts.length > 1
    ? parts.map(part => ({ type: "paragraph", content: [{ type: "text", text: part }] }))
    : [{ type: "text", text: parts[0] || "" }];
  active.editor.chain().focus().deleteRange({ from: active.from, to: active.to }).insertContent(content).run();
  updateProofing(active.hostEl, { fallback: false });
  if (active.hostEl === els.reportTextEditor) scheduleReportAutosave();
  trackFeature("shorthand.insert");
  showToast("Shorthand inserted", `@${item.code}`);
}

// Capture phase so Enter/Tab/Escape/Arrows reach the palette before Tiptap.
document.addEventListener("keydown", event => {
  if (!shorthandPalette) return;
  if (!["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(event.key)) return;
  if (!shorthandPalette.hostEl?.contains(document.activeElement)) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    closeShorthandPalette();
    return;
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const count = shorthandPalette.hits.length;
    const step = event.key === "ArrowDown" ? 1 : count - 1;
    shorthandPalette.active = (shorthandPalette.active + step) % count;
    renderShorthandPalette();
    return;
  }
  acceptShorthandPalette();
}, true);

els.shorthandPalette.addEventListener("mousedown", event => {
  const button = event.target.closest("[data-shorthand-index]");
  if (!button || !shorthandPalette) return;
  event.preventDefault();
  shorthandPalette.active = Number(button.dataset.shorthandIndex);
  acceptShorthandPalette();
});

function updateShorthandForm() {
  const editing = Boolean(editingShorthandCode);
  els.saveShorthandBtn.textContent = editing ? "Save changes" : "Add shorthand";
  els.cancelShorthandEditBtn.classList.toggle("hidden", !editing);
}

function renderShorthands() {
  els.shorthandCount.textContent = String(state.shorthands.length);
  if (!state.shorthands.length) {
    els.shorthandList.innerHTML = `<div class="empty">No shorthands yet. Select text in a report, right-click,
      and choose “Save selection as shorthand” — then type @code to expand it.</div>`;
    return;
  }
  const sorted = [...state.shorthands].sort((left, right) => left.code.localeCompare(right.code));
  els.shorthandList.innerHTML = sorted.map(item => `
    <div class="shorthand-row" data-shorthand-code="${escapeHtml(item.code)}">
      <div class="shorthand-row-text">
        <strong>@${escapeHtml(item.code)}</strong>
        <p>${escapeHtml(previewShorthand(item.text))}</p>
      </div>
      <div class="shorthand-row-actions">
        <button type="button" data-shorthand-edit>Edit</button>
        <button type="button" data-shorthand-delete>Delete</button>
      </div>
    </div>`).join("");
}

function setShorthandOpen(open, prefill = null) {
  state.shorthandOpen = Boolean(open);
  els.shorthandPopover.classList.toggle("hidden", !state.shorthandOpen);
  els.shorthandBtn.setAttribute("aria-expanded", String(state.shorthandOpen));
  if (!state.shorthandOpen) return;
  setAlwaysNotesOpen(false);
  renderShorthands();
  if (prefill) {
    editingShorthandCode = "";
    els.shorthandCodeInput.value = prefill.code || "";
    els.shorthandTextInput.value = prefill.text || "";
    updateShorthandForm();
  }
  window.setTimeout(() => els.shorthandCodeInput.focus({ preventScroll: true }), 50);
}

async function saveShorthandForm() {
  const code = normalizeShorthandCode(els.shorthandCodeInput.value);
  const text = els.shorthandTextInput.value.trim();
  if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(code)) {
    showToast("Invalid code", "Use letters, numbers, - or _ (no spaces).", "error");
    return;
  }
  if (!text) {
    showToast("Empty expansion", "Write the text this code expands to.", "error");
    return;
  }
  const wasEditing = Boolean(editingShorthandCode);
  const clash = state.shorthands.find(item => item.code === code);
  if (clash && clash.code !== editingShorthandCode) {
    showToast("Code already used", "Edit the existing entry below instead.", "error");
    return;
  }
  if (editingShorthandCode && editingShorthandCode !== code) {
    state.shorthands = state.shorthands.filter(item => item.code !== editingShorthandCode);
  }
  if (clash) clash.text = text;
  else state.shorthands.push({ code, text });
  if (!await persistShorthands()) return;
  editingShorthandCode = "";
  els.shorthandCodeInput.value = "";
  els.shorthandTextInput.value = "";
  updateShorthandForm();
  renderShorthands();
  trackFeature("shorthand.save");
  showToast(wasEditing ? "Shorthand updated" : "Shorthand added", `@${code}`);
}

els.shorthandBtn.addEventListener("click", () => {
  setShorthandOpen(!state.shorthandOpen);
  if (state.shorthandOpen) trackFeature("shorthand.open");
});
els.closeShorthandBtn.addEventListener("click", () => setShorthandOpen(false));
els.saveShorthandBtn.addEventListener("click", saveShorthandForm);
els.cancelShorthandEditBtn.addEventListener("click", () => {
  editingShorthandCode = "";
  els.shorthandCodeInput.value = "";
  els.shorthandTextInput.value = "";
  updateShorthandForm();
});
els.shorthandList.addEventListener("click", async event => {
  const row = event.target.closest("[data-shorthand-code]");
  if (!row) return;
  const code = row.dataset.shorthandCode;
  if (event.target.closest("[data-shorthand-delete]")) {
    if (!confirm(`Delete @${code}?`)) return;
    state.shorthands = state.shorthands.filter(item => item.code !== code);
    if (await persistShorthands()) {
      renderShorthands();
      trackFeature("shorthand.delete");
      showToast("Shorthand deleted", `@${code}`);
    }
    return;
  }
  if (event.target.closest("[data-shorthand-edit]")) {
    const item = state.shorthands.find(entry => entry.code === code);
    if (!item) return;
    editingShorthandCode = code;
    els.shorthandCodeInput.value = code;
    els.shorthandTextInput.value = item.text;
    updateShorthandForm();
    els.shorthandCodeInput.focus();
  }
});

// Move a template within the loaded list and merge that move into the stored
// global order, so reordering works the same with or without active filters.
function moveTemplateInList(draggedId, beforeId) {
  const items = state.templates;
  const from = items.findIndex(item => item.id === draggedId);
  if (from < 0 || (beforeId && draggedId === beforeId)) return false;
  const [moved] = items.splice(from, 1);
  const to = beforeId ? items.findIndex(item => item.id === beforeId) : items.length;
  items.splice(to < 0 ? items.length : to, 0, moved);
  const order = state.templateOrder.filter(id => id !== draggedId);
  const orderTo = beforeId ? order.indexOf(beforeId) : order.length;
  order.splice(orderTo < 0 ? order.length : orderTo, 0, draggedId);
  for (const item of items) {
    if (!order.includes(item.id)) order.push(item.id);
  }
  state.templateOrder = order;
  renderTemplates();
  saveTemplateOrder().catch(error => console.warn("Template order could not be saved.", error));
  return true;
}

function markSelectedTemplate() {
  if (!state.selectedTemplate) return;
  els.templateList.querySelectorAll("[data-template-id]").forEach(button => {
    button.classList.toggle("active", button.dataset.templateId === state.selectedTemplate.id);
  });
}

function guidelineData() {
  const title = els.guidelineTitleInput.value.trim() || "Untitled guideline";
  return {
    title,
    modality: els.guidelineModalityInput.value.trim(),
    topic: els.guidelineTopicInput.value.trim(),
    bodyPart: els.guidelineBodyPartInput.value.trim(),
    tags: els.guidelineTagsInput.value.trim(),
    markdown: els.guidelineMarkdownInput.value,
    keywords: `${title} ${els.guidelineModalityInput.value} ${els.guidelineTopicInput.value} ${els.guidelineBodyPartInput.value} ${els.guidelineTagsInput.value} ${els.guidelineMarkdownInput.value}`.slice(0, 8000),
    owner: state.auth?.user?.id || ""
  };
}

function guidelineFilter(searchInput = els.guidelineSearchInput) {
  const clauses = [];
  const query = searchInput?.value?.trim() || "";
  if (query) {
    const q = escapeFilter(query);
    clauses.push(`(title~"${q}" || markdown~"${q}" || keywords~"${q}" || tags~"${q}" || bodyPart~"${q}" || topic~"${q}" || modality~"${q}")`);
  }
  return clauses.join(" && ");
}

async function loadGuidelines() {
  try {
    await ensureGuidelineFileToken();
    const query = els.guidelineSearchInput.value.trim();
    const data = await pbList("guidelines", {
      page: 1,
      perPage: 100,
      filter: guidelineFilter(els.guidelineSearchInput)
    });
    state.guidelines = data.items;
    renderGuidelines(query);
    if (!state.selectedGuideline && data.items.length) selectGuideline(data.items[0].id);
  } catch (error) {
    console.warn("Guidelines failed to load.", error);
    state.guidelines = [];
    els.guidelineList.innerHTML = `<div class="empty">Could not load guidelines. Refresh and try again.</div>`;
  }
}

async function loadWriterGuidelines() {
  try {
    await ensureGuidelineFileToken();
    const query = els.writerGuidelineSearchInput.value.trim();
    const data = await pbList("guidelines", {
      page: 1,
      perPage: 30,
      filter: guidelineFilter(els.writerGuidelineSearchInput)
    });
    state.writerGuidelines = data.items;
    renderWriterGuidelines(query);
    if (!state.selectedWriterGuideline && data.items.length) selectWriterGuideline(data.items[0].id);
  } catch (error) {
    console.warn("Writer guidelines failed to load.", error);
    state.writerGuidelines = [];
    els.writerGuidelineList.innerHTML = `<div class="empty">Could not load guidelines. Open Guidelines or refresh.</div>`;
    renderWriterGuidelinePreview(null);
  }
}

function guidelineMeta(item) {
  return [item.modality, item.topic, item.bodyPart, item.tags].filter(Boolean).join(" / ") || "Guideline";
}

function renderGuidelines(query = els.guidelineSearchInput.value.trim()) {
  if (!state.guidelines.length) {
    els.guidelineList.innerHTML = `<div class="empty">No saved guidelines for this user yet. Add a title and save one here.</div>`;
    renderGuidelinePreview(null);
    return;
  }
  els.guidelineList.innerHTML = state.guidelines.map((item, index) => `
    <button class="result-item ${state.selectedGuideline?.id === item.id ? "active" : ""}" data-guideline-id="${item.id}" type="button">
      <span class="result-no">${index + 1}.</span>
      <span>
        <span class="result-title">${highlight(item.title || "Untitled", query)}</span>
        <span class="result-meta">${escapeHtml(guidelineMeta(item))}</span>
        <span class="result-snippet">${highlight(snippet(item.markdown, query), query)}</span>
      </span>
    </button>
  `).join("");
}

function renderWriterGuidelines(query = els.writerGuidelineSearchInput.value.trim()) {
  if (!state.writerGuidelines.length) {
    els.writerGuidelineList.innerHTML = `<div class="empty">No saved guidelines for this user yet. Open Guidelines to create one.</div>`;
    renderWriterGuidelinePreview(null);
    return;
  }
  els.writerGuidelineList.innerHTML = state.writerGuidelines.map((item, index) => `
    <button class="result-item ${state.selectedWriterGuideline?.id === item.id ? "active" : ""}" data-writer-guideline-id="${item.id}" type="button">
      <span class="result-no">${index + 1}.</span>
      <span>
        <span class="result-title">${highlight(item.title || "Untitled", query)}</span>
        <span class="result-meta">${escapeHtml(guidelineMeta(item))}</span>
      </span>
    </button>
  `).join("");
}

function renderGuidelinePreview(guideline = state.selectedGuideline) {
  els.guidelinePreviewTitle.textContent = guideline?.title || "Markdown preview";
  els.guidelinePreview.innerHTML = renderMarkdown(guideline?.markdown ?? els.guidelineMarkdownInput.value);
}

function renderWriterGuidelinePreview(guideline = state.selectedWriterGuideline) {
  els.writerGuidelineTitle.textContent = guideline?.title || "Select a guideline";
  els.writerGuidelinePreview.innerHTML = guideline ? renderMarkdown(guideline.markdown) : "";
}

function selectGuideline(id) {
  const guideline = state.guidelines.find(item => item.id === id);
  if (!guideline) return;
  state.selectedGuideline = guideline;
  renderGuidelines();
  renderGuidelinePreview(guideline);
}

function selectWriterGuideline(id) {
  const guideline = state.writerGuidelines.find(item => item.id === id);
  if (!guideline) return;
  state.selectedWriterGuideline = guideline;
  renderWriterGuidelines();
  renderWriterGuidelinePreview(guideline);
}

async function refreshGuidelineViews(preferredId = state.guidelineDraftId) {
  try {
    await loadGuidelines();
    await loadWriterGuidelines();
    if (preferredId) {
      const guideline = state.guidelines.find(item => item.id === preferredId);
      const writerGuideline = state.writerGuidelines.find(item => item.id === preferredId);
      if (guideline) {
        state.selectedGuideline = guideline;
        renderGuidelines();
        renderGuidelinePreview(guideline);
      }
      if (writerGuideline) {
        state.selectedWriterGuideline = writerGuideline;
        renderWriterGuidelines();
        renderWriterGuidelinePreview(writerGuideline);
      }
    }
  } catch (error) {
    console.warn("Guideline saved, but refresh failed.", error);
  }
}

function blankGuideline() {
  resetGuidelineDraft();
  state.selectedGuideline = null;
  els.guidelineTitleInput.value = "";
  els.guidelineModalityInput.value = "";
  els.guidelineTopicInput.value = "";
  els.guidelineBodyPartInput.value = "";
  els.guidelineTagsInput.value = "";
  els.guidelineMarkdownInput.value = "";
  renderGuidelinePreview(null);
  els.guidelineTitleInput.focus();
}

function editGuideline(id) {
  const guideline = state.guidelines.find(item => item.id === id) || state.writerGuidelines.find(item => item.id === id);
  if (!guideline) return;
  state.guidelineDraftId = guideline.id;
  state.selectedGuideline = guideline;
  updateGuidelineModeBadge();
  els.guidelineTitleInput.value = guideline.title || "";
  els.guidelineModalityInput.value = guideline.modality || "";
  els.guidelineTopicInput.value = guideline.topic || "";
  els.guidelineBodyPartInput.value = guideline.bodyPart || "";
  els.guidelineTagsInput.value = guideline.tags || "";
  els.guidelineMarkdownInput.value = guideline.markdown || "";
  renderGuidelinePreview(guideline);
  showMode("guidelines");
}

async function saveGuideline() {
  const data = guidelineData();
  if (!data.title.trim()) {
    showToast("Title needed", "Add a guideline title first.", "info");
    return false;
  }
  if (/!\[[^\]]*\]\(\s*data:image\//i.test(data.markdown)) {
    showToast("Image too large", "Remove pasted base64 image text and use the Image button to upload it.", "error");
    return false;
  }
  let saved;
  if (state.guidelineDraftId) {
    saved = await pbUpdate("guidelines", state.guidelineDraftId, data);
  } else {
    saved = await pbCreate("guidelines", data);
    state.guidelineDraftId = saved.id;
    updateGuidelineModeBadge();
  }
  state.selectedGuideline = saved;
  renderGuidelinePreview(saved);
  showToast("Guideline saved", data.title);
  refreshGuidelineViews(saved.id);
  return true;
}

function insertGuidelineMarkdown(text) {
  const input = els.guidelineMarkdownInput;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = `${input.value.slice(0, start)}${text}${input.value.slice(end)}`;
  const next = start + text.length;
  input.focus();
  input.setSelectionRange(next, next);
  renderGuidelinePreview(null);
}

function imageAltFromName(name) {
  return String(name || "image")
    .replace(/\.[^.]+$/, "")
    .replace(/[()[\]]/g, "")
    .replace(/^_+/, "")
    .trim() || "image";
}

function imageUrlFromHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html || "";
  const image = template.content.querySelector("img[src]");
  return image?.getAttribute("src") || "";
}

function isImageUrl(value) {
  return /^https?:\/\/\S+\.(?:jpe?g|png|gif|webp|svg)(?:[?#]\S*)?$/i.test(String(value || "").trim());
}

async function ensureGuidelineRecordForUpload() {
  if (state.guidelineDraftId) return state.guidelineDraftId;
  const data = guidelineData();
  const created = await pbCreate("guidelines", {
    ...data
  });
  state.guidelineDraftId = created.id;
  state.selectedGuideline = created;
  updateGuidelineModeBadge();
  refreshGuidelineViews(created.id);
  return created.id;
}

async function uploadGuidelineImageFile(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Image only", "Choose a PNG, JPG, GIF, or similar image.", "info");
    return;
  }
  const maxImageMb = 8;
  if (file.size > maxImageMb * 1024 * 1024) {
    showToast("Image too large", `Choose an image under ${maxImageMb} MB.`, "error");
    return;
  }
  try {
    showToast("Uploading image", file.name, "info");
    const recordId = await ensureGuidelineRecordForUpload();
    const before = state.selectedGuideline?.images || [];
    const updated = await pbUploadFiles("guidelines", recordId, "images", [file]);
    const uploaded = [...(updated.images || [])].find(name => !before.includes(name)) || [...(updated.images || [])].at(-1);
    if (!uploaded) throw new Error("PocketBase did not return an uploaded image filename.");
    const alt = imageAltFromName(file.name);
    insertGuidelineMarkdown(`\n![${alt}](${pbFileUrl("guidelines", recordId, uploaded)})\n`);
    const saved = await pbUpdate("guidelines", recordId, guidelineData());
    state.selectedGuideline = saved;
    renderGuidelinePreview(saved);
    showToast("Image added", "Linked in the guideline Markdown.");
    refreshGuidelineViews(recordId);
  } catch (error) {
    showToast("Image upload failed", friendlyErrorMessage(error), "error");
  }
}

async function uploadGuidelineImageUrl(url) {
  const cleanUrl = String(url || "").trim();
  if (!isImageUrl(cleanUrl)) return false;
  try {
    showToast("Importing image", cleanUrl, "info");
    const response = await fetch(cleanUrl, { mode: "cors" });
    if (!response.ok) throw new Error(`Image request failed (${response.status}).`);
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) throw new Error("The URL did not return an image.");
    const filename = decodeURIComponent(new URL(cleanUrl).pathname.split("/").pop() || "image.jpg");
    await uploadGuidelineImageFile(new File([blob], filename, { type: blob.type || "image/jpeg" }));
    return true;
  } catch (error) {
    insertGuidelineMarkdown(`\n![${imageAltFromName(cleanUrl.split("/").pop() || "image")}](${cleanUrl})\n`);
    showToast("Linked external image", "This site blocks browser import, so the guideline uses the image URL.");
    return true;
  }
}

async function insertGuidelineImage(fileOrUrl) {
  if (typeof fileOrUrl === "string") {
    await uploadGuidelineImageUrl(fileOrUrl);
    return;
  }
  await uploadGuidelineImageFile(fileOrUrl);
}

async function handleGuidelinePaste(event) {
  const clipboard = event.clipboardData;
  if (!clipboard) return;
  const imageFile = [...clipboard.files].find(file => file.type.startsWith("image/"));
  if (imageFile) {
    event.preventDefault();
    await uploadGuidelineImageFile(imageFile);
    return;
  }
  const htmlUrl = imageUrlFromHtml(clipboard.getData("text/html"));
  if (htmlUrl && isImageUrl(htmlUrl)) {
    event.preventDefault();
    await uploadGuidelineImageUrl(htmlUrl);
    return;
  }
  const text = clipboard.getData("text/plain").trim();
  if (isImageUrl(text)) {
    event.preventDefault();
    await uploadGuidelineImageUrl(text);
  }
}

async function useTemplateForReport(template = null) {
  const canReplace = await discardWorkingDraft("Replace the current draft with this template?");
  if (!canReplace) return false;
  const source = template || {
    title: els.templateTitleInput.value,
    modality: els.templateModalityInput.value,
    topic: els.templateTopicInput.value,
    bodyPart: els.templateBodyPartInput.value,
    kind: getTemplateKind(),
    report: getEditorHtml(els.templateTextEditor)
  };
  state.suppressReportAutosave = true;
  state.selectedTemplate = source;
  resetReportDraft();
  els.reportTitleInput.value = source.title || "Untitled report";
  els.reportModalityInput.value = source.modality || "";
  state.reportMeta.topic = source.topic || "";
  state.reportMeta.bodyPart = source.bodyPart || "";
  state.reportMeta.keywords = "";
  els.reportNoteInput.value = "";
  els.reportInterestingInput.checked = false;
  setEditorHtml(els.reportTextEditor, source.report || "");
  state.suppressReportAutosave = false;
  scheduleReportAutosave(100);
  showMode("writer");
  renderTemplates();
  trackFeature("template.use");
  return true;
}

// Add a template to the report that is open instead of replacing it: "append"
// stacks it at the end, "merge" files each section under the matching heading.
// The toast offers Undo and, after a merge, the plain append instead, so both
// can be compared on real cases (tracked as template.add_end / template.merge*).
async function combineTemplateIntoReport(id, mode, { track = true } = {}) {
  const template = state.templates.find(item => item.id === id);
  if (!template) return;
  setReferenceDrawer(false);
  const before = reportCombineSnapshot();
  const result = combineTemplateHtml(before.html, template.report || "", mode);
  applyCombinedTemplate(template, before, result.html);
  showMode("writer");
  const after = getEditorHtml(els.reportTextEditor);
  const undo = { label: "Undo", run: () => undoCombinedTemplate(before, after) };
  if (result.empty) {
    if (track) trackFeature(mode === "merge" ? "template.merge" : "template.add_end");
    showToast(`Added ${template.title || "template"}`, "The report was empty, so the template was added as is.", "success", { duration: 8000, actions: [undo] });
  } else if (result.mode === "merge") {
    trackFeature("template.merge");
    const parts = [
      result.title ? "Combined the exam titles." : "",
      result.merged.length ? `Merged into ${result.merged.map(sectionLabel).join(", ")}.` : "",
      result.added.length ? `Added ${result.added.map(sectionLabel).join(", ")}.` : ""
    ].filter(Boolean).join(" ");
    showToast(`Merged ${template.title || "template"}`, parts, "success", {
      duration: 8000,
      actions: [undo, { label: "Add at end instead", run: () => {
        if (!undoCombinedTemplate(before, after, { track: false })) return;
        trackFeature("template.merge.switch_to_end");
        combineTemplateIntoReport(id, "append", { track: false });
      } }]
    });
  } else if (result.fallback) {
    trackFeature("template.merge.fallback");
    showToast("Headings didn't match", `Added ${template.title || "the template"} at the end instead.`, "info", { duration: 8000, actions: [undo] });
  } else {
    if (track) trackFeature("template.add_end");
    showToast(`Added ${template.title || "template"}`, "Added at the end of the report.", "success", { duration: 8000, actions: [undo] });
  }
}

function reportCombineSnapshot() {
  return {
    html: getEditorHtml(els.reportTextEditor),
    title: els.reportTitleInput.value,
    modality: els.reportModalityInput.value,
    topic: state.reportMeta.topic,
    bodyPart: state.reportMeta.bodyPart
  };
}

function applyCombinedTemplate(template, before, html) {
  const hadReport = Boolean(plainText(before.html).trim());
  const currentTitle = before.title.trim();
  const addedTitle = String(template.title || "").trim();
  if (!hadReport || !currentTitle || currentTitle === "Untitled report") {
    els.reportTitleInput.value = addedTitle || currentTitle;
  } else if (addedTitle && !currentTitle.toLowerCase().includes(addedTitle.toLowerCase())) {
    els.reportTitleInput.value = `${currentTitle} + ${addedTitle}`;
  }
  if (!before.modality.trim()) els.reportModalityInput.value = template.modality || "";
  if (!before.topic.trim()) state.reportMeta.topic = template.topic || "";
  if (!before.bodyPart.trim()) state.reportMeta.bodyPart = template.bodyPart || "";
  setEditorHtml(els.reportTextEditor, html);
  scheduleReportAutosave(100);
}

// Restore the report from before the add, unless it was edited since, so an
// Undo never throws away typing done after the toast appeared.
function undoCombinedTemplate(before, after, { track = true } = {}) {
  if (getEditorHtml(els.reportTextEditor) !== after) {
    showToast("Report changed since", "Use Ctrl+Z in the report to undo instead.", "info");
    return false;
  }
  els.reportTitleInput.value = before.title;
  els.reportModalityInput.value = before.modality;
  state.reportMeta.topic = before.topic;
  state.reportMeta.bodyPart = before.bodyPart;
  setEditorHtml(els.reportTextEditor, before.html);
  scheduleReportAutosave(100);
  if (track) trackFeature("template.combine.undo");
  return true;
}

function blankReport() {
  state.suppressReportAutosave = true;
  resetReportDraft();
  setPrior(null, { autosave: false });
  clearRefine();
  state.selectedTemplate = null;
  els.reportTitleInput.value = "";
  els.reportModalityInput.value = "";
  state.reportMeta.topic = "";
  state.reportMeta.bodyPart = "";
  state.reportMeta.keywords = "";
  els.reportNoteInput.value = "";
  els.reportInterestingInput.checked = false;
  setEditorHtml(els.reportTextEditor, "");
  state.suppressReportAutosave = false;
  showMode("writer");
  els.reportTitleInput.focus();
}

async function startNewReport() {
  const canReplace = await discardWorkingDraft("Start a new report and discard the current draft?");
  if (!canReplace) return false;
  blankReport();
  trackFeature("report.new");
  return true;
}

async function selectTemplate(id) {
  const template = state.templates.find(item => item.id === id);
  if (!template) return;
  setReferenceDrawer(false);
  await useTemplateForReport(template);
}

function editTemplate(id) {
  const template = state.templates.find(item => item.id === id);
  if (!template) return;
  state.templateDraftId = template.id;
  updateTemplateModeBadge();
  els.templateTitleInput.value = template.title || "";
  els.templateModalityInput.value = template.modality || "";
  els.templateTopicInput.value = template.topic || "";
  els.templateBodyPartInput.value = template.bodyPart || "";
  setTemplateKind(template.kind || "normal");
  setEditorHtml(els.templateTextEditor, template.report || "");
  updateEditorDatalists("template");
  showMode("builder");
  focusEditor(els.templateTextEditor);
}

// Saved keywords are "title topic bodyPart keywords note" (see reportData).
// Take back only the keywords part so re-saving doesn't stack copies of the
// title and HN, which would otherwise pile up unseen (there's no field for it).
function ownReportKeywords(report) {
  let words = report.keywords || "";
  const prefix = `${report.title || ""} ${report.topic || ""} ${report.bodyPart || ""} `;
  if (!words.startsWith(prefix)) return words;
  words = words.slice(prefix.length);
  const suffix = ` ${report.note || ""}`;
  if (words.endsWith(suffix)) words = words.slice(0, -suffix.length);
  return words.trim();
}

function reportData() {
  return {
    title: els.reportTitleInput.value.trim() || "Untitled report",
    modality: els.reportModalityInput.value.trim(),
    topic: state.reportMeta.topic.trim(),
    bodyPart: state.reportMeta.bodyPart.trim(),
    kind: "final-report",
    report: getEditorHtml(els.reportTextEditor),
    keywords: `${els.reportTitleInput.value} ${state.reportMeta.topic} ${state.reportMeta.bodyPart} ${state.reportMeta.keywords} ${els.reportNoteInput.value}`,
    sourceType: "final-report",
    sourceDate: state.reportDraftSourceDate || new Date().toISOString(),
    note: els.reportNoteInput.value.trim(),
    isInteresting: els.reportInterestingInput.checked,
    owner: state.auth?.user?.id || ""
  };
}

function showContextMenu(x, y, actions) {
  if (!els.contextMenu) return;
  const swatches = actions.map((action, index) => ({ action, index })).filter(({ action }) => action.noteColor !== undefined);
  const swatchRow = swatches.length ? `<div class="context-menu-swatches" role="group" aria-label="Note color">${swatches.map(({ action, index }) => (
    `<button class="context-swatch${action.current ? " is-current" : ""}" data-action-index="${index}" data-note-color="${action.noteColor}" type="button" aria-label="${escapeHtml(action.label)}" aria-pressed="${action.current ? "true" : "false"}" title="${escapeHtml(action.label)}"></button>`
  )).join("")}</div>` : "";
  els.contextMenu.innerHTML = swatchRow + actions.map((action, index) => (
    action.noteColor !== undefined ? "" : `<button class="${action.danger ? "danger" : ""}" data-action-index="${index}" type="button">${escapeHtml(action.label)}</button>`
  )).join("");
  els.contextMenu.classList.remove("hidden");
  // Keep the whole menu on screen: open up or left of the pointer when it
  // would run past the bottom or right edge.
  const margin = 8;
  const { width, height } = els.contextMenu.getBoundingClientRect();
  const left = x + width + margin > window.innerWidth ? x - width : x;
  const top = y + height + margin > window.innerHeight ? y - height : y;
  els.contextMenu.style.left = `${Math.max(margin, Math.min(left, window.innerWidth - width - margin))}px`;
  els.contextMenu.style.top = `${Math.max(margin, Math.min(top, window.innerHeight - height - margin))}px`;
  els.contextMenu.onclick = async event => {
    const button = event.target.closest("[data-action-index]");
    if (!button) return;
    els.contextMenu.classList.add("hidden");
    try {
      await actions[Number(button.dataset.actionIndex)].run();
    } catch (error) {
      showToast("Action failed", friendlyErrorMessage(error) || "Please try again.", "error");
    }
  };
}

function hideContextMenu() {
  if (!els.contextMenu) return;
  els.contextMenu.classList.add("hidden");
}

function showToast(title, message = "", type = "success", { actions = [], duration = 2600 } = {}) {
  if (!els.toastStack) return;
  const toast = document.createElement("div");
  toast.className = `toast ${type}${actions.length ? " has-actions" : ""}`;
  const buttons = actions.map((action, index) => (
    `<button type="button" data-toast-action="${index}">${escapeHtml(action.label)}</button>`
  )).join("");
  toast.innerHTML = `<div><strong>${escapeHtml(title)}</strong>${message ? `<span>${escapeHtml(message)}</span>` : ""}${buttons ? `<div class="toast-actions">${buttons}</div>` : ""}</div>`;
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    toast.classList.add("leaving");
    toast.addEventListener("animationend", () => toast.remove(), { once: true });
  };
  toast.addEventListener("click", event => {
    const button = event.target.closest("[data-toast-action]");
    if (!button) return;
    dismiss();
    actions[Number(button.dataset.toastAction)]?.run();
  });
  els.toastStack.appendChild(toast);
  window.setTimeout(dismiss, duration);
}

async function withButtonFeedback(button, busyLabel, action, doneLabel = null) {
  const original = button?.textContent;
  try {
    if (button) {
      button.disabled = true;
      button.classList.add("is-busy");
      button.textContent = busyLabel;
    }
    const result = await action();
    if (button) {
      button.classList.remove("is-busy");
      if (result !== false) {
        button.classList.add("is-done");
        if (doneLabel) button.textContent = doneLabel;
      }
      window.setTimeout(() => {
        button.classList.remove("is-done");
        button.disabled = false;
        button.textContent = original;
      }, 850);
    }
    return result;
  } catch (error) {
    if (button) {
      button.classList.remove("is-busy", "is-done");
      button.disabled = false;
      button.textContent = original;
    }
    showToast("Action failed", friendlyErrorMessage(error) || "Please try again.", "error");
    return false;
  }
}

// Shared OpenAI call (pb_hooks/pawplate_openai.pb.js). The prompt lives
// here; the server only adds the key and model. Returns parsed JSON when a
// schema is given, otherwise text.
async function askOpenAI({ instructions, input, schema = null, reasoning = "low", timeoutMs = OPENAI_TIMEOUT_MS }) {
  const response = await authenticatedFetch(`${POCKETBASE_URL.replace(/\/$/, "")}/api/pawplate/openai`, {
    method: "POST",
    timeoutMs,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ instructions, input, schema, reasoning })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "The AI request failed.");
  return payload.output;
}

const REPORT_NAME_PROMPT = [
  "You name saved radiology reports so a radiologist can find them later in a work log and search.",
  "",
  "Return exactly 3 different names, best first:",
  "1. Exam + main diagnosis, e.g. \"CT Brain - Acute left MCA infarct\".",
  "2. Exam + the main diagnosis and the next most important one, e.g. \"CT Abdomen - HCC with portal vein thrombosis, cirrhosis\".",
  "3. The diagnosis alone, without the exam.",
  "",
  "- Take the exam from the current title, dropping any old \" - diagnosis\" part. If the current title names no exam, leave the exam out.",
  "- Short, specific, standard radiology terms and abbreviations (HCC, PE, MCA, s/p). No full sentences, no filler such as \"findings consistent with\", no trailing period.",
  "- Keep laterality, location and acuity when they matter; keep important uncertainty short (\"suspected\").",
  "- For a normal study use \"Normal\" or the pertinent negative, e.g. \"No acute intracranial abnormality\".",
  "- Each name under 80 characters. Use only facts in the impression. Never include patient identifiers, HN, accession numbers, dates or names of people."
].join("\n");

const REPORT_NAME_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: { names: { type: "array", items: { type: "string" } } },
  required: ["names"]
};

// Only the exam title and the impression are sent; never the HN, note or
// the rest of the report.
async function fetchGptReportNames(title, impression) {
  const output = await askOpenAI({
    instructions: REPORT_NAME_PROMPT,
    input: `Current title: ${title || "(none)"}\n\nImpression:\n${impression}`,
    schema: REPORT_NAME_SCHEMA,
    timeoutMs: REPORT_NAME_TIMEOUT_MS
  });
  const names = (output?.names || [])
    .map(name => String(name || "").replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim().slice(0, 300))
    .filter(Boolean);
  const unique = names.filter((name, index) => names.findIndex(other => other.toLowerCase() === name.toLowerCase()) === index).slice(0, 3);
  if (!unique.length) throw new Error("No names returned.");
  return unique;
}

// Resolves with the chosen name, or null when the save is cancelled. Skipped
// when there is no impression, or it has not changed since this report was
// saved in this session. Opening an old report always asks again.
function confirmReportName() {
  const current = els.reportTitleInput.value.trim();
  const html = getEditorHtml(els.reportTextEditor);
  const impression = impressionText(html);
  if (!impression || impression === state.reportNamedImpression) {
    return Promise.resolve(current);
  }
  const keep = current && !/^untitled/i.test(current) ? current : "";
  let suggestions = [];
  let edited = false;
  const markActive = () => {
    els.reportNameSuggestions.querySelectorAll("[data-report-name]").forEach(button => {
      button.classList.toggle("active", button.dataset.reportName === els.reportNameInput.value);
    });
  };
  const render = (names, hint, loading = false) => {
    suggestions = names;
    els.reportNameHint.textContent = hint;
    els.reportNameSuggestions.innerHTML = [
      loading ? `<span class="report-name-loading">Asking GPT...</span>` : "",
      ...names.map(name => `<button type="button" data-report-name="${escapeHtml(name)}">${escapeHtml(name)}</button>`),
      keep ? `<button type="button" class="keep" data-report-name="${escapeHtml(keep)}">Keep "${escapeHtml(keep)}"</button>` : ""
    ].join("");
    if (!edited && names.length) els.reportNameInput.value = names[0];
    markActive();
  };
  els.reportNameInput.value = keep;
  render([], "GPT is suggesting names from the impression.", true);
  trackFeature("report.name.suggested");
  return new Promise(resolve => {
    let done = false;
    fetchGptReportNames(current, impression)
      .then(names => {
        if (!done) render(names, "Suggested by GPT from the impression. Pick one or edit it.");
      })
      .catch(error => {
        console.warn("GPT title suggestions failed.", error);
        if (!done) render(suggestReportNames(html, current), "GPT is unavailable, so these come from the impression text. Pick one or edit it.");
      });
    const finish = name => {
      done = true;
      els.reportNameForm.removeEventListener("submit", onSubmit);
      els.reportNameSuggestions.removeEventListener("click", onPick);
      els.reportNameInput.removeEventListener("input", onInput);
      els.cancelReportNameBtn.removeEventListener("click", onCancel);
      els.reportNameDialog.removeEventListener("cancel", onCancel);
      if (els.reportNameDialog.open) els.reportNameDialog.close();
      resolve(name);
    };
    const onSubmit = event => {
      event.preventDefault();
      const name = els.reportNameInput.value.replace(/\s+/g, " ").trim();
      trackFeature(keep && name === keep ? "report.name.kept" : suggestions.includes(name) ? "report.name.picked" : "report.name.edited");
      finish(name || current);
    };
    const onPick = event => {
      const button = event.target.closest("[data-report-name]");
      if (!button) return;
      edited = true;
      els.reportNameInput.value = button.dataset.reportName;
      markActive();
      els.reportNameInput.focus();
    };
    const onInput = () => {
      edited = true;
      markActive();
    };
    const onCancel = event => {
      event?.preventDefault();
      finish(null);
    };
    els.reportNameForm.addEventListener("submit", onSubmit);
    els.reportNameSuggestions.addEventListener("click", onPick);
    els.reportNameInput.addEventListener("input", onInput);
    els.cancelReportNameBtn.addEventListener("click", onCancel);
    els.reportNameDialog.addEventListener("cancel", onCancel);
    els.reportNameDialog.showModal();
    els.reportNameInput.focus();
  });
}

async function saveFullReport() {
  if (!getEditorText(els.reportTextEditor)) {
    showToast("Nothing to save", "Type a report first.", "info");
    return false;
  }
  const name = await confirmReportName();
  if (name === null) return false;
  els.reportTitleInput.value = name;
  const data = reportData();
  const namedImpression = impressionText(data.report);
  const wasExisting = Boolean(state.reportDraftId);
  if (state.reportDraftId) {
    await pbUpdate("old_reports", state.reportDraftId, data);
  } else {
    const created = await pbCreate("old_reports", data);
    state.reportDraftId = created.id;
    state.reportDraftSourceDate = created.sourceDate || data.sourceDate;
    updateReportModeBadge();
  }
  state.reportNamedImpression = namedImpression;
  await linkReportFollowUps(state.reportDraftId, data);
  const priorSaved = await saveReportPrior(state.reportDraftId);
  await clearWorkingDraft();
  els.oldSearchInput.value = data.title;
  state.selectedOldReport = null;
  await loadOldReports();
  await loadWorkLog();
  trackFeature(wasExisting ? "report.save.updated" : "report.save.created");
  if (priorSaved) {
    showToast(wasExisting ? "Report updated" : "Report created", data.isInteresting ? "Saved and marked as interesting." : "Updated in Old Reports and Work Log.");
  }
  // The next report is another case, so it starts without this prior.
  setPrior(null, { autosave: false });
  clearRefine();
  showMode("builder");
  return true;
}

function savedDate(report) {
  const value = report.sourceDate || report.created;
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthKey(date) {
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function sameMonth(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

function reportMatchesQuery(report, query) {
  if (!query) return true;
  const haystack = [
    report.title,
    report.modality,
    report.topic,
    report.bodyPart,
    report.keywords,
    report.note,
    reportNoteText(report.id),
    plainText(report.report)
  ].join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).every(term => haystack.includes(term));
}

// ---- Search across every saved report ----
// The Work Log list loads only the newest 500 reports. Searching (or the
// modality filter) loads every report into an in-memory index, never to disk,
// and keeps it in sync with changes until sign-out.
const worklogSearch = { interesting: [], index: null, status: "idle", syncedAt: "", generation: 0, syncing: null };
const WORKLOG_SEARCH_RENDER_LIMIT = 500;

function resetWorklogSearchIndex() {
  worklogSearch.interesting = [];
  worklogSearch.index = null;
  worklogSearch.status = "idle";
  worklogSearch.syncedAt = "";
  worklogSearch.syncing = null;
  worklogSearch.generation += 1;
}

function worklogSearchText(report) {
  return [
    report.title,
    report.modality,
    report.topic,
    report.bodyPart,
    report.keywords,
    report.note,
    stripHtml(report.report)
  ].join(" ");
}

function indexWorklogReports(items) {
  for (const item of items) {
    upsertReport(worklogSearch.index, item, worklogSearchText(item));
    if (String(item.updated || "") > worklogSearch.syncedAt) worklogSearch.syncedAt = String(item.updated);
  }
}

function findWorklogReport(id) {
  return state.workLogReports.find(item => item.id === id)
    || (worklogSearch.index && getIndexedReport(worklogSearch.index, id))
    || worklogSearch.interesting.find(item => item.id === id)
    || null;
}

// Interesting reports can be older than the newest 500, so they are fetched
// on their own (in memory only, like everything else here).
async function loadInterestingReports() {
  const request = beginDataLoad("interestingReports");
  const items = [];
  try {
    for (let page = 1; page < 20; page += 1) {
      const data = await pbList("old_reports", {
        page,
        perPage: 500,
        sort: "-created",
        filter: 'sourceType="final-report" && isInteresting=true',
        fields: WORKLOG_REPORT_FIELDS
      });
      items.push(...data.items);
      if (page >= data.totalPages) break;
    }
  } catch (error) {
    console.warn("Interesting cases could not load", error);
    return false;
  }
  if (!isCurrentDataLoad("interestingReports", request)) return false;
  worklogSearch.interesting = items;
  renderInterestingCases();
  renderWorkLog();
  return true;
}

// Every interesting report: fetched list, then the search index, with the
// loaded Work Log copies (the ones edits update) winning.
function allInterestingReports() {
  const byId = new Map();
  for (const report of worklogSearch.interesting) byId.set(report.id, report);
  if (worklogSearch.status === "ready" && worklogSearch.index) {
    for (const report of indexedReports(worklogSearch.index)) {
      if (report.isInteresting || byId.has(report.id)) byId.set(report.id, report);
    }
  }
  for (const report of state.workLogReports) {
    if (report.isInteresting || byId.has(report.id)) byId.set(report.id, report);
  }
  return [...byId.values()]
    .filter(report => report.isInteresting)
    .sort((a, b) => String(b.created).localeCompare(String(a.created)));
}

function searchReportList(reports, query) {
  if (!query) return { reports, highlightQuery: query };
  const index = createReportIndex();
  for (const report of reports) upsertReport(index, report, worklogSearchText(report));
  const found = searchReports(index, query, { extraText: reportNoteText });
  const byDate = (a, b) => String(b.report.created).localeCompare(String(a.report.created));
  found.results.sort((a, b) => (a.exact === b.exact ? byDate(a, b) : a.exact ? -1 : 1));
  return {
    reports: found.results.map(result => result.report),
    highlightQuery: [...found.terms, ...found.fuzzyWords.slice(0, 40)].join(" ")
  };
}

const nextFrame = () => new Promise(resolve => window.setTimeout(resolve, 0));

async function ensureWorklogSearchIndex() {
  if (worklogSearch.status === "loading" || worklogSearch.status === "ready") return;
  if (!state.auth?.user?.id) return;
  const generation = worklogSearch.generation;
  worklogSearch.status = "loading";
  worklogSearch.index = createReportIndex();
  worklogSearch.syncedAt = "";
  renderWorkLog();
  const fetchPage = page => pbList("old_reports", {
    page,
    perPage: 500,
    sort: "-created",
    filter: 'sourceType="final-report"',
    fields: WORKLOG_REPORT_FIELDS,
    ...(page === 1 ? {} : { skipTotal: "1" })
  });
  try {
    const first = await fetchPage(1);
    if (generation !== worklogSearch.generation) return;
    indexWorklogReports(first.items);
    const pages = [];
    for (let page = 2; page <= Math.min(first.totalPages || 1, 200); page += 1) pages.push(page);
    // A few pages at a time keeps it quick without flooding the server.
    for (let i = 0; i < pages.length; i += 4) {
      const batch = await Promise.all(pages.slice(i, i + 4).map(fetchPage));
      if (generation !== worklogSearch.generation) return;
      for (const data of batch) {
        indexWorklogReports(data.items);
        await nextFrame();
      }
    }
    worklogSearch.status = "ready";
  } catch (error) {
    if (generation !== worklogSearch.generation) return;
    console.warn("Search index could not load", error);
    worklogSearch.status = "failed";
    worklogSearch.index = null;
    showToast("Search covers recent reports only", "Older reports could not load. Search again to retry.", "error");
  }
  renderWorkLog();
}

// Pulls reports created or edited since the index was built, so renames,
// date changes and new saves show up in search without reloading everything.
function syncWorklogSearchIndex() {
  if (worklogSearch.status !== "ready" || worklogSearch.syncing) return worklogSearch.syncing;
  const generation = worklogSearch.generation;
  const since = worklogSearch.syncedAt;
  worklogSearch.syncing = (async () => {
    try {
      for (let page = 1; page < 40; page += 1) {
        const data = await pbList("old_reports", {
          page,
          perPage: 500,
          sort: "updated",
          filter: `sourceType="final-report"${since ? ` && updated>"${escapeFilter(since)}"` : ""}`,
          fields: WORKLOG_REPORT_FIELDS
        });
        if (generation !== worklogSearch.generation) return;
        indexWorklogReports(data.items);
        if (page >= data.totalPages) break;
      }
    } catch (error) {
      console.warn("Search index could not refresh", error);
    } finally {
      if (generation === worklogSearch.generation) worklogSearch.syncing = null;
    }
    if (generation === worklogSearch.generation && els.worklogSearchInput.value.trim()) renderWorkLog();
  })();
  return worklogSearch.syncing;
}

// Drops deleted reports from the index once the full id list is known.
function pruneWorklogSearchIndex(records) {
  if (!worklogSearch.index) return;
  const ids = new Set(records.map(record => record.id));
  for (const report of indexedReports(worklogSearch.index)) {
    if (!ids.has(report.id)) removeReport(worklogSearch.index, report.id);
  }
}

// Loaded reports win over indexed copies: they are the ones edits update.
function preferLoadedReports(reports) {
  const loaded = new Map(state.workLogReports.map(report => [report.id, report]));
  return reports.map(report => loaded.get(report.id) || report);
}

function filteredWorklogReports() {
  const query = els.worklogSearchInput.value.trim();
  const ready = worklogSearch.status === "ready" && worklogSearch.index;
  let reports;
  let highlightQuery = query;
  if (query && ready) {
    const found = searchReports(worklogSearch.index, query, { extraText: reportNoteText });
    const byDate = (a, b) => String(b.report.created).localeCompare(String(a.report.created));
    found.results.sort((a, b) => (a.exact === b.exact ? byDate(a, b) : a.exact ? -1 : 1));
    reports = preferLoadedReports(found.results.map(result => result.report));
    highlightQuery = [...found.terms, ...found.fuzzyWords.slice(0, 40)].join(" ");
  } else if (!query && state.worklogModality && ready) {
    reports = preferLoadedReports(indexedReports(worklogSearch.index))
      .sort((a, b) => String(b.created).localeCompare(String(a.created)));
  } else {
    reports = state.workLogReports.filter(report => reportMatchesQuery(report, query));
  }
  reports = reports
    .filter(report => !state.worklogSelectedDate || dateKey(savedDate(report) || new Date(0)) === state.worklogSelectedDate)
    .filter(report => !state.worklogModality || (classifyWorklogModality(report.modality) || "Other") === state.worklogModality);
  return { reports, highlightQuery };
}

function worklogSearchStatusHtml(query, matchCount) {
  if (!query && !state.worklogModality) return "";
  let text = "";
  if (worklogSearch.status === "loading") {
    const loaded = worklogSearch.index ? indexSize(worklogSearch.index) : 0;
    text = `Showing matches in the newest ${state.workLogReports.length} reports. Loading all reports for search (${loaded} so far)...`;
  } else if (worklogSearch.status === "failed") {
    text = `Only the newest ${state.workLogReports.length} reports were searched. Older reports could not load.`;
  } else if (worklogSearch.status === "ready" && query) {
    text = `${matchCount} ${matchCount === 1 ? "match" : "matches"} in all ${indexSize(worklogSearch.index)} reports`;
    if (matchCount > WORKLOG_SEARCH_RENDER_LIMIT) text += `. Showing the first ${WORKLOG_SEARCH_RENDER_LIMIT}; add another word to narrow it down`;
  } else if (worklogSearch.status === "ready" && matchCount > WORKLOG_SEARCH_RENDER_LIMIT) {
    text = `Showing the newest ${WORKLOG_SEARCH_RENDER_LIMIT} of ${matchCount} reports`;
  }
  return text ? `<div class="worklog-search-status">${escapeHtml(text)}</div>` : "";
}

const WORKLOG_MODALITIES = ["CT", "US", "CR", "MR", "MMG"];

// Every saved report once stats have loaded, otherwise the (capped) list.
function worklogStatRecords() {
  return state.worklogStatsLoaded ? state.worklogStats : state.workLogReports;
}

// Per-date counts: { total, CT, US, CR, MR, MMG, Other } keyed by YYYY-MM-DD.
function worklogDateCounts(records = worklogStatRecords()) {
  const counts = new Map();
  for (const report of records) {
    const date = savedDate(report);
    if (!date) continue;
    const key = dateKey(date);
    const day = counts.get(key) || { total: 0, CT: 0, US: 0, CR: 0, MR: 0, MMG: 0, Other: 0 };
    day.total += 1;
    day[classifyWorklogModality(report.modality) || "Other"] += 1;
    counts.set(key, day);
  }
  return counts;
}

// Normalize free-text modality entries into the five work-log buckets:
// CT, US, CR (plain film / X-ray), MR (MRI), MMG (mammography). Returns "" when
// unknown; fluoroscopy and everything else count as Other.
function classifyWorklogModality(modality) {
  const raw = String(modality || "").toLowerCase();
  if (!raw.trim()) return "";
  if (/(mri|\bmr\b|magnetic resonance)/.test(raw)) return "MR";
  if (/\bct\b|ct angi|cta\b|mdct|ncct|computed tomo/.test(raw)) return "CT";
  if (/ultrasound|\bus\b|sonogr|\bsono\b/.test(raw)) return "US";
  if (/mammo|\bmmg\b|\bmg\b|tomosynth|\bdbt\b/.test(raw)) return "MMG";
  if (/\bcr\b|\bdx\b|\bdr\b|film|x-?ray|\bxr\b|\bcxr\b|radiograph|plain film/.test(raw)) return "CR";
  return "";
}

function worklogModalityCounts(reports = worklogStatRecords()) {
  const counts = { CT: 0, US: 0, CR: 0, MR: 0, MMG: 0, Other: 0 };
  for (const report of reports) {
    counts[classifyWorklogModality(report.modality) || "Other"] += 1;
  }
  return counts;
}

const WORKLOG_REPORT_FIELDS = "id,title,modality,topic,bodyPart,keywords,report,sourceDate,created,updated,note,isInteresting,owner";

async function loadWorkLog() {
  const request = beginDataLoad("workLog");
  await loadReportNotes();
  const data = await pbList("old_reports", {
    page: 1,
    perPage: 500,
    sort: "-created",
    filter: 'sourceType="final-report"',
    fields: WORKLOG_REPORT_FIELDS
  });
  if (!isCurrentDataLoad("workLog", request)) return false;
  state.workLogReports = data.items;
  loadWorklogStats();
  loadInterestingReports();
  syncWorklogSearchIndex();
  if (state.selectedWorklogReport) {
    state.selectedWorklogReport = state.workLogReports.find(item => item.id === state.selectedWorklogReport.id)
      || (state.selectedWorklogReport.openedFromFollowUp ? state.selectedWorklogReport : null);
  }
  renderWorkLog();
  renderInterestingCases();
  renderWorklogPreview();
  return true;
}

// Loads modality and dates for every saved report (500 per page). Failures
// leave the calendar on the capped list rather than blocking the Work Log.
async function loadWorklogStats() {
  const request = beginDataLoad("worklogStats");
  const records = [];
  try {
    for (let page = 1; page < 80; page += 1) {
      const data = await pbList("old_reports", {
        page,
        perPage: 500,
        sort: "created",
        filter: 'sourceType="final-report"',
        fields: "id,modality,sourceDate,created"
      });
      records.push(...data.items);
      if (page >= data.totalPages) break;
    }
  } catch (error) {
    console.warn("Work Log stats could not load", error);
    return false;
  }
  if (!isCurrentDataLoad("worklogStats", request)) return false;
  state.worklogStats = records;
  state.worklogStatsLoaded = true;
  if (worklogSearch.status === "ready") pruneWorklogSearchIndex(records);
  renderWorkLog();
  return true;
}

// The Work Log list only holds the newest 500 reports, but the calendar counts
// every report. When a selected day has reports outside that list, fetch just
// those (by id from the stats) and merge them in. Returns true while loading.
const worklogDayLoads = new Map();
function ensureWorklogDayReports() {
  const day = state.worklogSelectedDate;
  if (!day || !state.worklogStatsLoaded) return false;
  const status = worklogDayLoads.get(day);
  if (status === "loading") return true;
  if (status === "failed") return false;
  const loaded = new Set(state.workLogReports.map(report => report.id));
  const missing = state.worklogStats
    .filter(record => !loaded.has(record.id) && dateKey(savedDate(record) || new Date(0)) === day)
    .map(record => record.id);
  if (!missing.length) return false;
  worklogDayLoads.set(day, "loading");
  (async () => {
    try {
      const items = [];
      for (let i = 0; i < missing.length; i += 50) {
        const ids = missing.slice(i, i + 50);
        const data = await pbList("old_reports", {
          page: 1,
          perPage: 50,
          filter: ids.map(id => `id="${id.replace(/[^a-zA-Z0-9]/g, "")}"`).join(" || "),
          fields: WORKLOG_REPORT_FIELDS
        });
        items.push(...data.items);
      }
      const present = new Set(state.workLogReports.map(report => report.id));
      state.workLogReports = state.workLogReports
        .concat(items.filter(item => !present.has(item.id)))
        .sort((a, b) => String(b.created).localeCompare(String(a.created)));
      worklogDayLoads.delete(day);
    } catch (error) {
      console.warn("Work Log day reports could not load", error);
      worklogDayLoads.set(day, "failed");
      showToast("Reports not loaded", `Could not load reports for ${day}. Click the date again to retry.`, "error");
    }
    renderWorkLog();
  })();
  return true;
}

function renderWorkLog() {
  const query = els.worklogSearchInput.value.trim();
  const { reports: allMatches, highlightQuery } = filteredWorklogReports();
  const reports = allMatches.slice(0, WORKLOG_SEARCH_RENDER_LIMIT);
  const searchStatus = worklogSearchStatusHtml(query, allMatches.length);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const counts = worklogDateCounts();
  const todayCount = counts.get(dateKey(today))?.total || 0;
  const interestingCount = allInterestingReports().length;
  const activeDays = counts.size;
  const modalityCounts = worklogModalityCounts();
  els.worklogSummary.innerHTML = [
    ["Total", worklogStatRecords().length, `${todayCount} saved today · ${activeDays} active days · ${interestingCount} interesting`],
    ["CT", modalityCounts.CT, "Computed tomography"],
    ["US", modalityCounts.US, "Ultrasound"],
    ["CR", modalityCounts.CR, "Plain film / X-ray"],
    ["MR", modalityCounts.MR, "MRI"],
    ["MMG", modalityCounts.MMG, "Mammography"],
    ["Other", modalityCounts.Other, "Fluoroscopy and other modalities"]
  ].map(([label, value, title], index) => {
    const modality = index ? label : "";
    const active = modality && state.worklogModality === modality;
    const hint = modality ? (active ? "Click to show all modalities" : `Click to show only ${label}`) : "Click to show all modalities";
    return `<button type="button" class="summary-card${modality ? ` mod-${label.toLowerCase()}` : ""}${active ? " active" : ""}" data-worklog-modality="${modality}" aria-pressed="${active ? "true" : "false"}" title="${escapeHtml(`${title || label}. ${hint}`)}"><strong>${value}</strong><span>${label}</span></button>`;
  }).join("");
  els.worklogSummary.classList.toggle("filtering", Boolean(state.worklogModality));
  updateTopbarCrowding();

  if (state.worklogPanel === "trends") renderWorklogTrends(today);
  else renderWorklogCalendar(counts, today);

  const dayLoading = ensureWorklogDayReports();
  if (!reports.length && dayLoading) {
    els.worklogList.innerHTML = `<div class="empty">Loading reports for ${escapeHtml(state.worklogSelectedDate)}...</div>`;
    return;
  }
  if (!reports.length && query) {
    els.worklogList.innerHTML = `${searchStatus}<div class="empty">${worklogSearch.status === "loading" ? "No matches yet in the newest reports. Still loading the rest..." : `No reports match "${escapeHtml(query)}".`}</div>`;
    return;
  }
  if (!reports.length) {
    els.worklogList.innerHTML = `${searchStatus}<div class="empty">${state.worklogModality || state.worklogSelectedDate ? `No saved ${state.worklogModality ? `${escapeHtml(state.worklogModality)} ` : ""}reports${state.worklogSelectedDate ? ` on ${escapeHtml(state.worklogSelectedDate)}` : ""}.` : "Saved reports will build your personal work log here."}</div>`;
    return;
  }
  const followUps = openFollowUpsByReport();
  els.worklogList.innerHTML = searchStatus + reports.map((report, index) => {
    const date = savedDate(report);
    const personalNote = reportNoteText(report.id);
    const followUp = followUps.get(report.id);
    const reportExcerpt = report.report ? snippet(report.report, highlightQuery) : "";
    return `
      <button class="result-item ${state.selectedWorklogReport?.id === report.id ? "active" : ""}" data-worklog-id="${report.id}" type="button">
        <span class="result-no">${index + 1}.</span>
        <span>
          <span class="result-title">${highlight(report.title || "Untitled", highlightQuery)}${report.isInteresting ? '<span class="interesting-badge">Interesting</span>' : ""}${personalNote ? '<span class="note-dot" aria-label="Has personal note"></span>' : ""}${followUp ? `<span class="follow-up-tag${isFollowUpDue(followUp) ? " due" : ""}">Follow-up ${escapeHtml(followUpDateLabel(followUp.dueDate, { weekday: false }))}</span>` : ""}</span>
          <span class="result-meta">${escapeHtml(date ? dateKey(date) : "No date")} / ${escapeHtml(report.modality || "Modality")} / ${escapeHtml(report.topic || "Topic")} / ${escapeHtml(report.bodyPart || "Body part")}</span>
          ${report.keywords ? `<span class="result-snippet"><strong>Keywords:</strong> ${highlight(report.keywords, highlightQuery)}</span>` : ""}
          ${report.note ? `<span class="result-snippet"><span class="copy-hn" data-copy-hn="${escapeHtml(report.note)}" title="Click to copy HN">${highlight(report.note, highlightQuery)}</span></span>` : ""}
          ${reportExcerpt ? `<span class="result-snippet result-report-snippet">${highlight(reportExcerpt, highlightQuery)}</span>` : ""}
          ${personalNote ? `<span class="report-note-snippet">${highlight(snippet(personalNote, highlightQuery), highlightQuery)}</span>` : ""}
        </span>
      </button>
    `;
  }).join("");
}

function selectWorklogReport(id) {
  const report = findWorklogReport(id);
  if (!report) return;
  if (state.selectedWorklogReport?.id !== id) setReportNotePopoverOpen(false);
  state.selectedWorklogReport = report;
  renderWorkLog();
  renderInterestingCases();
  renderWorklogPreview();
}

function closeWorklogPreview() {
  setReportNotePopoverOpen(false);
  state.selectedWorklogReport = null;
  renderWorkLog();
  renderInterestingCases();
  renderWorklogPreview();
}

function renderWorklogPreview() {
  const report = state.selectedWorklogReport;
  stopWorklogRename();
  els.renameWorklogReportBtn.classList.toggle("hidden", !report);
  els.worklogPreviewTitle.classList.toggle("renamable", Boolean(report));
  els.worklogPreviewTitle.title = report ? "Double-click to rename" : "";
  if (!report) {
    els.worklogPreviewTitle.textContent = "Select a report";
    els.worklogPreviewMeta.textContent = "";
    els.worklogPreviewText.textContent = "Select a report to preview it here.";
    renderWorklogPrior("");
    els.editWorklogReportBtn.disabled = true;
    els.quickReportNoteBtn.disabled = true;
    updateReportNoteButton();
    updateFollowUpButtons();
    return;
  }
  const date = savedDate(report);
  els.worklogPreviewTitle.textContent = report.title || "Untitled";
  els.worklogPreviewMeta.innerHTML = [
    date ? dateKey(date) : "",
    report.modality,
    report.topic,
    report.bodyPart
  ].filter(Boolean).map(escapeHtml)
    .concat(report.note ? [copyHnHtml(report.note)] : [])
    .join(" / ");
  els.worklogPreviewText.innerHTML = reportHtml(report.report);
  renderWorklogPrior(report.id);
  els.editWorklogReportBtn.disabled = false;
  els.quickReportNoteBtn.disabled = false;
  updateReportNoteButton();
  updateFollowUpButtons();
}

// HN (hospital number) is copied with one click wherever it is shown:
// Work Log preview, Work Log and Interesting lists, follow-up inbox.
function copyHnHtml(hn) {
  return `<span class="copy-hn" data-copy-hn="${escapeHtml(hn)}" title="Click to copy HN" role="button" tabindex="0">${escapeHtml(hn)}</span>`;
}

async function copyHn(hn) {
  const text = String(hn || "").trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (!ok) {
      showToast("HN not copied", "The browser blocked copying.", "error");
      return;
    }
  }
  showToast("HN copied", text);
  trackFeature("hn.copy");
}

document.addEventListener("click", event => {
  const target = event.target.closest?.("[data-copy-hn]");
  if (!target) return;
  // In the follow-up inbox the HN sits inside the "open report" button;
  // copying should not also leave the inbox.
  if (target.closest(".follow-up-main")) {
    event.preventDefault();
    event.stopPropagation();
  }
  copyHn(target.dataset.copyHn);
}, true);
document.addEventListener("keydown", event => {
  const target = event.target.closest?.("[data-copy-hn][tabindex]");
  if (!target || (event.key !== "Enter" && event.key !== " ")) return;
  event.preventDefault();
  copyHn(target.dataset.copyHn);
});

// Rename a saved report right in the Work Log preview: double-click the
// title (or press the pencil) to edit it in place. Enter or clicking away
// saves, Escape cancels.
function startWorklogRename(id = state.selectedWorklogReport?.id) {
  if (!id) return;
  if (state.selectedWorklogReport?.id !== id) selectWorklogReport(id);
  const report = state.selectedWorklogReport;
  if (!report) return;
  els.worklogTitleInput.value = report.title || "";
  els.worklogTitleInput.dataset.reportId = report.id;
  els.worklogPreviewTitle.classList.add("hidden");
  els.renameWorklogReportBtn.classList.add("hidden");
  els.worklogTitleInput.classList.remove("hidden");
  els.worklogTitleInput.focus();
  els.worklogTitleInput.select();
  trackFeature("work_log.rename_report");
}

function stopWorklogRename() {
  if (els.worklogTitleInput.classList.contains("hidden")) return;
  delete els.worklogTitleInput.dataset.reportId;
  els.worklogTitleInput.classList.add("hidden");
  els.worklogPreviewTitle.classList.remove("hidden");
  els.renameWorklogReportBtn.classList.toggle("hidden", !state.selectedWorklogReport);
}

async function commitWorklogRename() {
  const id = els.worklogTitleInput.dataset.reportId;
  const title = els.worklogTitleInput.value.trim().replace(/\s+/g, " ");
  const report = findWorklogReport(id) || state.selectedWorklogReport;
  stopWorklogRename();
  if (!id || !report || !title || title === (report.title || "")) return;
  const oldTitle = report.title || "";
  const data = { title };
  // Keywords were saved as "title topic body part ...", so swap the old
  // title there too and search finds the report by its new name.
  if (oldTitle && typeof report.keywords === "string" && report.keywords.startsWith(oldTitle)) {
    data.keywords = title + report.keywords.slice(oldTitle.length);
  }
  els.worklogPreviewTitle.textContent = title;
  try {
    await pbUpdate("old_reports", id, data);
  } catch (error) {
    els.worklogPreviewTitle.textContent = oldTitle || "Untitled";
    showToast("Name not changed", error.message || "Could not save the new name.", "error");
    return;
  }
  for (const item of [report, state.selectedWorklogReport, ...state.workLogReports]) {
    if (item?.id === id) Object.assign(item, data);
  }
  if (state.reportDraftId === id) els.reportTitleInput.value = title;
  syncWorklogSearchIndex();
  renderWorkLog();
  renderInterestingCases();
  renderWorklogPreview();
  loadOldReports().catch(() => {});
  showToast("Report renamed", title);
}

// Small calendar that opens where the context menu was, so the date is picked
// by clicking a day. Resolves to "YYYY-MM-DD", or null when cancelled
// (Escape or clicking outside). The browser's own date picker could not be
// placed at the mouse, so this is drawn by the app.
function pickReportDate(current) {
  const anchorX = parseFloat(els.contextMenu?.style.left) || window.innerWidth / 2 - 120;
  const anchorY = parseFloat(els.contextMenu?.style.top) || window.innerHeight / 3;
  const today = dateKey(new Date());
  const start = new Date(`${current}T12:00:00`);
  let view = Number.isNaN(start.getTime()) ? new Date() : start;
  view = new Date(view.getFullYear(), view.getMonth(), 1);
  const popup = document.createElement("div");
  popup.className = "date-popup";
  popup.setAttribute("role", "dialog");
  popup.setAttribute("aria-label", "Pick report date");
  document.body.append(popup);

  const render = () => {
    const year = view.getFullYear();
    const month = view.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < new Date(year, month, 1).getDay(); i += 1) cells.push("<span></span>");
    for (let day = 1; day <= days; day += 1) {
      const key = dateKey(new Date(year, month, day));
      const classes = [key === current ? "selected" : "", key === today ? "today" : ""].filter(Boolean).join(" ");
      cells.push(`<button type="button" class="${classes}" data-date="${key}">${day}</button>`);
    }
    const title = view.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    popup.innerHTML = `
      <div class="date-popup-head">
        <button type="button" data-nav="-1" aria-label="Previous month">&lsaquo;</button>
        <strong>${escapeHtml(title)} <small>พ.ศ. ${year + 543}</small></strong>
        <button type="button" data-nav="1" aria-label="Next month">&rsaquo;</button>
      </div>
      <div class="date-popup-grid">
        ${["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(day => `<span class="date-popup-weekday">${day}</span>`).join("")}
        ${cells.join("")}
      </div>
      <div class="date-popup-foot"><button type="button" data-date="${today}">Today</button></div>`;
  };
  render();
  const margin = 8;
  popup.style.left = `${Math.max(margin, Math.min(anchorX, window.innerWidth - popup.offsetWidth - margin))}px`;
  popup.style.top = `${Math.max(margin, Math.min(anchorY, window.innerHeight - popup.offsetHeight - margin))}px`;

  return new Promise(resolve => {
    const onOutside = event => {
      if (!popup.contains(event.target)) finish(null);
    };
    const onKey = event => {
      if (event.key === "Escape") finish(null);
    };
    const finish = value => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("keydown", onKey, true);
      popup.remove();
      resolve(value);
    };
    popup.addEventListener("click", event => {
      const nav = event.target.closest("[data-nav]");
      if (nav) {
        view = new Date(view.getFullYear(), view.getMonth() + Number(nav.dataset.nav), 1);
        render();
        return;
      }
      const day = event.target.closest("[data-date]");
      if (day) finish(day.dataset.date);
    });
    // Attach after the menu click that opened the calendar has finished.
    window.setTimeout(() => {
      document.addEventListener("pointerdown", onOutside, true);
      document.addEventListener("keydown", onKey, true);
    }, 0);
  });
}

async function editWorklogDate(id) {
  const report = findWorklogReport(id);
  if (!report) return;
  const currentDate = savedDate(report);
  const current = currentDate ? dateKey(currentDate) : dateKey(new Date());
  const next = await pickReportDate(current);
  if (next === null || next.trim() === current) return;
  const trimmed = next.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    showToast("Date not changed", "Use YYYY-MM-DD format.", "error");
    return;
  }
  const parsed = new Date(`${trimmed}T12:00:00`);
  if (Number.isNaN(parsed.getTime()) || dateKey(parsed) !== trimmed) {
    showToast("Date not changed", "That date is not valid.", "error");
    return;
  }
  const sourceDate = parsed.toISOString();
  await pbUpdate("old_reports", id, { sourceDate });
  if (state.reportDraftId === id) state.reportDraftSourceDate = sourceDate;
  state.worklogMonth = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  state.worklogSelectedDate = trimmed;
  await loadWorkLog();
  await loadOldReports();
  showToast("Report date updated", trimmed);
}

function renderWorklogCalendar(counts, today) {
  const month = state.worklogMonth;
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const blanks = firstDay.getDay();
  const cells = [];
  for (let i = 0; i < blanks; i += 1) {
    cells.push(`<div class="calendar-day empty-day" aria-hidden="true"></div>`);
  }
  for (let day = 1; day <= lastDay.getDate(); day += 1) {
    const date = new Date(month.getFullYear(), month.getMonth(), day);
    const key = dateKey(date);
    const dayCounts = counts.get(key);
    const count = dayCounts?.total || 0;
    const level = count >= 4 ? 4 : count;
    const parts = dayCounts
      ? [...WORKLOG_MODALITIES, "Other"].map(name => [name, dayCounts[name]])
      : [];
    const classes = [
      "calendar-day",
      `level-${level}`,
      key === dateKey(today) ? "today" : "",
      key === state.worklogSelectedDate ? "selected" : ""
    ].filter(Boolean).join(" ");
    cells.push(`
      <button class="${classes}" type="button" data-worklog-date="${key}" title="${key}: ${count} report${count === 1 ? "" : "s"}${parts.map(([name, value]) => `\n${name}: ${value}`).join("")}">
        <span class="calendar-day-head">
          <span class="calendar-number">${day}</span>
          ${count ? `<span class="calendar-count" title="Total">${count}</span>` : ""}
        </span>
        ${parts.length ? `<span class="calendar-mods">${parts.map(([name, value]) => (value
          ? `<span class="calendar-mod mod-${name.toLowerCase()}" aria-label="${name} ${value}">${value}</span>`
          : `<span class="calendar-mod calendar-mod-empty" aria-hidden="true"></span>`)).join("")}</span>` : ""}
      </button>
    `);
  }
  els.worklogHeatmap.innerHTML = `
    <div class="calendar-head">
      <button type="button" data-calendar-action="prev" aria-label="Previous month">&lt;</button>
      <strong>${escapeHtml(monthKey(month))}</strong>
      <div>
        ${state.worklogSelectedDate ? `<button type="button" data-calendar-action="clear">Clear</button>` : ""}
        ${sameMonth(month, today) ? "" : `<button type="button" data-calendar-action="today">Today</button>`}
        <button type="button" data-calendar-action="next" aria-label="Next month">&gt;</button>
        <button type="button" class="calendar-panel-toggle" data-calendar-action="trends">Trends</button>
      </div>
    </div>
    <div class="calendar-weekdays">
      ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => `<span>${day}</span>`).join("")}
    </div>
    <div class="calendar-grid">${cells.join("")}</div>
    <div class="calendar-filter">${state.worklogSelectedDate ? `Filtered to ${escapeHtml(state.worklogSelectedDate)}` : "Click a date to filter saved reports."}</div>
  `;
}

function worklogMonthlyStats(endMonth, monthCount = 12) {
  const months = [];
  for (let offset = monthCount - 1; offset >= 0; offset -= 1) {
    const start = new Date(endMonth.getFullYear(), endMonth.getMonth() - offset, 1);
    months.push({
      key: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`,
      start,
      label: start.toLocaleDateString(undefined, { month: "short" }),
      total: 0,
      counts: { CT: 0, US: 0, CR: 0, MR: 0, MMG: 0, Other: 0 },
      days: new Set()
    });
  }
  const byKey = new Map(months.map(month => [month.key, month]));
  for (const report of worklogStatRecords()) {
    const date = savedDate(report);
    if (!date) continue;
    const day = dateKey(date);
    const month = byKey.get(day.slice(0, 7));
    if (!month) continue;
    month.total += 1;
    month.counts[classifyWorklogModality(report.modality) || "Other"] += 1;
    month.days.add(day);
  }
  return months.map(month => ({
    key: month.key,
    start: month.start,
    label: month.label,
    total: month.total,
    counts: month.counts,
    activeDays: month.days.size,
    perDay: month.days.size ? month.total / month.days.size : null
  }));
}

function formatStat(value, digits = 1) {
  return value === null || value === undefined ? "–" : value.toFixed(digits).replace(/\.0$/, "");
}

function worklogVolumeChart(months) {
  const width = 360;
  const height = 190;
  const top = 16;
  const bottom = 18;
  const left = 4;
  const plotHeight = height - top - bottom;
  const max = Math.max(1, ...months.map(month => month.total));
  const slot = (width - left * 2) / months.length;
  const barWidth = Math.min(22, slot * 0.64);
  const series = [...WORKLOG_MODALITIES, "Other"];
  const bars = months.map((month, index) => {
    const x = left + slot * index + (slot - barWidth) / 2;
    let y = top + plotHeight;
    const segments = series.filter(name => month.counts[name]).map(name => {
      const h = (month.counts[name] / max) * plotHeight;
      y -= h;
      const value = month.counts[name];
      // Label the segment only when the number fits inside it.
      const fits = h >= 8 && String(value).length * 4.3 <= barWidth - 2;
      return `<rect class="trend-seg mod-${name.toLowerCase()}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${Math.max(h, 0).toFixed(1)}"></rect>${fits ? `<text class="trend-seg-value" x="${(x + barWidth / 2).toFixed(1)}" y="${(y + h / 2).toFixed(1)}">${value}</text>` : ""}`;
    }).join("");
    const tip = [`${monthKey(month.start)}: ${month.total} report${month.total === 1 ? "" : "s"}`,
      ...series.filter(name => month.counts[name]).map(name => `${name}: ${month.counts[name]}`)].join("\n");
    return `
      <g><title>${escapeHtml(tip)}</title>
        <rect class="trend-hit" x="${(left + slot * index).toFixed(1)}" y="${top}" width="${slot.toFixed(1)}" height="${plotHeight}"></rect>
        ${segments}
        ${month.total ? `<text class="trend-value" x="${(x + barWidth / 2).toFixed(1)}" y="${(y - 3).toFixed(1)}">${month.total}</text>` : ""}
        <text class="trend-label" x="${(x + barWidth / 2).toFixed(1)}" y="${height - 5}">${escapeHtml(month.label)}</text>
      </g>`;
  }).join("");
  return `
    <svg class="trend-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Reports per month by modality">
      <line class="trend-axis" x1="${left}" x2="${width - left}" y1="${top + plotHeight}" y2="${top + plotHeight}"></line>
      ${bars}
    </svg>
    <div class="trend-legend">${series.map(name => `<span><i class="mod-${name.toLowerCase()}"></i>${name}</span>`).join("")}</div>
  `;
}

function trendDelta(current, previous, unit) {
  if (current === null || previous === null || !previous) return "";
  const change = ((current - previous) / previous) * 100;
  if (Math.abs(change) < 1) return `<span class="trend-delta">same as last month</span>`;
  return `<span class="trend-delta ${change > 0 ? "up" : "down"}">${change > 0 ? "↑" : "↓"} ${Math.abs(change).toFixed(0)}% ${unit}</span>`;
}

function renderWorklogTrends(today) {
  const endMonth = state.worklogMonth;
  const months = worklogMonthlyStats(endMonth);
  const current = months[months.length - 1];
  const previous = months[months.length - 2];
  els.worklogHeatmap.innerHTML = `
    <div class="calendar-head">
      <button type="button" data-calendar-action="prev" aria-label="Previous month">&lt;</button>
      <strong>12 months to ${escapeHtml(monthKey(endMonth))}</strong>
      <div>
        ${state.worklogSelectedDate ? `<button type="button" data-calendar-action="clear">Clear</button>` : ""}
        ${sameMonth(endMonth, today) ? "" : `<button type="button" data-calendar-action="today">Today</button>`}
        <button type="button" data-calendar-action="next" aria-label="Next month">&gt;</button>
        <button type="button" class="calendar-panel-toggle active" data-calendar-action="calendar">Calendar</button>
      </div>
    </div>
    <div class="trend-stats">
      <div><strong>${current.total}</strong><span>cases</span>${trendDelta(current.total, previous.total, "")}</div>
      <div><strong>${current.activeDays}</strong><span>active days</span></div>
      <div><strong>${formatStat(current.perDay)}</strong><span>cases / day</span>${trendDelta(current.perDay, previous.perDay, "")}</div>
    </div>
    <h4 class="trend-title">Reports per month</h4>
    ${worklogVolumeChart(months)}
    <div class="calendar-filter">Hover a month for its modality breakdown.</div>
  `;
}

function renderInterestingCases() {
  const query = els.interestingSearchInput.value.trim();
  const { reports, highlightQuery } = searchReportList(allInterestingReports(), query);
  if (!reports.length && query) {
    els.interestingList.innerHTML = `<div class="empty">No interesting cases match "${escapeHtml(query)}".</div>`;
    return;
  }
  if (!reports.length) {
    els.interestingList.innerHTML = `<div class="empty">Mark a saved report as interesting to keep it here for quick lookup.</div>`;
    return;
  }
  els.interestingList.innerHTML = reports.map((report, index) => {
    const personalNote = reportNoteText(report.id);
    const reportExcerpt = report.report ? snippet(report.report, highlightQuery) : "";
    return `
      <button class="result-item ${state.selectedWorklogReport?.id === report.id ? "active" : ""}" data-interesting-id="${report.id}" type="button">
        <span class="result-no">${index + 1}.</span>
        <span>
          <span class="result-title">${highlight(report.title || "Untitled", highlightQuery)}${personalNote ? '<span class="note-dot" aria-label="Has personal note"></span>' : ""}</span>
          <span class="result-meta">${escapeHtml(report.modality || "Modality")} / ${escapeHtml(report.topic || "Topic")} / ${escapeHtml(report.bodyPart || "Body part")}</span>
          ${report.keywords ? `<span class="result-snippet"><strong>Keywords:</strong> ${highlight(report.keywords, highlightQuery)}</span>` : ""}
          ${report.note ? `<span class="result-snippet"><span class="copy-hn" data-copy-hn="${escapeHtml(report.note)}" title="Click to copy HN">${highlight(report.note, highlightQuery)}</span></span>` : ""}
          ${reportExcerpt ? `<span class="result-snippet result-report-snippet">${highlight(reportExcerpt, highlightQuery)}</span>` : ""}
          ${personalNote ? `<span class="report-note-snippet">${highlight(snippet(personalNote, highlightQuery), highlightQuery)}</span>` : ""}
        </span>
      </button>
    `;
  }).join("");
}

async function openSavedReport(id) {
  const report = findWorklogReport(id) || state.selectedWorklogReport;
  if (!report) return;
  const canReplace = await discardWorkingDraft("Open this saved report and discard the current draft?");
  if (!canReplace) return false;
  state.suppressReportAutosave = true;
  state.reportDraftId = report.id;
  state.reportDraftSourceDate = report.sourceDate || report.created || "";
  state.reportNamedImpression = "";
  state.draftFollowUpIds = [];
  updateReportModeBadge();
  els.reportTitleInput.value = report.title || "";
  els.reportModalityInput.value = report.modality || "";
  state.reportMeta.topic = report.topic || "";
  state.reportMeta.bodyPart = report.bodyPart || "";
  state.reportMeta.keywords = ownReportKeywords(report);
  els.reportNoteInput.value = report.note || "";
  els.reportInterestingInput.checked = Boolean(report.isInteresting);
  setEditorHtml(els.reportTextEditor, report.report || "");
  setPrior(null, { autosave: false });
  clearRefine();
  state.suppressReportAutosave = false;
  scheduleReportAutosave(100);
  showMode("writer");
  loadSavedPrior(report.id).then(prior => {
    if (prior && state.reportDraftId === report.id && !state.prior) setPrior(prior);
  });
  return true;
}

const refreshReportNoteLists = debounce(() => {
  renderWorkLog();
  renderInterestingCases();
}, 180);

function handleModeLink(event, mode) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  showMode(mode);
  trackFeature({
    builder: "navigation.template_builder",
    writer: "navigation.report_writer",
    worklog: "navigation.work_log",
    interesting: "navigation.interesting_cases"
  }[mode]);
}

function runFormatCommand(button) {
  const toolbar = button.closest(".format-toolbar");
  // Pawlet's toolbar formats whichever note you were last typing in.
  if (toolbar.dataset.editorTarget === "pawlet") {
    const noteEditor = state.personalNoteEditors.get(state.pawletActiveNoteId);
    if (!noteEditor || noteEditor.isDestroyed) {
      showToast("Pick a note first", "Click into a note's text, then choose the formatting.", "info");
      return;
    }
    const chain = noteEditor.chain().focus();
    const value = button.dataset.value || null;
    if (button.dataset.command === "bold") chain.toggleBold().run();
    if (button.dataset.command === "italic") chain.toggleItalic().run();
    if (button.dataset.command === "underline") chain.toggleUnderline().run();
    if (button.dataset.command === "foreColor" && value) chain.setColor(value).run();
    if (button.dataset.command === "backColor" && value) chain.setHighlight({ color: value }).run();
    if (button.dataset.command === "clearHighlight") chain.unsetHighlight().run();
    if (button.dataset.command === "clearColor") chain.unsetColor().run();
    trackFeature("always_notes.format");
    return;
  }
  const editor = document.getElementById(toolbar.dataset.editorTarget);
  if (!editor) return;
  const tiptap = editor.__pawplateEditor;
  if (tiptap) {
    const chain = tiptap.chain().focus();
    const value = button.dataset.value || null;
    if (button.dataset.command === "bold") chain.toggleBold().run();
    if (button.dataset.command === "italic") chain.toggleItalic().run();
    if (button.dataset.command === "underline") chain.toggleUnderline().run();
    if (button.dataset.command === "foreColor" && value) chain.setColor(value).run();
    if (button.dataset.command === "backColor" && value) chain.setHighlight({ color: value }).run();
    if (button.dataset.command === "clearHighlight") chain.unsetHighlight().run();
    if (button.dataset.command === "clearColor") chain.unsetColor().run();
    updateProofing(editor, { fallback: false });
    return;
  }
  editor.focus();
  if (button.dataset.command === "clearColor") {
    document.execCommand("foreColor", false, getComputedStyle(editor).color);
    return;
  }
  if (button.dataset.command === "clearHighlight") {
    document.execCommand("backColor", false, "transparent");
    return;
  }
  document.execCommand(button.dataset.command, false, button.dataset.value || null);
}

els.builderModeBtn.addEventListener("click", event => handleModeLink(event, "builder"));
els.writerModeBtn.addEventListener("click", event => handleModeLink(event, "writer"));
els.worklogModeBtn.addEventListener("click", event => handleModeLink(event, "worklog"));
els.interestingModeBtn.addEventListener("click", event => handleModeLink(event, "interesting"));
document.querySelectorAll("[data-reference-tab]").forEach(button => {
  button.addEventListener("click", () => {
    const tab = button.dataset.referenceTab;
    showReferenceTab(tab);
    trackFeature({ templates: "reference.templates", snippets: "reference.snippets", "old-reports": "reference.old_reports", prior: "reference.prior", refine: "reference.refine" }[tab]);
  });
});
els.referenceDrawerBtn?.addEventListener("click", () => {
  setReferenceDrawer(!state.referenceDrawerOpen);
  if (state.referenceDrawerOpen) showReferenceTab(state.referenceTab, { updateRoute: false });
});
els.drawerBackdrop?.addEventListener("click", () => setReferenceDrawer(false));
els.refinePasteForm?.addEventListener("submit", event => {
  event.preventDefault();
  startRefine(els.refineInput.value);
});
// Pasting is enough: the changes show straight away.
els.refineInput?.addEventListener("paste", () => {
  window.setTimeout(() => {
    if (els.refineInput.value.trim()) startRefine(els.refineInput.value);
  }, 0);
});
els.editRefineBtn?.addEventListener("click", () => {
  if (!state.refine) return;
  state.refineEditing = !state.refineEditing;
  if (state.refineEditing) els.refineInput.value = state.refine.lines.join("\n");
  renderRefine();
  if (state.refineEditing) {
    els.refineInput.focus();
    els.refineInput.select();
  }
});
els.clearRefineBtn?.addEventListener("click", () => {
  clearRefine();
  els.refineInput.focus();
});
els.refineAcceptAllBtn?.addEventListener("click", acceptAllRefineChanges);
els.refineResult?.addEventListener("click", event => {
  const accept = event.target.closest("[data-refine-accept]");
  if (accept) {
    acceptRefineChange(Number(accept.dataset.refineAccept));
    return;
  }
  const edit = event.target.closest("[data-refine-edit], [data-refine-start-mine]");
  if (edit) {
    const index = Number(edit.dataset.refineEdit ?? edit.dataset.refineStartMine);
    const change = (state.refineChanges || [])[index];
    if (!change) return;
    const fromMine = edit.dataset.refineStartMine !== undefined;
    const lines = change.rows
      .filter(row => (fromMine ? row.oldLine : row.newText !== null))
      .map(row => (fromMine ? row.oldLine.text : row.newText));
    state.refineDrafts.set(change.key, lines.join("\n"));
    renderRefine();
    const box = els.refineList.querySelector(`[data-refine-draft="${index}"]`);
    if (box) {
      box.focus();
      box.setSelectionRange(box.value.length, box.value.length);
    }
    return;
  }
  const apply = event.target.closest("[data-refine-apply]");
  if (apply) {
    applyRefineEdit(Number(apply.dataset.refineApply));
    return;
  }
  const cancel = event.target.closest("[data-refine-cancel]");
  if (cancel) {
    const change = (state.refineChanges || [])[Number(cancel.dataset.refineCancel)];
    if (change) state.refineDrafts.delete(change.key);
    renderRefine();
    return;
  }
  const skip = event.target.closest("[data-refine-skip]");
  if (skip) {
    const change = (state.refineChanges || [])[Number(skip.dataset.refineSkip)];
    if (change) state.refineSkipped.add(change.key);
    trackFeature("refine.skip");
    renderRefine();
    return;
  }
  if (event.target.closest("[data-refine-unskip]")) {
    state.refineSkipped.clear();
    renderRefine();
    return;
  }
  if (event.target.closest("[data-refine-undo]")) {
    els.reportTextEditor.__pawplateEditor?.commands.undo();
    state.refineUndoDoc = null;
    state.refineAccepted = Math.max(0, state.refineAccepted - 1);
    renderRefine();
    return;
  }
  const card = event.target.closest("[data-refine-index]");
  if (card) focusRefineChange(Number(card.dataset.refineIndex), { scroll: true });
});
// Edit boxes keep their text across re-renders (the report changing).
els.refineResult?.addEventListener("input", event => {
  const box = event.target.closest("[data-refine-draft]");
  if (!box) return;
  const change = (state.refineChanges || [])[Number(box.dataset.refineDraft)];
  if (change) state.refineDrafts.set(change.key, box.value);
  fitRefineEdit(box);
});
els.refineResult?.addEventListener("pointerover", event => {
  const card = event.target.closest("[data-refine-index]");
  if (card) focusRefineChange(Number(card.dataset.refineIndex));
});
els.refineResult?.addEventListener("pointerleave", () => focusRefineChange(-1));
els.reportTextEditor?.addEventListener("input", scheduleRefineRender);
// Clicking a tinted line in the report brings its change into view.
els.reportTextEditor?.addEventListener("click", () => {
  if (!state.refine || state.referenceTab !== "refine") return;
  const selection = window.getSelection();
  if (!selection?.anchorNode) return;
  const index = (state.refineChanges || []).findIndex(change => changeRanges(change).some(range => {
    try {
      return range.isPointInRange(selection.anchorNode, selection.anchorOffset);
    } catch {
      return false;
    }
  }));
  if (index < 0) return;
  const card = els.refineList.querySelector(`[data-refine-index="${index}"]`);
  if (!card) return;
  card.scrollIntoView({ block: "nearest", behavior: "smooth" });
  card.classList.remove("prior-flash");
  void card.offsetWidth;
  card.classList.add("prior-flash");
  focusRefineChange(index);
});
els.priorPasteForm?.addEventListener("submit", event => {
  event.preventDefault();
  highlightPrior(els.priorInput.value);
});
els.priorInput?.addEventListener("keydown", event => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    highlightPrior(els.priorInput.value);
  }
});
els.editPriorBtn?.addEventListener("click", () => {
  if (!state.prior) return;
  state.priorEditing = !state.priorEditing;
  if (state.priorEditing) els.priorInput.value = state.prior.text;
  renderPrior();
  if (state.priorEditing) els.priorInput.focus();
});
els.clearPriorBtn?.addEventListener("click", () => {
  setPrior(null);
  trackFeature("prior.clear");
  els.priorInput.focus();
});
// Ticking a key finding as reviewed. Saved with the draft, and with the
// report when it is saved.
els.priorResult?.addEventListener("change", event => {
  const box = event.target.closest("[data-prior-review]");
  if (!box || !state.prior) return;
  const index = Number(box.dataset.priorReview);
  const reviewed = new Set(state.prior.reviewed || []);
  if (box.checked) reviewed.add(index);
  else reviewed.delete(index);
  state.prior.reviewed = [...reviewed].sort((a, b) => a - b);
  renderPrior();
  scheduleReportAutosave();
  trackFeature("prior.review");
});
els.priorResult?.addEventListener("click", event => {
  if (event.target.closest("[data-prior-retry]") && state.prior) {
    highlightPrior(state.prior.text);
    return;
  }
  // Click a key finding, or a pink sentence in the original, to add it to
  // the report at the cursor.
  const finding = event.target.closest("[data-prior-add]");
  if (finding && state.prior?.result) {
    const item = state.prior.result.keyFindings[Number(finding.dataset.priorAdd)];
    if (!item) return;
    addPriorTextToReport(item.finding);
    markPriorAdded(finding);
    jumpToPriorSentences(finding.dataset.priorJump.split(",").map(Number).filter(Boolean));
    trackFeature("prior.add.finding");
    return;
  }
  const sentence = event.target.closest(".prior-key[data-prior-sentence]");
  if (sentence) {
    addPriorTextToReport(sentence.textContent.replace(/\[removed\]/g, "").replace(/\s+/g, " ").trim());
    markPriorAdded(sentence);
    trackFeature("prior.add.sentence");
  }
});
els.templateModalityRadios?.addEventListener("click", event => {
  const button = event.target.closest("[data-choice-value]");
  if (!button) return;
  els.templateModalityFilter.value = button.dataset.choiceValue;
  updateFilterOptions("template", "modality");
  loadViewData(loadTemplates(), "Templates");
});
els.snippetSystemSelect?.addEventListener("change", () => {
  state.snippet.system = els.snippetSystemSelect.value;
  const system = SNIPPET_SCHEMAS[state.snippet.system];
  state.snippet.modality = Object.keys(system.modalities)[0];
  state.snippet.finding = Object.keys(system.modalities[state.snippet.modality].findings)[0];
  state.snippet.values = {};
  renderSnippetGenerator();
});
els.snippetSystemRadios?.addEventListener("click", event => {
  const button = event.target.closest("[data-choice-value]");
  if (!button) return;
  els.snippetSystemSelect.value = button.dataset.choiceValue;
  els.snippetSystemSelect.dispatchEvent(new Event("change"));
});
els.snippetModalitySelect?.addEventListener("change", () => {
  state.snippet.modality = els.snippetModalitySelect.value;
  const { modality } = currentSnippetSchema();
  state.snippet.finding = Object.keys(modality.findings)[0];
  state.snippet.values = {};
  renderSnippetGenerator();
});
els.snippetModalityRadios?.addEventListener("click", event => {
  const button = event.target.closest("[data-choice-value]");
  if (!button) return;
  els.snippetModalitySelect.value = button.dataset.choiceValue;
  els.snippetModalitySelect.dispatchEvent(new Event("change"));
});
els.snippetFindingSelect?.addEventListener("change", () => {
  state.snippet.finding = els.snippetFindingSelect.value;
  state.snippet.values = {};
  renderSnippetGenerator();
});
els.snippetFindingRadios?.addEventListener("click", event => {
  const button = event.target.closest("[data-choice-value]");
  if (!button) return;
  els.snippetFindingSelect.value = button.dataset.choiceValue;
  els.snippetFindingSelect.dispatchEvent(new Event("change"));
});
els.snippetFields?.addEventListener("input", event => {
  const field = event.target.closest("[data-snippet-field]");
  if (!field) return;
  state.snippet.values[field.dataset.snippetField] = field.value;
  els.snippetPreviewText.textContent = buildSnippetText();
});
els.snippetFields?.addEventListener("change", event => {
  const field = event.target.closest("[data-snippet-field]");
  if (!field) return;
  let value = field.value;
  // Autofill "o'clock": typing "10" becomes "10 o'clock" on blur/enter.
  if (field.dataset.snippetField === "clock") {
    const formatted = formatClockFace(value);
    if (formatted && formatted !== value) {
      value = formatted;
      field.value = formatted;
    }
  }
  state.snippet.values[field.dataset.snippetField] = value;
  els.snippetPreviewText.textContent = buildSnippetText();
});
els.snippetFields?.addEventListener("click", event => {
  const button = event.target.closest("[data-snippet-value]");
  if (!button) return;
  state.snippet.values[button.dataset.snippetField] = button.dataset.snippetValue;
  renderSnippetGenerator();
});
els.addSnippetFindingBtn?.addEventListener("click", () => {
  const text = buildSnippetText();
  if (!text) return;
  state.snippetItems.push({ text });
  renderSnippetFindingList();
  trackFeature(`snippet.add_finding.${state.snippet.system}`);
  showToast("Finding added", `${state.snippetItems.length} finding${state.snippetItems.length === 1 ? "" : "s"} ready.`);
});
els.clearSnippetFindingsBtn?.addEventListener("click", () => {
  state.snippetItems = [];
  renderSnippetFindingList();
});
els.snippetFindingList?.addEventListener("click", event => {
  const button = event.target.closest("[data-remove-snippet-item]");
  if (!button) return;
  state.snippetItems.splice(Number(button.dataset.removeSnippetItem), 1);
  renderSnippetFindingList();
});
els.insertSnippetBtn?.addEventListener("click", () => {
  const snippet = combinedSnippetText();
  if (!snippet) return;
  insertReportText(snippet);
  setReferenceDrawer(false);
  trackFeature(`snippet.insert.${state.snippet.system}`);
  showToast("Snippet inserted", snippet);
});
els.copySnippetBtn?.addEventListener("click", () => {
  withButtonFeedback(els.copySnippetBtn, "Copying...", async () => {
    const snippet = combinedSnippetText();
    if (!snippet) return false;
    await copyText(snippet);
    trackFeature(`snippet.copy.${state.snippet.system}`);
    showToast("Snippet copied", snippet);
    return true;
  }, "Copied");
});
els.resetSnippetBtn?.addEventListener("click", () => {
  state.snippet = structuredClone(SNIPPET_DEFAULTS);
  state.snippetItems = [];
  renderSnippetGenerator();
});
els.oldSearchInput.addEventListener("input", debounce(() => {
  state.selectedOldReport = null;
  loadViewData(loadOldReports(), "Old Reports");
}));
els.oldReportList.addEventListener("click", event => {
  if (event.target.closest('[data-retry="old-reports"]')) {
    loadViewData(Promise.all([loadOldReports(), reloadMissingSettings()]), "Old Reports");
    return;
  }
  if (event.target.closest('[data-clear-filters="old-reports"]')) {
    clearOldFilters();
    return;
  }
  const button = event.target.closest("[data-old-id]");
  if (button) {
    selectOldReport(button.dataset.oldId);
    trackFeature("old_report.preview");
  }
});
els.oldReportList.addEventListener("contextmenu", event => {
  const button = event.target.closest("[data-old-id]");
  if (!button) return;
  event.preventDefault();
  const id = button.dataset.oldId;
  const report = state.oldReports.find(item => item.id === id);
  const actions = [
    { label: "Use as template", run: () => { selectOldReport(id); useOldReportAsTemplate(); } }
  ];
  if (report?.owner === state.auth?.user?.id) {
    if (report.sourceType === "final-report" || report.kind === "final-report") {
      actions.unshift({ label: "Open report", run: async () => {
        await loadWorkLog();
        await openSavedReport(id);
      }});
      actions.splice(1, 0, followUpMenuAction(report, button));
    }
    actions.push({ label: report.isInteresting ? "Remove interesting" : "Save as interesting", run: async () => {
      await pbUpdate("old_reports", id, { isInteresting: !report.isInteresting });
      await loadOldReports();
      await loadWorkLog();
      trackFeature("interesting.toggle");
      showToast(report.isInteresting ? "Removed from interesting" : "Saved as interesting", report.title || "Saved report");
    }});
    actions.push({ label: "Delete saved report", danger: true, run: async () => {
      if (!confirm("Delete this old report?")) return;
      await pbDelete("old_reports", id);
      deleteSavedPrior(id);
      if (state.selectedOldReport?.id === id) state.selectedOldReport = null;
      if (state.selectedWorklogReport?.id === id) state.selectedWorklogReport = null;
      if (state.reportDraftId === id) {
        resetReportDraft();
      }
      await loadOldReports();
      await loadWorkLog();
      showToast("Saved report deleted", report.title || "Old report");
    }});
  }
  showContextMenu(event.clientX, event.clientY, actions);
});
els.useOldReportBtn.addEventListener("click", useOldReportAsTemplate);
els.writerOldSearchInput.addEventListener("input", debounce(() => {
  loadViewData(loadWriterOldReports(), "Old Reports");
}));
els.writerOldModalitySelect.addEventListener("change", () => {
  state.writerOld.modality = els.writerOldModalitySelect.value;
  loadViewData(loadWriterOldReports(), "Old Reports");
});
els.writerOldSourceSelect.addEventListener("change", () => {
  state.writerOld.source = els.writerOldSourceSelect.value;
  loadViewData(loadWriterOldReports(), "Old Reports");
});
els.closeWriterOldBtn.addEventListener("click", closeWriterOldReport);
els.writerOldMatchBtn.addEventListener("click", () => {
  if (!matchWriterOldToReport()) {
    showToast("Nothing to match", "Add keywords, a title, or a modality to the report first.", "info");
    return;
  }
  trackFeature("writer_old_report.match");
  loadViewData(loadWriterOldReports(), "Old Reports");
});
els.writerOldList.addEventListener("click", event => {
  if (event.target.closest('[data-retry="writer-old"]')) {
    loadViewData(loadWriterOldReports(), "Old Reports");
    return;
  }
  const button = event.target.closest("[data-writer-old-id]");
  if (button) openWriterOldReport(button.dataset.writerOldId);
});
els.copyWriterOldBtn.addEventListener("click", async () => {
  const report = state.writerOld.reports.find(item => item.id === state.writerOld.selectedId);
  if (!report) return;
  try {
    await copyText(plainText(report.report));
    trackFeature("writer_old_report.copy");
    showToast("Copied", "Old report copied to the clipboard.");
  } catch (error) {
    showToast("Copy failed", error.message, "error");
  }
});
els.newTemplateBtn.addEventListener("click", () => {
  blankTemplate();
  trackFeature("template.new");
});
els.saveTemplateBtn.addEventListener("click", () => {
  withButtonFeedback(els.saveTemplateBtn, "Saving...", saveTemplate, "Saved");
});
els.useTemplateBtn.addEventListener("click", () => useTemplateForReport());
els.templateSearchInput.addEventListener("input", debounce(() => loadViewData(loadTemplates(), "Templates")));
[
  els.oldModalityFilter,
  els.oldTopicFilter,
  els.oldBodyPartFilter,
  els.oldTypeFilter,
  els.oldDateFilter,
  els.oldInterestingFilter
].forEach(element => element.addEventListener("input", debounce(() => {
  if (element === els.oldModalityFilter) updateFilterOptions("old", "modality");
  if (element === els.oldTopicFilter) updateFilterOptions("old", "topic");
  state.selectedOldReport = null;
  loadViewData(loadOldReports(), "Old Reports");
})));
[
  els.templateModalityFilter,
  els.templateTopicFilter,
  els.templateBodyPartFilter
].forEach(element => element.addEventListener("input", debounce(() => {
  if (element === els.templateModalityFilter) updateFilterOptions("template", "modality");
  if (element === els.templateTopicFilter) updateFilterOptions("template", "topic");
  loadViewData(loadTemplates(), "Templates");
})));
[
  els.templateModalityInput,
  els.templateTopicInput
].forEach(element => element.addEventListener("input", () => updateEditorDatalists("template")));
[
  els.reportTitleInput,
  els.reportModalityInput,
  els.reportNoteInput
].forEach(element => element.addEventListener("input", scheduleReportAutosave));
els.reportInterestingInput.addEventListener("change", () => {
  scheduleReportAutosave();
  trackFeature("report.interesting_toggle");
});
document.querySelectorAll(".format-toolbar").forEach(toolbar => {
  toolbar.addEventListener("click", event => {
    const button = event.target.closest("[data-command]");
    if (button) runFormatCommand(button);
  });
  toolbar.addEventListener("contextmenu", event => {
    const button = event.target.closest(".color-swatch, .highlight-swatch");
    if (!button) return;
    event.preventDefault();
    customizeSwatch(button);
  });
});

// Thai year converter (พ.ศ. ⇄ ค.ศ., offset 543) next to the highlight colors.
// Typing in either box converts into the other; focusing a box selects its
// value for quick copying into the report.
function syncYearConverter(source) {
  const beField = els.yearBeInput;
  const adField = els.yearAdInput;
  if (!beField || !adField || (source !== beField && source !== adField)) return;
  const target = source === beField ? adField : beField;
  const raw = source.value.trim();
  if (!raw) {
    target.value = "";
    return;
  }
  if (!/^\d{1,4}$/.test(raw)) return;
  const year = Number(raw);
  target.value = String(source === beField ? year - 543 : year + 543);
}

// Clicking either year box opens a table of the last 60 years (newest first,
// ten per row) so common years can be picked instead of typed.
const YEAR_TABLE_SPAN = 60;

function renderYearTable() {
  const table = els.yearTable;
  if (!table) return;
  const current = new Date().getFullYear();
  const oldest = current - YEAR_TABLE_SPAN + 1;
  const typedAd = currentConverterAdYear();
  const rows = [];
  // Rows run by พ.ศ. last digit, 1 through 0 (e.g. 2561-2570).
  for (let rowStart = Math.floor((current + 543 - 1) / 10) * 10 + 1 - 543; rowStart + 9 >= oldest; rowStart -= 10) {
    const cells = [];
    for (let year = rowStart; year < rowStart + 10; year += 1) {
      if (year > current || year < oldest) {
        cells.push('<div class="year-cell empty" aria-hidden="true"></div>');
        continue;
      }
      cells.push(`<button type="button" class="year-cell${year === typedAd ? " active" : ""}" data-year-ad="${year}" aria-label="${year + 543} พ.ศ. = ${year} ค.ศ."><b>${year + 543}</b><i>${year}</i></button>`);
    }
    rows.push(`<div class="year-row">${cells.join("")}</div>`);
  }
  table.innerHTML = `<div class="year-table-head"><b>พ.ศ.</b><i>ค.ศ.</i></div>${rows.join("")}`;
}

function currentConverterAdYear() {
  const ad = Number(els.yearAdInput?.value.trim());
  return Number.isInteger(ad) && ad > 0 ? ad : 0;
}

function highlightYearTable() {
  if (!els.yearTable || els.yearTable.classList.contains("hidden")) return;
  const typedAd = currentConverterAdYear();
  els.yearTable.querySelectorAll("[data-year-ad]").forEach(cell => {
    cell.classList.toggle("active", Number(cell.dataset.yearAd) === typedAd);
  });
}

function openYearTable() {
  if (!els.yearTable || !els.yearTable.classList.contains("hidden")) return;
  renderYearTable();
  els.yearTable.classList.remove("hidden");
}

function closeYearTable() {
  els.yearTable?.classList.add("hidden");
}

["yearBeInput", "yearAdInput"].forEach(key => {
  const field = els[key];
  if (!field) return;
  field.addEventListener("input", () => {
    syncYearConverter(field);
    highlightYearTable();
  });
  field.addEventListener("focus", () => {
    field.select();
    openYearTable();
  });
  field.addEventListener("click", openYearTable);
  field.addEventListener("keydown", event => {
    if (event.key === "Escape") closeYearTable();
  });
});
// Keep focus in the year box while clicking the table, so it stays open.
els.yearTable?.addEventListener("mousedown", event => event.preventDefault());
els.yearTable?.addEventListener("click", event => {
  const cell = event.target.closest("[data-year-ad]");
  if (!cell) return;
  const year = Number(cell.dataset.yearAd);
  els.yearAdInput.value = String(year);
  els.yearBeInput.value = String(year + 543);
  closeYearTable();
});
els.yearConverter?.addEventListener("focusout", event => {
  if (!els.yearConverter.contains(event.relatedTarget)) closeYearTable();
});
[els.templateTextEditor, els.reportTextEditor].forEach(editor => {
  editor.addEventListener("focus", () => clearProofingFallback(editor));
  editor.addEventListener("input", debounce(() => {
    updateProofing(editor, { fallback: false });
    if (editor === els.reportTextEditor) scheduleReportAutosave();
  }, 120));
  editor.addEventListener("blur", () => updateProofing(editor));
  // Native select-all + copy collapses blank lines; serve our own
  // plain-text serialization that keeps empty paragraphs.
  editor.addEventListener("copy", handleEditorCopy);
  editor.addEventListener("contextmenu", event => {
    const actions = [];
    const selected = editorSelectionText(editor);
    if (selected && selected.trim()) {
      const clipped = selected.trim().slice(0, 2000);
      actions.push({ label: "Save selection as shorthand", run: () => setShorthandOpen(true, { code: "", text: clipped }) });
    }
    const hit = wordAtPoint(editor, event.clientX, event.clientY);
    if (hit && isSuspiciousWord(hit.word) && !isPersonalDictionaryWord(hit.word)) {
      actions.push({ label: `Add "${hit.word}" to dictionary`, run: () => addPersonalDictionaryWord(hit.word, editor) });
    }
    if (!actions.length) return;
    event.preventDefault();
    showContextMenu(event.clientX, event.clientY, actions);
  });
});
els.templateList.addEventListener("click", event => {
  if (event.target.closest('[data-retry="templates"]')) {
    loadViewData(Promise.all([loadTemplates(), reloadMissingSettings()]), "Templates");
    return;
  }
  if (event.target.closest('[data-clear-filters="templates"]')) {
    clearTemplateFilters();
    return;
  }
  const button = event.target.closest("[data-template-id]");
  if (button) selectTemplate(button.dataset.templateId);
});
els.templateList.addEventListener("contextmenu", event => {
  const button = event.target.closest("[data-template-id]");
  if (!button) return;
  event.preventDefault();
  const id = button.dataset.templateId;
  showContextMenu(event.clientX, event.clientY, [
    { label: "Edit template", run: () => editTemplate(id) },
    { label: "Use for report", run: () => selectTemplate(id) },
    { label: "Add at end", run: () => combineTemplateIntoReport(id, "append") },
    { label: "Merge by section", run: () => combineTemplateIntoReport(id, "merge") },
    { label: "Delete template", danger: true, run: async () => {
      if (!confirm("Delete this template?")) return;
      await pbDelete("templates", id);
      if (state.selectedTemplate?.id === id) state.selectedTemplate = null;
      state.templateOrder = state.templateOrder.filter(orderId => orderId !== id);
      saveTemplateOrder().catch(error => console.warn("Template order could not be saved.", error));
      await loadTemplateFacets();
      await loadTemplates();
      showToast("Template deleted");
    }}
  ]);
});

// Drag-and-drop reorder of the template list. Browsers fire a click on the
// drag source right after a drop, so swallow that one click to avoid
// accidentally loading the moved template into the report.
let draggedTemplateId = "";
let suppressTemplateClick = false;

function clearTemplateDropIndicators() {
  els.templateList.querySelectorAll(".drop-before, .drop-after").forEach(node => node.classList.remove("drop-before", "drop-after"));
}

function templateDropTarget(event) {
  const button = event.target?.closest?.("[data-template-id]");
  if (!button || button.dataset.templateId === draggedTemplateId) return null;
  const rect = button.getBoundingClientRect();
  return {
    id: button.dataset.templateId,
    before: (event.clientY - rect.top) < rect.height / 2
  };
}

function templateIdAfter(id) {
  const buttons = [...els.templateList.querySelectorAll("[data-template-id]")];
  const at = buttons.findIndex(node => node.dataset.templateId === id);
  return at >= 0 && at + 1 < buttons.length ? buttons[at + 1].dataset.templateId : null;
}

els.templateList.addEventListener("dragstart", event => {
  const button = event.target?.closest?.("[data-template-id]");
  if (!button) return;
  draggedTemplateId = button.dataset.templateId;
  suppressTemplateClick = true;
  event.dataTransfer.effectAllowed = "move";
  try {
    event.dataTransfer.setData("text/plain", draggedTemplateId);
  } catch {
    // Firefox requires setData above; other browsers may restrict it.
  }
  button.classList.add("dragging");
});
els.templateList.addEventListener("dragover", event => {
  if (!draggedTemplateId) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  clearTemplateDropIndicators();
  const target = templateDropTarget(event);
  if (target) {
    els.templateList.querySelector(`[data-template-id="${target.id}"]`)?.classList.add(target.before ? "drop-before" : "drop-after");
  }
});
els.templateList.addEventListener("dragleave", event => {
  if (!els.templateList.contains(event.relatedTarget)) clearTemplateDropIndicators();
});
els.templateList.addEventListener("drop", event => {
  if (!draggedTemplateId) return;
  event.preventDefault();
  const target = templateDropTarget(event);
  clearTemplateDropIndicators();
  if (target) {
    moveTemplateInList(draggedTemplateId, target.before ? target.id : templateIdAfter(target.id));
  } else if (event.target?.closest?.("#templateList")) {
    moveTemplateInList(draggedTemplateId, null);
  }
  draggedTemplateId = "";
});
els.templateList.addEventListener("dragend", () => {
  draggedTemplateId = "";
  clearTemplateDropIndicators();
  els.templateList.querySelectorAll(".dragging").forEach(node => node.classList.remove("dragging"));
  // A cancelled drag (Esc) fires no click; never swallow a later real click.
  window.setTimeout(() => { suppressTemplateClick = false; }, 0);
});
document.addEventListener("click", event => {
  if (!suppressTemplateClick || !els.templateList.contains(event.target)) return;
  suppressTemplateClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);
els.contextMenu?.addEventListener("click", event => event.stopPropagation());
document.addEventListener("click", hideContextMenu);
els.alwaysNotesBtn.addEventListener("click", () => setAlwaysNotesOpen(!state.alwaysNotesOpen));
els.closeAlwaysNotesBtn.addEventListener("click", () => setAlwaysNotesOpen(false));
els.newPersonalNoteBtn.addEventListener("click", () => createPersonalNote());
els.newPersonalImageBtn.addEventListener("click", () => openPawletImagePicker());
els.personalNoteImageInput.addEventListener("change", async () => {
  const targetNoteId = state.personalNoteImageTargetId;
  state.personalNoteImageTargetId = "";
  await uploadPawletImages(els.personalNoteImageInput.files, { targetNoteId });
  els.personalNoteImageInput.value = "";
});
els.personalNotesBoard.addEventListener("input", event => {
  const titleInput = event.target.closest("[data-note-title]");
  const bodyInput = event.target.closest("[data-note-body]");
  const card = event.target.closest("[data-personal-note-id]");
  if ((!titleInput && !bodyInput) || !card) return;
  const note = state.personalNotes.notes.find(item => item.id === card.dataset.personalNoteId);
  if (!note) return;
  if (titleInput) note.title = titleInput.value.replace(/\s+/g, " ").slice(0, 120);
  if (bodyInput) {
    note.text = bodyInput.value.replace(/\r/g, "").slice(0, 10000);
    note.doc = docFromTextAndImages(note.text, personalNoteAssets(note));
    fitPersonalNoteBody(bodyInput);
  }
  note.updatedAt = new Date().toISOString();
  state.personalNotesDirty = true;
  state.personalNotesEditPending = true;
  schedulePersonalNotesSave();
});
els.personalNotesBoard.addEventListener("focusout", event => {
  const titleInput = event.target.closest("[data-note-title]");
  if (!titleInput || titleInput.value.trim()) return;
  titleInput.value = "Untitled note";
  titleInput.dispatchEvent(new Event("input", { bubbles: true }));
});
els.personalNotesBoard.addEventListener("focusin", event => {
  const card = event.target.closest("[data-personal-note-id]");
  if (!card || !event.target.closest("[data-note-title], [data-note-body], [data-note-doc]")) return;
  state.personalNotePasteTargetId = card.dataset.personalNoteId;
});
els.personalNotesBoard.addEventListener("click", event => {
  const addImageButton = event.target.closest("[data-note-add-image]");
  const removeImageButton = event.target.closest("[data-note-image-remove]");
  const collapseButton = event.target.closest("[data-note-collapse]");
  const card = event.target.closest("[data-personal-note-id]");
  if (!card) return;
  if (addImageButton) {
    openPawletImagePicker(card.dataset.personalNoteId);
    return;
  }
  if (removeImageButton) {
    removePersonalNoteImage(card.dataset.personalNoteId, removeImageButton.dataset.noteImageRemove);
    return;
  }
  if (collapseButton) togglePersonalNoteCollapsed(card.dataset.personalNoteId, card, collapseButton);
});
els.personalNotesBoard.addEventListener("dblclick", event => {
  const image = event.target.closest(".personal-note-image img");
  if (!image) return;
  event.preventDefault();
  event.stopPropagation();
  openPawletImageLightbox(image);
});
els.closePawletImageLightboxBtn.addEventListener("click", closePawletImageLightbox);
els.pawletImageLightbox.addEventListener("click", event => {
  if (event.target === els.pawletImageLightbox || event.target.classList?.contains("pawlet-image-lightbox-stage")) {
    closePawletImageLightbox();
  }
});
els.pawletImageLightbox.addEventListener("close", () => {
  els.pawletImageLightboxImage.removeAttribute("src");
  els.pawletImageLightboxImage.alt = "";
  els.pawletImageLightboxCaption.textContent = "";
});
els.alwaysNotesPopover.addEventListener("paste", event => {
  const files = pawletImageFiles(event.clipboardData?.files);
  if (!files.length) return;
  event.preventDefault();
  uploadPawletImages(files, { targetNoteId: state.personalNotePasteTargetId });
});
els.personalNotesBoard.addEventListener("dragover", event => {
  if (!event.dataTransfer?.types?.includes("Files")) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
  els.personalNotesBoard.classList.add("is-image-dragover");
});
els.personalNotesBoard.addEventListener("dragleave", event => {
  if (!els.personalNotesBoard.contains(event.relatedTarget)) els.personalNotesBoard.classList.remove("is-image-dragover");
});
els.personalNotesBoard.addEventListener("drop", event => {
  const files = pawletImageFiles(event.dataTransfer?.files);
  els.personalNotesBoard.classList.remove("is-image-dragover");
  if (!files.length) return;
  event.preventDefault();
  const card = event.target.closest("[data-personal-note-id]");
  uploadPawletImages(files, {
    targetNoteId: card?.dataset.personalNoteId || "",
    position: card ? null : pawletBoardPosition(event)
  });
});
els.personalNotesBoard.addEventListener("error", event => {
  const image = event.target.closest?.("[data-note-image-record]");
  if (!image || image.dataset.tokenRetry) return;
  image.dataset.tokenRetry = "true";
  state.guidelineFileTokenExpiresAt = 0;
  ensureGuidelineFileToken()
    .then(() => {
      image.src = personalNoteImageUrl({
        recordId: image.dataset.noteImageRecord,
        filename: image.dataset.noteImageFile,
        alt: image.alt
      });
    })
    .catch(error => console.warn("Pawlet image could not be reloaded.", error));
}, true);
els.personalNotesBoard.addEventListener("pointerdown", event => {
  const card = event.target.closest("[data-personal-note-id]");
  if (!card) {
    state.personalNotePasteTargetId = "";
    els.personalNotesBoard.focus({ preventScroll: true });
    startPersonalNotesPan(event);
    return;
  }
  state.personalNotePasteTargetId = event.target.closest("[data-note-title], [data-note-body], .personal-note-content, .personal-note-image-body")
    ? card.dataset.personalNoteId
    : "";
  const imageResizeHandle = event.target.closest("[data-note-image-resize]");
  if (imageResizeHandle) {
    startPersonalNoteImageResize(event, card, imageResizeHandle);
    return;
  }
  if (event.target.closest("[data-note-resize]")) {
    startPersonalNoteResize(event, card);
    return;
  }
  bringPersonalNoteToFront(card.dataset.personalNoteId, card);
  startPersonalNoteDrag(event, card);
});
els.personalNotesCanvas.addEventListener("scroll", () => sizePersonalNotesBoard(), { passive: true });
// Ctrl + mouse wheel, or a trackpad pinch, zooms around the pointer.
els.personalNotesCanvas.addEventListener("wheel", event => {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  const rect = els.personalNotesCanvas.getBoundingClientRect();
  setPawletZoom(pawletZoom() * Math.exp(-event.deltaY * 0.0015), { x: event.clientX - rect.left, y: event.clientY - rect.top });
}, { passive: false });
els.pawletZoomInBtn.addEventListener("click", () => stepPawletZoom(1));
els.pawletZoomOutBtn.addEventListener("click", () => stepPawletZoom(-1));
els.pawletZoomResetBtn.addEventListener("click", () => setPawletZoom(1));
els.pawletZoomFitBtn.addEventListener("click", fitPawletBoard);
els.pawletMinimap.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  event.preventDefault();
  // Keep the map still while dragging, or it would rescale under the pointer.
  state.pawletMinimapDragGeometry = state.pawletMinimapGeometry || pawletMinimapGeometry();
  els.pawletMinimap.setPointerCapture?.(event.pointerId);
  movePawletViewToMinimap(event);
  const move = moveEvent => movePawletViewToMinimap(moveEvent);
  const stop = () => {
    els.pawletMinimap.removeEventListener("pointermove", move);
    els.pawletMinimap.removeEventListener("pointerup", stop);
    els.pawletMinimap.removeEventListener("pointercancel", stop);
    state.pawletMinimapDragGeometry = null;
    schedulePawletMinimap();
  };
  els.pawletMinimap.addEventListener("pointermove", move);
  els.pawletMinimap.addEventListener("pointerup", stop);
  els.pawletMinimap.addEventListener("pointercancel", stop);
});
if ("ResizeObserver" in window) new ResizeObserver(() => {
  fitPersonalNotesToBoardWidth();
  sizePersonalNotesBoard();
}).observe(els.personalNotesCanvas);
els.personalNotesBoard.addEventListener("contextmenu", event => {
  const card = event.target.closest("[data-personal-note-id]");
  if (!card) return;
  event.preventDefault();
  const note = state.personalNotes.notes.find(item => item.id === card.dataset.personalNoteId);
  showContextMenu(event.clientX, event.clientY, [
    ...PERSONAL_NOTE_COLOR_NAMES.map((label, color) => ({
      label,
      noteColor: color,
      current: note?.color === color,
      run: () => setPersonalNoteColor(card.dataset.personalNoteId, color)
    })),
    { label: "Delete note", danger: true, run: () => deletePersonalNote(card.dataset.personalNoteId) }
  ]);
});
els.quickReportNoteBtn.addEventListener("click", () => setReportNotePopoverOpen(!state.reportNotePopoverOpen));
els.closeReportNoteBtn.addEventListener("click", () => setReportNotePopoverOpen(false));
els.followUpBtn.addEventListener("click", () => setFollowUpsOpen(!state.followUpsOpen));
els.closeFollowUpsBtn.addEventListener("click", () => setFollowUpsOpen(false));
els.markAllFollowUpsReadBtn.addEventListener("click", markAllFollowUpsRead);
els.followUpList.addEventListener("click", async event => {
  const button = event.target.closest("[data-follow-up-action]");
  if (!button) return;
  const id = button.closest("[data-follow-up-id]")?.dataset.followUpId || "";
  try {
    await runFollowUpAction(id, button.dataset.followUpAction);
  } catch (error) {
    showToast("Follow-up not saved", friendlyErrorMessage(error) || "Check the connection and try again.", "error");
  }
});
els.writerFollowUpBtn.addEventListener("click", () => {
  if (state.followUpComposer?.anchor === els.writerFollowUpBtn) closeFollowUpComposer();
  else openWriterFollowUp();
});
els.reportNoteFollowUpBtn.addEventListener("click", () => {
  if (state.followUpComposer?.anchor === els.reportNoteFollowUpBtn) closeFollowUpComposer();
  else openWorklogFollowUp(els.reportNoteFollowUpBtn);
});
els.reportNoteFollowUpDoneBtn.addEventListener("click", async () => {
  const report = state.selectedWorklogReport;
  const item = report && openFollowUpFor(entry => entry.reportId === report.id);
  if (!item) return;
  try {
    await runFollowUpAction(item.id, "done");
  } catch (error) {
    showToast("Follow-up not saved", friendlyErrorMessage(error) || "Check the connection and try again.", "error");
  }
});
els.worklogFollowUpBtn.addEventListener("click", () => {
  if (state.followUpComposer?.anchor === els.worklogFollowUpBtn) closeFollowUpComposer();
  else openWorklogFollowUp();
});
els.closeFollowUpComposerBtn.addEventListener("click", closeFollowUpComposer);
els.cancelFollowUpBtn.addEventListener("click", closeFollowUpComposer);
els.saveFollowUpBtn.addEventListener("click", () => {
  withButtonFeedback(els.saveFollowUpBtn, "Saving...", submitFollowUpComposer);
});
els.followUpNoteInput.addEventListener("keydown", event => {
  if (event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  els.saveFollowUpBtn.click();
});
els.followUpQuickDates.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  els.followUpDateInput.value = button.dataset.followUpDays
    ? addDaysKey(Number(button.dataset.followUpDays))
    : addMonthsKey(Number(button.dataset.followUpMonths));
  markFollowUpQuickDate();
});
els.followUpDateInput.addEventListener("input", markFollowUpQuickDate);
els.deleteFollowUpBtn.addEventListener("click", async () => {
  const id = state.followUpComposer?.itemId;
  if (!id || !confirm("Delete this follow-up?")) return;
  try {
    await deleteFollowUp(id);
    closeFollowUpComposer();
    showToast("Follow-up deleted");
  } catch (error) {
    showToast("Follow-up not deleted", friendlyErrorMessage(error) || "Check the connection and try again.", "error");
  }
});
window.addEventListener("resize", () => {
  if (state.followUpComposer?.anchor?.isConnected) positionFollowUpComposer(state.followUpComposer.anchor);
});
window.setInterval(checkFollowUpDay, 60000);
window.addEventListener("resize", debounce(updateTopbarCrowding, 80));
document.fonts?.ready.then(updateTopbarCrowding);
els.reportPersonalNoteInput.addEventListener("input", () => {
  const reportId = state.selectedWorklogReport?.id;
  if (!reportId) return;
  setReportNote(reportId, els.reportPersonalNoteInput.value);
  refreshReportNoteLists();
  if (state.followUpsOpen) renderFollowUps();
});
document.addEventListener("pointerdown", event => {
  if (els.pawletImageLightbox.open && els.pawletImageLightbox.contains(event.target)) return;
  if (!els.writerOldPopover.classList.contains("hidden")
    && !els.writerOldPopover.contains(event.target)
    && !els.writerOldList.contains(event.target)) closeWriterOldReport();
  if (state.alwaysNotesOpen && !els.alwaysNotesShell.contains(event.target) && !els.contextMenu.contains(event.target)) setAlwaysNotesOpen(false);
  if (state.shorthandOpen && !els.shorthandShell.contains(event.target) && !els.contextMenu.contains(event.target)) setShorthandOpen(false);
  if (state.followUpComposer && !els.followUpComposer.contains(event.target) && !state.followUpComposer.anchor?.contains?.(event.target)) {
    closeFollowUpComposer();
  }
  if (state.followUpsOpen && !els.followUpShell.contains(event.target) && !els.followUpComposer.contains(event.target)) {
    setFollowUpsOpen(false);
  }
  if (state.reportNotePopoverOpen && !els.reportNotePopover.contains(event.target) && !els.quickReportNoteBtn.contains(event.target) && !els.followUpComposer.contains(event.target)) {
    setReportNotePopoverOpen(false);
  }
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (state.followUpComposer) {
    closeFollowUpComposer();
    return;
  }
  if (state.followUpsOpen) {
    setFollowUpsOpen(false);
    els.followUpBtn.focus();
    return;
  }
  if (els.pawletImageLightbox.open) {
    event.preventDefault();
    closePawletImageLightbox();
    return;
  }
  if (!els.writerOldPopover.classList.contains("hidden")) {
    closeWriterOldReport();
    return;
  }
  if (state.referenceDrawerOpen) {
    setReferenceDrawer(false);
    return;
  }
  if (state.reportNotePopoverOpen) setReportNotePopoverOpen(false);
  if (state.shorthandOpen) {
    setShorthandOpen(false);
    return;
  }
  if (state.alwaysNotesOpen) setAlwaysNotesOpen(false);
});
els.newReportBtn.addEventListener("click", () => startNewReport());
els.copyReportBtn.addEventListener("click", () => {
  withButtonFeedback(els.copyReportBtn, "Copying...", async () => {
    await copyText(getEditorText(els.reportTextEditor));
    trackFeature("report.copy");
    showToast("Copied", "Plain text is ready to paste.");
  }, "Copied");
});
els.saveReportBtn.addEventListener("click", () => {
  withButtonFeedback(els.saveReportBtn, "Saving...", saveFullReport, "Saved");
});
els.worklogSearchInput.addEventListener("focus", () => ensureWorklogSearchIndex());
els.worklogSearchInput.addEventListener("input", () => {
  if (els.worklogSearchInput.value.trim()) ensureWorklogSearchIndex();
});
els.worklogSearchInput.addEventListener("input", debounce(renderWorkLog));
els.interestingSearchInput.addEventListener("input", debounce(renderInterestingCases));
els.worklogSummary.addEventListener("click", event => {
  const card = event.target.closest("[data-worklog-modality]");
  if (!card) return;
  const modality = card.dataset.worklogModality;
  state.worklogModality = modality && state.worklogModality !== modality ? modality : "";
  if (state.worklogModality) trackFeature("work_log.modality_filter");
  if (state.worklogModality) ensureWorklogSearchIndex();
  renderWorkLog();
});
els.worklogHeatmap.addEventListener("click", event => {
  const actionButton = event.target.closest("[data-calendar-action]");
  if (actionButton) {
    const action = actionButton.dataset.calendarAction;
    if (action === "prev") {
      state.worklogMonth = new Date(state.worklogMonth.getFullYear(), state.worklogMonth.getMonth() - 1, 1);
      state.worklogSelectedDate = "";
    }
    if (action === "next") {
      state.worklogMonth = new Date(state.worklogMonth.getFullYear(), state.worklogMonth.getMonth() + 1, 1);
      state.worklogSelectedDate = "";
    }
    if (action === "today") {
      const today = new Date();
      state.worklogMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      state.worklogSelectedDate = dateKey(today);
    }
    if (action === "clear") state.worklogSelectedDate = "";
    if (action === "trends") {
      state.worklogPanel = "trends";
      trackFeature("work_log.trends");
    }
    if (action === "calendar") state.worklogPanel = "calendar";
    renderWorkLog();
    return;
  }
  const dayButton = event.target.closest("[data-worklog-date]");
  if (!dayButton) return;
  state.worklogSelectedDate = state.worklogSelectedDate === dayButton.dataset.worklogDate ? "" : dayButton.dataset.worklogDate;
  worklogDayLoads.delete(state.worklogSelectedDate);
  trackFeature("work_log.calendar_filter");
  renderWorkLog();
});
els.worklogList.addEventListener("click", event => {
  const button = event.target.closest("[data-worklog-id]");
  if (button) {
    selectWorklogReport(button.dataset.worklogId);
    trackFeature("work_log.preview");
  }
});
els.interestingList.addEventListener("click", event => {
  const button = event.target.closest("[data-interesting-id]");
  if (button) {
    selectWorklogReport(button.dataset.interestingId);
    trackFeature("interesting.preview");
  }
});
els.editWorklogReportBtn.addEventListener("click", () => {
  if (state.selectedWorklogReport) {
    openSavedReport(state.selectedWorklogReport.id);
    trackFeature(state.mode === "interesting" ? "interesting.edit_report" : "work_log.edit_report");
  }
});
els.closeWorklogPreviewBtn.addEventListener("click", closeWorklogPreview);
els.worklogPreviewTitle.addEventListener("dblclick", () => startWorklogRename());
els.renameWorklogReportBtn.addEventListener("click", () => startWorklogRename());
els.worklogTitleInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    commitWorklogRename();
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    stopWorklogRename();
  }
});
els.worklogTitleInput.addEventListener("blur", () => commitWorklogRename());
els.worklogList.addEventListener("contextmenu", event => {
  const button = event.target.closest("[data-worklog-id]");
  if (!button) return;
  event.preventDefault();
  const id = button.dataset.worklogId;
  const report = findWorklogReport(id);
  showContextMenu(event.clientX, event.clientY, [
    { label: "Open report", run: () => openSavedReport(id) },
    { label: "Rename report", run: () => startWorklogRename(id) },
    { label: reportNoteText(id) ? "Edit personal note" : "Add personal note", run: () => openReportNote(id) },
    ...(report ? [followUpMenuAction(report, button)] : []),
    { label: "Change report date", run: () => editWorklogDate(id) },
    { label: report?.isInteresting ? "Remove interesting" : "Save as interesting", run: async () => {
      await pbUpdate("old_reports", id, { isInteresting: !report?.isInteresting });
      await loadWorkLog();
      await loadOldReports();
      trackFeature("interesting.toggle");
      showToast(report?.isInteresting ? "Removed from interesting" : "Saved as interesting", report?.title || "Saved report");
    }},
    { label: "Delete saved report", danger: true, run: async () => {
      if (!confirm("Delete this saved report?")) return;
      await pbDelete("old_reports", id);
      deleteSavedPrior(id);
      if (state.reportDraftId === id) {
        resetReportDraft();
      }
       if (state.selectedWorklogReport?.id === id) state.selectedWorklogReport = null;
       removeReportNote(id);
       await loadWorkLog();
      await loadOldReports();
      showToast("Saved report deleted", report?.title || "Report");
    }}
  ]);
});
els.interestingList.addEventListener("contextmenu", event => {
  const button = event.target.closest("[data-interesting-id]");
  if (!button) return;
  event.preventDefault();
  const id = button.dataset.interestingId;
  const report = findWorklogReport(id);
  showContextMenu(event.clientX, event.clientY, [
    { label: "Open report", run: () => openSavedReport(id) },
    { label: "Rename report", run: () => startWorklogRename(id) },
    { label: reportNoteText(id) ? "Edit personal note" : "Add personal note", run: () => openReportNote(id) },
    ...(report ? [followUpMenuAction(report, button)] : []),
    { label: "Change report date", run: () => editWorklogDate(id) },
    { label: "Remove interesting", run: async () => {
      await pbUpdate("old_reports", id, { isInteresting: false });
      await loadWorkLog();
      await loadOldReports();
      trackFeature("interesting.toggle");
      showToast("Removed from interesting");
    }}
  ]);
});
els.loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  els.loginError.textContent = "";
  try {
    await login(els.loginEmailInput.value.trim(), els.loginPasswordInput.value);
  } catch (error) {
    els.loginError.textContent = error.message;
  }
});
els.logoutBtn.addEventListener("click", async () => {
  try {
    await Promise.all([saveFeatureUsage(), saveReportNotes(), savePersonalNotes()]);
  } catch (error) {
    console.warn("Personal settings could not be flushed before sign out.", error);
  }
  logout();
});
els.continueRecoveredDraftBtn.addEventListener("click", continueRecoveredDraft);
els.discardRecoveredDraftBtn.addEventListener("click", () => {
  withButtonFeedback(els.discardRecoveredDraftBtn, "Discarding...", discardRecoveredDraft, "Discarded");
});
els.draftRecoveryDialog.addEventListener("cancel", event => event.preventDefault());
window.addEventListener("popstate", () => syncRouteFromLocation({ replace: false }));
window.addEventListener("hashchange", () => syncRouteFromLocation({ replace: false }));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    if (state.reportAutosaveDirty) saveWorkingDraft();
    saveFeatureUsage().catch(error => console.warn("Feature usage could not be flushed.", error));
    saveReportNotes().catch(error => console.warn("Report notes could not be flushed.", error));
    savePersonalNotes().catch(error => console.warn("Personal notes could not be flushed.", error));
    return;
  }
  if (!state.auth?.token) return;
  // Coming back with no connection: skip quietly instead of flashing errors.
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  checkFollowUpDay();
  if (state.followUpsLoaded && Date.now() - state.followUpsLoadedAt > 60000) loadFollowUps({ force: true });
  recoverWorkspace()
    .catch(error => {
      if (error instanceof AuthSessionError) return;
      // Transient blip: silent, the next request retries on its own.
      if (error instanceof NetworkError) return;
      showToast("Connection problem", error.message || "PawPlate could not refresh your session.", "error");
    });
});
window.addEventListener("offline", () => {
  if (!state.auth?.token) return;
  showToast("You're offline", "Work keeps saving locally and syncs when you reconnect.", "info");
});
window.addEventListener("online", () => {
  if (!state.auth?.token) return;
  // Flush any draft that couldn't sync while offline, then reload the view.
  if (state.reportAutosaveDirty) scheduleReportAutosave(100);
  loadViewData(recoverWorkspace(), "Workspace");
});

// Bring the workspace back after a weak-connection failure: finish startup
// if it never completed, otherwise reload settings that failed and the view.
async function recoverWorkspace() {
  if (!state.auth?.token) return;
  if (state.startupPending) {
    await startWorkspace();
    return;
  }
  await refreshAuthSession();
  if (!state.workingDraftChecked) {
    fetchRemoteWorkingDraft().catch(error => console.warn("Remote draft lookup still unavailable.", error));
  }
  await Promise.all([
    reloadMissingSettings(),
    reloadActiveView(),
    state.failedWorkspaceLoads.length
      ? loadInitialWorkspaceData(state.failedWorkspaceLoads, { quiet: true })
      : null
  ]);
  scheduleWorkspaceRetry();
}

function scheduleStartupRetry() {
  window.clearTimeout(state.startupRetryTimer);
  const delay = Math.min(60000, 5000 * 2 ** state.startupRetryAttempt);
  state.startupRetryAttempt += 1;
  state.startupRetryTimer = window.setTimeout(() => {
    state.startupRetryTimer = 0;
    if (!state.auth?.token || !state.startupPending) return;
    // Offline: the "online" event will resume startup instead.
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    startWorkspace().catch(error => console.warn("Workspace startup retry failed.", error));
  }, delay);
}

async function startWorkspace() {
  if (state.startupPromise) return state.startupPromise;
  window.clearTimeout(state.startupRetryTimer);
  state.startupRetryTimer = 0;
  state.startupPromise = (async () => {
    try {
      await refreshAuthSession({ force: true });
    } catch (error) {
      if (error instanceof AuthSessionError) return;
      state.startupPending = true;
      scheduleStartupRetry();
      throw error;
    }
    const wasPending = state.startupPending;
    state.startupPending = false;
    state.startupRetryAttempt = 0;
    await loadApp();
    if (wasPending) showToast("Back online", "PawPlate reconnected and loaded your workspace.", "info");
  })();
  try {
    return await state.startupPromise;
  } finally {
    state.startupPromise = null;
  }
}

async function loadApp() {
  document.body.removeAttribute("data-theme");
  applyPalette();
  syncRouteFromLocation({ force: true, loadData: false });
  await loadWorkingDraft();
  await initTiptapEditors();
  // Settings loaders never throw; any that fail are retried by recoverWorkspace().
  await Promise.all([
    loadPersonalDictionary(),
    loadReportNotes(),
    loadPersonalNotes(),
    loadTemplateOrder(),
    loadShorthands()
  ]);
  loadFollowUps();
  loadFeatureUsage();
  loadSpellchecker();
  updateTemplateModeBadge();
  updateReportModeBadge();
  showReferenceTab(state.referenceTab, { updateRoute: false });
  blankTemplate();
  await loadInitialWorkspaceData();
  scheduleWorkspaceRetry();
}

async function init() {
  const auth = readAuth();
  setAuth(auth);
  if (!auth?.token) {
    els.loginEmailInput.focus();
    return;
  }
  try {
    await startWorkspace();
  } catch (error) {
    if (error instanceof AuthSessionError) return;
    showToast("Workspace unavailable", "PawPlate could not reach the server. It will keep retrying when the connection returns.", "error");
    console.error(error);
  }
}

// Offline cache (docs/sw.js): the app shell opens from cache when wifi drops.
// Once it is active, hand it the files this page already loaded plus the
// lazily loaded editor and dictionary, so the very next visit works offline.
function registerOfflineCache() {
  if (!("serviceWorker" in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register("sw.js").catch(error => {
      console.warn("Offline cache unavailable.", error);
    });
    navigator.serviceWorker.ready.then(registration => {
      const urls = new Set([
        location.href.split("#")[0],
        TIPTAP_BUNDLE_URL,
        `${SPELLCHECK_DICTIONARY_URL}/en_US.aff`,
        `${SPELLCHECK_DICTIONARY_URL}/en_US.dic`,
        ...performance.getEntriesByType("resource").map(entry => entry.name)
      ]);
      registration.active?.postMessage({
        type: "warm",
        urls: [...urls].filter(url => new URL(url).origin === location.origin)
      });
    });
  };
  // Old compatibility loaders import this module after the page has loaded.
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

registerOfflineCache();
init();
