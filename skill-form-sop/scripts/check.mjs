// 檢查一份 skill 有沒有照 SOP 格式寫。
//
// 用法：node check.mjs "skill 資料夾"
// 結束代碼：0 通過，1 有問題，2 沒辦法檢查
//
// 標籤從 rules/shared/constitution.md 讀：在那裡加一個，這裡就認得。

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ---------- 想調整標準，改這裡 ----------

// 沒寫標準，每次做出來會不一樣
const NO_STANDARD = ["必要時", "視情況", "資訊足夠", "資訊已足夠", "酌情", "適當", "盡量", "仔細", "認真", "自己決定", "自行決定", "自己判斷", "自行判斷", "自己假設", "自行假設", "合理假設"];

// 規定只寫這些詞，沒辦法打勾
const NOT_CHECKABLE = ["正確", "完整", "良好", "合理", "清楚"];

// 步驟裡有這些詞，表示寫了第二件事
const SECOND_THING = ["然後", "，再"];

// 規定只寫這些詞，沒寫該做什麼
const BANS = ["嚴禁", "禁止", "不准", "不得", "不可", "不要", "絕不", "絕對不", "避免"];

// 有其中一個動詞，才知道 Phase 做完了沒
const FINISHERS = ["CHECK", "ASK", "CONFIRM", "CHOOSE"];

// 這些動詞只接標籤或檔名，看不出要做什麼
const NEEDS_WORDS = ["ASK", "CONFIRM", "SHOW", "FIND", "WRITE", "EDIT", "IF", "CHOOSE", "CHECK", "DELEGATE"];

// 派出去的 AI 看不到對話，做不了這些
const NOT_DELEGATED = ["ASK", "CONFIRM", "GOTO", "END"];

// 這些動詞後面寫的是標準，不是動作
const STANDARDS = ["LOAD", "CHECK"];

// 每個 skill 都要有的測試
const TESTS = ["normal", "less-info", "unrelated"];

// 暫時檔案放的位置
const TEMP = "skill-temp/";

// ---------- 讀檔案 ----------

const MAIN = "SKILL.md";
const LAW = "rules/shared/constitution.md";
const NOUNS = "rules/own/nouns.md";
const FOLDERS = ["rules", "templates", "scripts", "evals"];
const HOME = fileURLToPath(new URL("..", import.meta.url)); // skill-form-sop 自己的資料夾

if (!process.argv[2]) quit('用法：node check.mjs "skill 資料夾"');

let folder = path.resolve(process.argv[2].replace(/^~(?=[\\/]|$)/, os.homedir()));
if (path.basename(folder) === MAIN) folder = path.dirname(folder);
if (!exists(MAIN)) quit(`找不到 ${path.join(folder, MAIN)}`);

const problems = [];
const report = (file, line, message) => problems.push({ file, line, message });

const lines = read(MAIN);
const ruleFiles = listFiles("rules").filter((file) => file.endsWith(".md"));
const isHome = path.relative(HOME, folder) === "";

// ---------- 標籤：名稱 → 定義的那一行 ----------

const law = readLines(path.join(HOME, LAW));
const definitions = sectionOf(law, "## 標籤定義");
const lawNouns = readLabels(sectionOf(definitions, "### 代稱"));
const verbs = new Map([...readLabels(definitions)].filter(([label]) => !lawNouns.has(label))); // 代稱以外的都是動詞
const openers = [...verbs.keys()].filter((label) => verbs.get(label).includes("縮排在下面")); // 下面能縮排的動詞
const ownNouns = readLabels(isHome && exists(NOUNS) ? read(NOUNS) : []);
const nouns = new Map([...lawNouns, ...ownNouns]);

if (!verbs.size) quit(`${LAW} 的「標籤定義」沒有動詞，格式是「- [LOAD] 寫法：意思」`);

if (!isHome && exists(NOUNS)) report(NOUNS, 0, "只有 skill-form-sop 有這個檔案，標籤只用憲法定義的");

for (const label of ownNouns.keys()) {
  if (lawNouns.has(label) || verbs.has(label)) report(NOUNS, 0, `[${label}] 憲法定義過了，換一個名稱`);
}

// ---------- 開頭的 name 和 description ----------

const metaEnd = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
const { name = "", description = "" } = readMeta(lines.slice(1, Math.max(metaEnd, 1)));

if (metaEnd < 0) {
  report(MAIN, 1, "開頭缺少 name 和 description");
} else {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) {
    report(MAIN, 2, "name 只能用小寫英文、數字、連字號，最多 64 個字元");
  } else if (/claude|anthropic/.test(name)) {
    report(MAIN, 2, "name 不能有 claude 或 anthropic，這是官方保留的字");
  } else if (name !== path.basename(folder)) {
    report(MAIN, 2, `name 是 ${name}，資料夾是 ${path.basename(folder)}，兩個要一樣`);
  }
  if (description.includes("{{")) report(MAIN, 3, "description 的變數還沒換掉");
  else if (description.length > 1024) report(MAIN, 3, "description 最多 1024 個字元");
  else if (!/時使用/.test(description) || !/不用於/.test(description)) {
    report(MAIN, 3, "description 要寫：做什麼、什麼情況「時使用」、「不用於」什麼");
  }
}

// ---------- Phase：編號、名稱、開頭、結尾 ----------

const phases = readPhases();
const steps = phases.flatMap((phase) => phase.steps);
const actions = steps.flatMap((step) => [step, ...step.inside]);

if (!phases.length) report(MAIN, 0, "缺少「## Phase 1 名稱」這樣的標題");
else if (filesIn(steps[0])[0] !== LAW) report(MAIN, phases[0].line, `第一步要寫：[LOAD] \`${LAW}\``);

phases.forEach((phase, i) => {
  const last = phase.steps.at(-1);
  if (phase.number !== i + 1) report(MAIN, phase.line, `編號應該是 Phase ${i + 1}`);
  if (findPhase(phase.name) !== phase) report(MAIN, phase.line, `有兩個 Phase 都叫「${phase.name}」`);
  if (!phase.steps.some(({ verb, inside }) => [verb, ...inside.map((action) => action.verb)].some((v) => FINISHERS.includes(v)))) report(MAIN, phase.line, "這個 Phase 沒寫怎樣算做完，加一步 [CHECK]");
  if (last && !leaves(last)) report(MAIN, last.line, "Phase 的最後一步要寫 [GOTO] 或 [END]，寫明接下來去哪裡");
});

// ---------- 步驟：「[動詞] 對象：做法」 ----------

const deleted = actions.filter(({ verb }) => verb === "DELETE").map(({ rest }) => placesIn(objectOf(rest))[0]);
let confirmed = false;

for (const action of actions) {
  const { line, verb, rest, inside } = action;
  if (!verb) continue;

  const say = (message) => report(MAIN, line, message);
  const example = verbs.get(verb).split("：")[0];
  const places = placesIn(objectOf(rest));
  const own = hideQuotes(hideCode([rest])[0]);

  if (verb === "END" && rest) say("[END] 後面不用寫東西");
  if (verb === "END") continue;
  if (!rest || !fits(example, rest)) {
    say(`要寫成：${example}`);
    continue;
  }

  const second = own.match(/[A-Z][A-Z0-9_]*/g)?.find((word) => verbs.has(word));
  const joined = second ? `[${second}]` : SECOND_THING.find((word) => own.includes(word));
  if (joined) say(`一行只寫一件事，「${joined}」後面的移到下一步`);
  if (own.split("：").length > 2) say("一個步驟只用一個「：」，寫成「對象：做法」");
  if (NEEDS_WORDS.includes(verb) && !/：\s*\[/.test(own) && !own.replace(/\[[A-Z0-9_]+\]|：/g, "").trim()) say("看不出要做什麼，寫成「對象：做法」");

  if (verb === "IF" && rest.includes("必要")) say("「必要」沒寫標準，改成看得到的條件");
  if (verb === "IF" && !inside.length) say("[IF] 下面要縮排寫出符合時做什麼");
  if (verb === "DELEGATE" && !inside.length) say("[DELEGATE] 下面要縮排寫出派出去做什麼");
  for (const task of verb === "DELEGATE" ? inside : []) {
    if (NOT_DELEGATED.includes(task.verb)) say(`派出去的 AI 看不到對話，[${task.verb}] 移到外面`);
  }
  if (verb === "CHOOSE" && inside.length < 2) say("[CHOOSE] 下面至少要有兩個選項");
  if (verb === "GOTO" && !findPhase(phaseIn(rest))) say(`沒有叫「${phaseIn(rest)}」的 Phase`);
  if (verb === "CONFIRM") confirmed = true;

  if (verb === "CHECK" && !own.includes("對照")) say("寫「對照」什麼，例如「對照每一條規定」，標準放 rules/");

  if (verb === "LOAD") {
    for (const file of places) {
      if (!/^(rules|templates)\//.test(file)) say("[LOAD] 只讀 rules/ 和 templates/，其他資料用 [READ]");
      else if (!file.includes("{{") && !exists(file)) say(`找不到 ${file}`);
    }
  }

  if (verb === "DELETE") {
    const [place] = places;
    if (/[*?]/.test(place) || !/[\\/.]/.test(place) || /^[~./\\]*$/.test(place)) say("[DELETE] 要寫確切的位置");
    else if (!place.startsWith(TEMP) && !confirmed) say("刪的不是暫時檔案，前面要先 [CONFIRM]");
  }

  if (["WRITE", "COPY"].includes(verb)) {
    const target = places.at(-1);
    if (target.startsWith(TEMP) && !deleted.some((place) => isInside(target, place))) say(`放進 ${TEMP} 的，最後要 [DELETE]`);
  }
}

// ---------- 流程：照動詞的意思走一遍 ----------

for (const list of [...phases.map((phase) => phase.steps), ...steps.filter(({ verb }) => verb === "IF").map(({ inside }) => inside)]) {
  const stop = list.findIndex(leaves);
  if (stop >= 0 && list[stop + 1]) report(MAIN, list[stop + 1].line, "永遠做不到這一步，前面已經 [GOTO] 或 [END]");
}

const everything = walk();
for (const phase of phases) {
  if (!everything.phases.has(phase)) report(MAIN, phase.line, `沒有任何一條路會走到「${phase.name}」`);
}
if (phases.length && !everything.ends) report(MAIN, phases.at(-1).line, "整個流程一直繞，沒有結束的地方");

// 分路之後步驟一樣、只有標準不同，不用各開一個 Phase
for (const { line, inside } of steps.filter(({ verb }) => verb === "CHOOSE")) {
  const groups = new Map();
  for (const { name, verb, rest } of inside) {
    const phase = verb === "GOTO" && findPhase(phaseIn(rest));
    if (!phase) continue;
    const same = stepsWithoutStandards(phase, name);
    groups.set(same, new Set(groups.get(same)).add(phase.name));
  }
  for (const names of groups.values()) {
    if (names.size > 1) report(MAIN, line, `「${[...names].join("」、「")}」的步驟一樣，共用一個 Phase，每個選項 [LOAD] 自己的規定`);
  }
}

// ---------- 檔案：都有用到，也放對地方 ----------

const shared = listFiles("rules/shared", HOME);
for (const file of shared) {
  if (!exists(file)) report(file, 0, "沒有這個檔案，從 skill-form-sop 複製一份");
  else if (read(file).join("\n") !== readLines(path.join(HOME, file)).join("\n")) report(file, 0, "和 skill-form-sop 的不一樣，重新複製一份");
}
for (const file of listFiles("rules")) {
  if (!file.startsWith("rules/own/") && !shared.includes(file)) report(file, 0, "放錯地方，這個 skill 自己的規定放 rules/own/");
}

const loaded = new Set(actions.flatMap(filesIn));
for (const file of [...listFiles("rules"), ...listFiles("templates")]) {
  if (!loaded.has(file)) report(file, 0, "沒有任何一步會 [LOAD]");
}

for (const file of listFiles("templates")) {
  if (!/\{\{.+?\}\}/.test(read(file).join("\n"))) report(file, 0, "沒有變數，不是格式：標準放 rules/，直接執行的放 scripts/");
}

const scripts = listFiles("scripts");
for (const file of scripts) {
  const users = [MAIN, ...scripts.filter((other) => other !== file)];
  const used = users.some((other) => read(other).join("\n").includes(path.basename(file)));
  if (!used) report(file, 0, "沒有任何一步會 [RUN]");
}

for (const entry of fs.readdirSync(folder)) {
  if (entry === MAIN || entry.startsWith(".") || FOLDERS.includes(entry)) continue;
  report(entry, 0, "放錯地方，依職責移到 rules/、templates/ 或 scripts/");
}

// ---------- 測試 ----------

if (exists("evals")) {
  for (const test of TESTS) if (!exists(`evals/${test}/case.yaml`)) report(`evals/${test}/case.yaml`, 0, "少了這句測試");
  if (exists("evals/results")) report("evals/results", 0, "測試結果不用留，刪掉");
}

for (const file of listFiles("evals").filter((file) => file.endsWith("case.yaml"))) {
  let inPrompt = false;
  read(file).forEach((line, i) => {
    if (/^ {0,2}\S/.test(line)) inPrompt = line.startsWith("  prompt:");
    if (/\{\{\w+\}\}/.test(line)) report(file, i + 1, "變數還沒換掉");
    if (inPrompt && name && line.includes(name)) report(file, i + 1, "測試的那句話不提 skill 的名稱");
  });
}

// ---------- 用詞：SKILL.md 和 rules/ 都看 ----------

const usedLabels = new Set();

for (const file of [MAIN, ...ruleFiles]) {
  hideCode(read(file)).forEach((line, i) => {
    if (file === MAIN && i <= metaEnd) return;
    const say = (message) => report(file, i + 1, message);
    const own = hideQuotes(line);

    const emoji = line.match(/\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u);
    if (emoji) say(`有 emoji：${emoji[0]}`);
    if (line.trimStart().startsWith("|")) say("用清單寫，不放表格");

    for (const word of NO_STANDARD) if (own.replaceAll(`不${word}`, "").includes(word)) say(`「${word}」沒寫標準，刪掉或改成看得到的條件`);
    if (/；|。\s*\S/.test(own)) say("一行只寫一件事，拆成兩行");
    if (/Phase \d/.test(own) && !line.startsWith("## Phase")) say("提到別的 Phase 時寫名稱，不寫編號");

    for (const [, label] of line.matchAll(/\[([A-Z][A-Z0-9_]*)\](?!\()/g)) {
      if (file !== NOUNS) usedLabels.add(label);
      if (!verbs.has(label) && !nouns.has(label)) say(`[${label}] 沒有定義，${isHome ? `寫進 ${NOUNS}` : "標籤只用憲法定義的，其他用一般的話寫"}`);
    }
    for (const [word] of line.matchAll(/(?<![[\w])[A-Z][A-Z0-9_]*(?![\w\]])/g)) {
      if (verbs.has(word) || nouns.has(word)) say(`標籤要加方括號：[${word}]，是程式碼就放進反引號`);
    }

    const variable = line.match(/\{\{.*?\}\}/);
    if (variable && file !== LAW) say(`變數還沒換掉：${variable[0]}`);
  });
}

for (const label of ownNouns.keys()) {
  if (!usedLabels.has(label)) report(NOUNS, 0, `[${label}] 沒有地方用到，刪掉`);
}

// ---------- 規定：「- 對象：規定」 ----------

const firstSeen = new Map();

for (const file of ruleFiles) {
  const raw = read(file);
  const visible = hideCode(raw);
  const titles = visible.filter((line) => line.startsWith("# "));
  const objects = new Set();
  let grouped = false;

  if (!visible[0].startsWith("# ") || titles.length > 1) report(file, 1, "第一行寫「# 標題」，只能有一個，因為一個檔案只負責一件事");
  else if (![LAW, NOUNS].includes(file) && !titles[0].endsWith("的規定")) report(file, 1, "標題寫成「對象的規定」");

  visible.forEach((line, i) => {
    if (line.startsWith("## ")) grouped = true;
    if (!line.trim() || line.startsWith("#")) return;
    const say = (message) => report(file, i + 1, message);

    if (/\]\((?!https?:|mailto:|#)[^)]+\)/.test(line)) say("連到別的檔案了，改成在 SKILL.md 用 [LOAD] 讀");

    const unquoted = raw[i].replace(/「[^」]*」/g, (quote) => quote.replaceAll("：", " "));
    const [text, object, rule] = unquoted.match(/^- (.+?)：(.+)$/) ?? [];
    if (!text) return say("寫成「- 對象：規定」");
    if (!grouped) say("上面要有「## 分類」");
    if (firstSeen.has(text)) say(`和${firstSeen.get(text)}一樣，只留一個地方`);
    else if (objects.has(object) && file !== LAW) say(`「${object}」寫了兩次，合成一條`);
    firstSeen.set(text, firstSeen.get(text) ?? ` ${file} 第 ${i + 1} 行`);
    objects.add(object);

    if (file !== LAW && verbs.has(rule.match(/^\[([A-Z0-9_]+)\]/)?.[1])) say("這是流程，放回 SKILL.md 的步驟");
    if (!withoutVague(rule)) say(`「${rule}」沒辦法打勾，改成看得到的結果`);
    if (BANS.some((word) => rule.startsWith(word)) && !rule.includes("，")) say("只寫了禁止，改成寫該做什麼");
  });
}

// ---------- 連程式碼裡面也要看的 ----------

lines.forEach((line, i) => {
  const say = (message) => report(MAIN, i + 1, message);
  if (/(^|\s)!`[^`]+`/.test(line) || /^\s*```!/.test(line)) say("這個寫法一載入就會執行，改用 [RUN]");
  if (/(^|\s)@\S*(rules|templates|scripts)\//.test(hideCode([line])[0])) say("「@檔案」可能會提前讀，改用 [LOAD]");
  if (/\b(node|python3?|bash|sh)\s+["']?(\.\/)?scripts\//.test(line)) say("腳本路徑要用 ${CLAUDE_SKILL_DIR}/scripts/ 開頭");
  for (const [, target] of line.matchAll(/\$\{CLAUDE_SKILL_DIR\}\/([^\s"'`]+)/g)) if (!exists(target)) say(`找不到 ${target}`);
});

for (const file of [MAIN, ...ruleFiles, ...listFiles("templates")]) {
  read(file).forEach((line, i) => {
    const variable = line.match(/\{\{[^{}:="'`]*[\u2E80-\uFFEF][^{}:="'`]*\}\}/); // 有冒號或引號的是程式碼，不是變數
    if (variable) report(file, i + 1, `變數要用英文：${variable[0]}`);
  });
}

// ---------- 結果 ----------

if (problems.length) {
  const order = [MAIN, ...problems.map(({ file }) => file).sort()];
  problems.sort((a, b) => order.indexOf(a.file) - order.indexOf(b.file) || a.line - b.line);
  console.log(`有 ${problems.length} 個問題：`);
  for (const [message, where] of groupPlaces()) console.log(`- ${where}：${message}`);
  process.exitCode = 1;
} else {
  console.log(`通過：${phases.length} 個 Phase\n\n每條路會讀的檔案：`);
  const routes = firstChoice()?.inside ?? [undefined];
  for (const route of routes) console.log(`- ${route?.name ?? "全部"}：${[...walk(route).files].join("、")}`);
}

// ---------- 讀檔案用到的小工具 ----------

function quit(message) {
  console.error(message);
  process.exit(2);
}

function exists(file) {
  return fs.existsSync(path.join(folder, file));
}

function read(file) {
  return readLines(path.join(folder, file));
}

function readLines(file) {
  return fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
}

// 子資料夾裡的每個檔案，例如 rules/own/output.md
function listFiles(sub, root = folder) {
  if (!fs.existsSync(path.join(root, sub))) return [];
  return fs
    .readdirSync(path.join(root, sub), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
}

// 標題底下的那幾行，到下一個同一層的標題為止
function sectionOf(text, heading) {
  const start = text.indexOf(heading) + 1;
  if (!start) return [];
  const mark = heading.slice(0, heading.indexOf(" ") + 1);
  const length = text.slice(start).findIndex((line) => line.startsWith(mark));
  return text.slice(start, length < 0 ? undefined : start + length);
}

// 「- [LOAD] 寫法：意思」→ LOAD 和那一行
function readLabels(text) {
  return new Map(text.map((line) => line.match(/^- (\[([A-Z][A-Z0-9_]*)\].*?：.*)$/)).filter(Boolean).map(([, all, label]) => [label, all]));
}

// 讀 name、description；內容分成好幾行時接成一行
function readMeta(metaLines) {
  const result = {};
  let key = "";
  for (const line of metaLines) {
    const found = line.match(/^([\w-]+):\s*(.*)$/);
    if (found) {
      key = found[1];
      result[key] = found[2].replace(/^[>|][+-]?$/, "").replace(/^(["'])(.*)\1$/, "$2");
    } else if (key && line.trim()) {
      result[key] = `${result[key]} ${line.trim()}`.trim();
    }
  }
  return result;
}

// 讀每個 Phase 的步驟；不是步驟的行，連續的算成一處
function readPhases() {
  const result = [];
  const strays = [];
  let wasStray = false;

  lines.forEach((line, i) => {
    if (i <= metaEnd || !line.trim() || line.trim() === "# SOP") return;
    const n = i + 1;
    const current = result.at(-1)?.steps;
    const heading = line.match(/^## Phase (\d+)[\s：:]+(.+)$/);
    const step = line.match(/^\d+\. (.+)$/);
    const indented = line.match(/^\s+- (.+)$/);
    const isStray = !heading && !(current && step) && !(current?.length && indented);

    if (heading) result.push({ line: n, number: Number(heading[1]), name: withoutNote(heading[2]), steps: [] });
    else if (isStray && wasStray) strays.at(-1).count++;
    else if (isStray) strays.push({ line: n, count: 1 });
    else if (step) current.push(readStep(n, step[1]));
    else readIndented(n, indented[1], current.at(-1));
    wasStray = isStray;
  });

  for (const { line, count } of strays) {
    const where = count > 1 ? `這裡起有 ${count} 行不是步驟` : "這行不是步驟";
    report(MAIN, line, `${where}：規定移到 rules/，格式移到 templates/，說過的刪掉`);
  }
  return result;
}

// 「[動詞] 對象：做法」
function readStep(line, content) {
  const [, verb, rest] = content.match(/^\[([A-Z]+)\]\s*(.*)$/) ?? [];
  const step = { line, verb: "", rest: "", inside: [] };

  if (!verbs.has(verb)) report(MAIN, line, "要用動詞開頭，寫成「[動詞] 對象：做法」");
  else if (!openers.includes(verb)) Object.assign(step, { verb, rest: rest.trim() });
  else if (/^.+：$/.test(rest.trim())) Object.assign(step, { verb, rest: rest.trim().slice(0, -1).trim() });
  else report(MAIN, line, `[${verb}] 這一行寫到「：」就好，其他縮排在下面`);
  return step;
}

// 縮排的那一行：[CHOOSE] 下面是「選項：要做的事」，其他的下面是要做的事
function readIndented(line, content, step) {
  const option = content.match(new RegExp(`^(.+?)：(\\[(?:${[...verbs.keys()].join("|")})\\].*)$`));

  if (!step.verb) return;
  if (step.verb === "CHOOSE" && !option) return report(MAIN, line, "要寫成「- 選項：[動詞] 對象」");
  if (!openers.includes(step.verb)) return report(MAIN, line, `只有 ${openers.map((label) => `[${label}]`).join("、")} 下面能縮排`);

  const action = readStep(line, step.verb === "CHOOSE" ? option[2] : content);
  if (openers.includes(action.verb)) return report(MAIN, line, `[${action.verb}] 不能再縮排一層，移到另一個 Phase`);
  step.inside.push(step.verb === "CHOOSE" ? { ...action, name: withoutNote(option[1]) } : action);
}

// ---------- 看懂步驟用到的小工具 ----------

// 後面接的東西，和憲法示範的寫法是不是同一種
function fits(example, rest) {
  const shown = example.replace(/^\[[A-Z]+\]/, "").trim();
  if (shown.startsWith("「")) return /^「[^」]+」$/.test(rest);
  if (!shown.startsWith("`")) return true;
  const place = "(`[^`]+`|\\[[A-Z][A-Z0-9_]*\\])";
  const form = shown.includes(" 到 ") ? `${place} 到 ${place}` : `${place}(、${place})*`;
  return new RegExp(`^${form}(：.+)?$`).test(rest);
}

// 「重構（要整份重寫）」只留「重構」
function withoutNote(text) {
  return text.replace(/（[^）]*）/g, "").trim();
}

function objectOf(rest) {
  return rest.split("：")[0];
}

function phaseIn(rest) {
  return rest.match(/^「([^」]+)」$/)?.[1];
}

// 反引號裡的位置；寫標籤的，換成定義裡寫的位置
function placesIn(text) {
  return [...text.matchAll(/`([^`]+)`|\[([A-Z][A-Z0-9_]*)\]/g)].map(([, place, label]) => {
    return place ?? nouns.get(label)?.match(/`([^`]+)`/)?.[1] ?? label;
  });
}

function filesIn(action) {
  return action?.verb === "LOAD" ? placesIn(action.rest) : [];
}

function findPhase(name) {
  return phases.find((phase) => phase.name === name);
}

function firstChoice() {
  return steps.find(({ verb, inside }) => verb === "CHOOSE" && inside.length);
}

// 這一步做完，一定會離開這個 Phase
function leaves({ verb, inside }) {
  if (verb === "CHOOSE") return inside.length > 0 && inside.every(leaves);
  return verb === "GOTO" || verb === "END";
}

// 只留動作，拿掉標準和這條路自己的名稱，才比得出步驟一不一樣
function stepsWithoutStandards(phase, route) {
  return phase.steps
    .flatMap((step) => [step, ...step.inside])
    .filter(({ verb }) => verb !== "GOTO" && verb !== "END")
    .map(({ verb, rest }) => verb + (STANDARDS.includes(verb) ? "" : rest))
    .join("\n")
    .replaceAll(route, "")
    .replaceAll(" ", "");
}

function isInside(place, outer) {
  return `${place}/`.startsWith(outer.replace(/\/?$/, "/"));
}

// 從第一個 Phase 照步驟走，記下經過的 Phase 和讀到的檔案
// route 是第一次分路時選的那一條；沒給的話，每一條都走
function walk(route) {
  const fork = firstChoice();
  const otherRoutes = route ? fork.inside.map(({ name }) => name).filter((name) => name !== route.name) : [];
  const result = { phases: new Set(), files: new Set(), ends: false };

  const visit = (phase) => {
    if (!phase) result.ends = true;
    if (!phase || result.phases.has(phase)) return;
    result.phases.add(phase);

    for (const step of phase.steps) {
      if (step.verb === "IF" && otherRoutes.includes(step.rest)) continue;
      const inside = route && step === fork ? [route] : step.inside;
      for (const action of inside.length ? inside : [step]) {
        const always = action === step || action === route || step.rest === route?.name;
        const note = always ? "" : `（${action.name ?? step.rest}）`;
        for (const file of filesIn(action)) result.files.add(file + note);
        if (action.verb === "END") result.ends = true;
        if (action.verb === "GOTO" && findPhase(phaseIn(action.rest))) visit(findPhase(phaseIn(action.rest)));
      }
      if (leaves({ ...step, inside })) return;
    }
    visit(phases[phases.indexOf(phase) + 1]);
  };

  visit(phases[0]);
  return result;
}

// ---------- 其他小工具 ----------

// 同一種問題併成一行，例如「SKILL.md 第 3、7 行」
function groupPlaces() {
  const groups = new Map();
  for (const { file, line, message } of problems) {
    const key = line ? `${file} ${message}` : message;
    if (!groups.has(key)) groups.set(key, { file, message, lines: new Set(), files: new Set() });
    groups.get(key).files.add(file);
    if (line) groups.get(key).lines.add(line);
  }
  return [...groups.values()].map(({ file, message, lines, files }) => {
    return [message, lines.size ? `${file} 第 ${[...lines].join("、")} 行` : [...files].join("、")];
  });
}

// 程式碼換成空白，行號不變
function hideCode(source) {
  let fence = "";
  return source.map((line) => {
    const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1] ?? "";
    if (fence) {
      if (mark.startsWith(fence) && line.trim() === mark) fence = "";
      return "";
    }
    fence = mark;
    return mark ? "" : line.replace(/`[^`]*`/g, "");
  });
}

// 拿掉沒辦法打勾的詞，剩下的才是標準
function withoutVague(rule) {
  return NOT_CHECKABLE.reduce((text, word) => text.replaceAll(word, ""), rule).replace(/[要須應該必保持且和與的是有都、，\s]/g, "");
}

// 引號裡的是名稱或例子
function hideQuotes(line) {
  return line.replace(/「[^」]*」/g, "");
}
