// 檢查介面 Gherkin：每一句都剛好對到一句 DSL，規則的標題和使用者審過的一樣，沒有少也沒有多。
// 只比標題：例子少了、數字不一樣，這裡看不出來，由 review-bindings 讀。
//
// 用法（在專案的根目錄）：node audit.ts <這一輪的資料夾名稱>
// 結束代碼：0 通過，1 有問題，2 沒辦法檢查

import fs from "node:fs";
import path from "node:path";

type Line = { file: string; line: number; text: string };
type Phrase = Line & { scope: string; pattern: RegExp; used: boolean };

const FEATURES = "specs/truth/features";
const PLANS = "specs/plans";
const ROUND = process.argv[2] ?? "";

if (!ROUND || !fs.existsSync(`${PLANS}/${ROUND}/acceptance`)) {
  console.error(ROUND ? `找不到 ${PLANS}/${ROUND}/acceptance` : "用法：node audit.ts <這一輪的資料夾名稱>");
  process.exit(2);
}

const problems = new Map<string, string[]>(); // 問題 → 在哪幾行
const report = ({ file, line }: Line, message: string): void => void problems.set(message, [...(problems.get(message) ?? []), `${file}:${line}`]);

const interfaceRules: Line[] = [];
let stepCount = 0;
let phraseCount = 0;

for (const end of foldersIn(FEATURES)) {
  const root = `${FEATURES}/${end}`;
  const files = filesIn(root);
  const phrases = files.filter((file) => path.posix.basename(file) === "dsl.md").flatMap(readPhrases);
  phraseCount += phrases.length;

  for (const phrase of phrases) {
    const same = phrases.filter(({ text }) => text === phrase.text);
    if (same.length > 1) report(phrase, `同一句寫了 ${same.length} 次，只留一個，好幾個模組都用的放 ${root}/dsl.md`);
  }

  for (const file of files.filter((one) => one.endsWith(".feature"))) {
    const module = path.posix.dirname(file);
    if (path.posix.dirname(module) !== root) report({ file, line: 1, text: "" }, `放錯地方，寫成 ${root}/模組/名稱.feature`);
    const { steps, rules } = readFeature(file);
    interfaceRules.push(...rules);
    stepCount += steps.length;

    for (const step of steps) {
      const found = phrases.filter(({ scope, pattern }) => [root, module].includes(scope) && pattern.test(step.text));
      for (const phrase of found) phrase.used = true;
      if (!found.length) report(step, `DSL 沒有這一句：${step.text}`);
      if (found.length > 1) report(step, `對到 ${found.length} 句 DSL，改寫成分得出來的：${found.map(({ file, line }) => `${file}:${line}`).join("、")}`);
    }
  }

  for (const phrase of phrases) if (!phrase.used) report(phrase, "沒有任何一步用到這一句，刪掉");
}

// 從第一輪算到這一輪：先拿掉使用者改掉和刪掉的，再加上那一輪寫的，剩下的就是現在要有的規則。標題照抄才比得出來
const wanted = new Map<string, Line>();
for (const round of foldersIn(PLANS).sort().filter((name) => name <= ROUND)) {
  const features = featuresIn(`${PLANS}/${round}/acceptance`);
  for (const old of features.flatMap(({ dropped }) => dropped)) wanted.delete(old.text);
  for (const rule of features.flatMap(({ rules }) => rules)) wanted.set(rule.text, rule);
}
for (const rule of wanted.values()) {
  if (!interfaceRules.some(({ text }) => text === rule.text)) report(rule, `沒有任何一端接住這條規則：${rule.text}`);
}
for (const rule of interfaceRules) {
  if (!wanted.has(rule.text)) report(rule, `使用者沒審過這條規則，或已經改掉、刪掉：拿掉，只是標題不一樣的改成和驗收一樣：${rule.text}`);
}

if (problems.size) {
  const lines = [...problems].map(([message, places]) => `- ${message}\n  ${places[0]}${places.length > 1 ? `，還有 ${places.length - 1} 處一樣` : ""}`);
  console.log(`有 ${problems.size} 個問題：\n${lines.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`通過：${wanted.size} 條驗收規則都有接住，${stepCount} 步都對到 ${phraseCount} 句 DSL 裡的一句`);
}

// ---------- 讀檔案 ----------

function foldersIn(root: string): string[] {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);
}

function filesIn(root: string): string[] {
  return fs
    .readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name).replaceAll("\\", "/"))
    .sort();
}

function featuresIn(root: string): ReturnType<typeof readFeature>[] {
  if (!fs.existsSync(root)) return [];
  return filesIn(root).filter((file) => file.endsWith(".feature")).map(readFeature);
}

function linesOf(file: string): Line[] {
  return fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).map((text, i) => ({ file, line: i + 1, text: text.trim() }));
}

function readFeature(file: string): { steps: Line[]; rules: Line[]; dropped: Line[] } {
  const pick = (lines: Line[], form: RegExp): Line[] => lines.flatMap((one) => {
    const text = one.text.match(form)?.[1];
    return text === undefined ? [] : [{ ...one, text }];
  });
  let quote = ""; // 三個引號包起來的是資料，不是步驟
  const lines = linesOf(file).filter(({ text }) => {
    const mark = text.match(/^("""|```)/)?.[1] ?? "";
    if (mark && (!quote || quote === mark)) {
      quote = quote ? "" : mark;
      return false;
    }
    return !quote;
  });
  return {
    steps: pick(lines, /^(?:Given|When|Then|And|But|\*)\s+(.+)$/),
    rules: pick(lines, /^Rule:\s*(.+)$/),
    dropped: pick(lines, /^(?:[-*]\s+)?(?:原本|刪除)：\s*(.+)$/),
  };
}

// DSL 的一句：「## `清單有未完成的待辦 "{title}"`」
function readPhrases(file: string): Phrase[] {
  return linesOf(file).flatMap((one) => {
    const text = one.text.match(/^## `(.+)`$/)?.[1];
    if (text === undefined) {
      if (one.text.startsWith("## ")) report(one, "標題寫成「## `句子`」");
      return [];
    }
    return [{ ...one, text, scope: path.posix.dirname(file), pattern: patternOf(text), used: false }];
  });
}

// 引號裡的變數對到任何文字，沒有引號的只對到數字，或 Scenario Outline 的 <欄位>
function patternOf(text: string): RegExp {
  const source = text
    .split(/("\{\w+\}"|\{\w+\})/)
    .map((part) => {
      if (/^"\{\w+\}"$/.test(part)) return '"[^"]*"';
      if (/^\{\w+\}$/.test(part)) return "(?:-?\\d+(?:\\.\\d+)?|<[^<>]+>)";
      return part.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&").replace(/\s+/g, "\\s+");
    })
    .join("");
  return new RegExp(`^${source}$`, "u");
}
