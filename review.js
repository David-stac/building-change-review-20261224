"use strict";

const ids = window.reviewCases;
const get = (id) => document.getElementById(id);
const secondReviewer = new URLSearchParams(location.search).get("reviewer") === "2";
const storageKey = "levir-native-b7-single-2026-12-24" + (secondReviewer ? "-reviewer-2" : "");
const reviewerLabel = secondReviewer ? " · 第二位复核员" : "";
get("brand").textContent += reviewerLabel;
const judgment = get("judgment");
const kind = get("kind");
const evidence = get("evidence");
const validJudgments = Array.from(judgment.options).slice(1).map((option) => option.value);
const validKinds = Array.from(kind.options).slice(1).map((option) => option.value);
const needsKind = (value) => value === "确认有误";
const evidenceIsValid = (value) => value.trim() !== "" && !/^[=+@-]/.test(value.trimStart());
const isComplete = (answer) => Boolean(
  answer && validJudgments.includes(answer.judgment) &&
  (needsKind(answer.judgment) ? validKinds.includes(answer.kind) : answer.kind === "") &&
  evidenceIsValid(answer.evidence)
);

let active = -1;
let answers = Object.create(null);
try {
  const saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
  for (const id of ids) {
    const entry = saved[id];
    if (entry && [entry.judgment, entry.kind, entry.evidence].every((value) => typeof value === "string")) {
      answers[id] = entry;
    }
  }
} catch {
  get("storage-warning").hidden = false;
}

function updateStatus() {
  const firstIncomplete = ids.find((id) => !isComplete(answers[id]));
  const completed = ids.filter((id) => isComplete(answers[id])).length;
  const allDone = !firstIncomplete;
  get("progress-text").textContent = `已完成 ${completed} / ${ids.length}`;
  get("resume").hidden = !firstIncomplete || firstIncomplete === ids[0] || completed === 0;
  if (firstIncomplete) {
    get("resume").href = get("incomplete").href = `#${firstIncomplete}`;
  }
  get("export-panel").hidden = !allDone && active !== ids.length - 1;
  get("export-title").textContent = allDone ? "复核已完成" : "还有案例需要填写";
  get("export-info").textContent = allDone
    ? "下载 CSV 文件后，将文件交回复核组织者。"
    : `还有 ${ids.length - completed} 个案例未填写完整。`;
  get("export").hidden = !allDone;
  get("incomplete").hidden = allDone;
  if (active >= 0) {
    const answer = answers[ids[active]];
    get("case-status").textContent = isComplete(answer) ? "本案例已填写完整"
      : answer?.evidence.trim() && !evidenceIsValid(answer.evidence)
        ? "请用文字填写依据，避免以公式符号开头。"
        : "本案例待填写完整";
  }
}

function updateTypeField() {
  kind.required = needsKind(judgment.value);
  kind.disabled = !kind.required;
  if (kind.disabled) kind.value = "";
  get("kind-hint").textContent = kind.required ? "必填" : "仅确认有误时填写";
}

function saveCurrent() {
  if (active < 0) return;
  updateTypeField();
  answers[ids[active]] = { judgment: judgment.value, kind: kind.value, evidence: evidence.value };
  try {
    localStorage.setItem(storageKey, JSON.stringify(answers));
    get("storage-warning").hidden = true;
  } catch {
    get("storage-warning").hidden = false;
  }
  updateStatus();
}

function showPage(focusHeading) {
  const id = location.hash.slice(1);
  active = ids.indexOf(id);
  get("guide").hidden = active >= 0;
  get("case").hidden = active < 0;
  if (active >= 0) {
    const answer = answers[id];
    judgment.value = answer?.judgment ?? "";
    kind.value = answer?.kind ?? "";
    evidence.value = answer?.evidence ?? "";
    updateTypeField();

    const image = get("image");
    get("image-error").hidden = true;
    image.alt = `${id} 复核图，含 A、B、标签和叠加四格`;
    image.src = get("full-image").href = `cards/${id}.png`;
    get("case-id").textContent = id;
    get("position").textContent = `第 ${active + 1} / ${ids.length} 个案例`;
    get("previous").textContent = active === 0 ? "返回指南" : "上一个案例";
    get("previous").href = active === 0 ? "#guide" : `#${ids[active - 1]}`;
    get("next").hidden = active === ids.length - 1;
    if (!get("next").hidden) get("next").href = `#${ids[active + 1]}`;
    document.title = `${id} · 建筑变化标签复核${reviewerLabel}`;
  } else {
    document.title = "建筑变化标签复核指南" + reviewerLabel;
  }
  updateStatus();
  if (focusHeading) {
    const heading = active >= 0 ? get("case-id") : get("guide").querySelector("h1");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function csvField(value) {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

get("review-form").addEventListener("submit", (event) => event.preventDefault());
get("review-form").addEventListener("input", saveCurrent);
get("image").addEventListener("error", () => { get("image-error").hidden = false; });
window.addEventListener("hashchange", () => showPage(true));
get("export").addEventListener("click", () => {
  if (!ids.every((id) => isComplete(answers[id]))) return;
  const rows = ids.map((id) => {
    const { judgment, kind, evidence } = answers[id];
    return [id, judgment, kind, evidence].map(csvField).join(",");
  });
  const file = new Blob(["\uFEFF", ["匿名编号,判断,类型,依据", ...rows].join("\r\n") + "\r\n"], {
    type: "text/csv;charset=utf-8"
  });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = secondReviewer ? "review-reviewer-2.csv" : "review.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
showPage(false);
