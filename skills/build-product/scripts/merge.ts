// 把每一輪審過的驗收 Gherkin 併成系統現在的 Gherkin：specs/truth/features/<名稱>.feature 只有這支程式寫。
//
// 用法（在專案的根目錄）：
//   node merge.ts try <這一輪>  試併，不寫檔案：給使用者審之前，先找出對不上的標題
//   node merge.ts <這一輪>      併進去（tasks.ts 開工時會做，平常不用自己跑）
// 結束代碼：0 好了，2 有對不上的，檔案都沒有動
//
// 每次都從第 1 輪重新併到這一輪，所以改過這一輪再併一次，不會留下上次的。
// AI 加的例子在 <名稱>.ai.feature，掛在同一個標題的 Rule 底下，那條規則改掉或刪掉了就一起拿掉。

import fs from "node:fs";
import path from "node:path";

type Rule = { title: string; text: string };
type Feature = { head: string; rules: Rule[] };
export type Merged = { files: Map<string, string>; report: string[]; problems: string[] };

const PLANS = "specs/plans";
const FEATURES = "specs/truth/features";
const AI = ".ai.feature";
const MARK = /^\s*(?:- )?(原本|刪除)：\s*(.+?)\s*$/;

export function merge(round: string): Merged {
  const now = new Map<string, Feature>();
  const problems: string[] = [];
  let report: string[] = [];

  const placeOf = (title: string): [string, number] | undefined => {
    for (const [file, { rules }] of now) {
      const index = rules.findIndex((rule) => rule.title === title);
      if (index >= 0) return [file, index];
    }
  };

  for (const one of roundsUpTo(round)) {
    report = []; // 只說這一輪的
    const folder = `${PLANS}/${one}/acceptance`;
    for (const file of featuresIn(folder)) {
      const where = `${folder}/${file}`;
      const { head, rules } = parse(fs.readFileSync(where, "utf8"));
      const own = now.get(file) ?? { head: "", rules: [] };
      own.head = titleOf(head) || own.head;
      now.set(file, own);

      const remove = (title: string, mark: string): [string, number] | undefined => {
        const place = placeOf(title);
        if (!place) problems.push(`${where} 的「${mark}：${title}」：以前的輪沒有這個標題的規則，標題要照抄`);
        else now.get(place[0])?.rules.splice(place[1], 1);
        return place;
      };
      for (const title of marked(head, "刪除")) if (remove(title, "刪除")) report.push(`刪掉「${title}」`);
      for (const rule of rules) {
        const [old] = marked(rule.text, "原本");
        const place = old === undefined ? undefined : remove(old, "原本");
        if (placeOf(rule.title)) {
          problems.push(`${where} 的「${rule.title}」：已經有同樣標題的規則，要改掉它就在說明寫「原本：${rule.title}」`);
          continue;
        }
        const clean = { title: rule.title, text: withoutNotes(rule.text) };
        if (place?.[0] === file) own.rules.splice(place[1], 0, clean);
        else own.rules.push(clean);
        if (old === undefined) report.push(`新增「${rule.title}」`);
        else report.push(old === rule.title ? `改掉「${old}」的例子或說明` : `「${old}」改成「${rule.title}」`);
      }
    }
  }

  const files = new Map<string, string>();
  for (const [file, { head, rules }] of now) if (rules.length) files.set(file, write(head, rules));

  // 審過的規則還在的才留，別的例子列出來
  for (const file of featuresIn(FEATURES, true)) {
    const { head, rules } = parse(fs.readFileSync(`${FEATURES}/${file}`, "utf8"));
    const before = reviewedNow(file);
    const after = now.get(file.replace(AI, ".feature"))?.rules ?? [];
    const kept = rules.filter(({ title }) => {
      const rule = after.find((one) => one.title === title);
      return rule && (!before.has(title) || before.get(title) === rule.text);
    });
    for (const rule of rules.filter((one) => !kept.includes(one))) {
      report.push(`${file} 拿掉「${rule.title}」底下 AI 加的例子：${examplesOf(rule.text).join("、")}`);
    }
    if (kept.length) files.set(file, write(titleOf(head), kept));
  }
  return { files, report, problems };
}

// 寫進 specs/truth/features/，沒有規則的檔案刪掉，內容一樣的不動
export function apply({ files }: Merged): void {
  fs.mkdirSync(FEATURES, { recursive: true });
  for (const file of [...featuresIn(FEATURES), ...featuresIn(FEATURES, true)]) if (!files.has(file)) fs.rmSync(`${FEATURES}/${file}`);
  for (const [file, text] of files) {
    const to = `${FEATURES}/${file}`;
    if (!fs.existsSync(to) || lf(fs.readFileSync(to, "utf8")) !== text) fs.writeFileSync(to, text);
  }
}

function roundsUpTo(round: string): string[] {
  return fs.readdirSync(PLANS).filter((name) => /^\d{3}-/.test(name) && name <= round).sort();
}

function featuresIn(folder: string, isAi = false): string[] {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder).filter((name) => name.endsWith(".feature") && name.endsWith(AI) === isAi).sort();
}

function reviewedNow(aiFile: string): Map<string, string> {
  const file = `${FEATURES}/${aiFile.replace(AI, ".feature")}`;
  if (!fs.existsSync(file)) return new Map();
  return new Map(parse(fs.readFileSync(file, "utf8")).rules.map(({ title, text }) => [title, text]));
}

function lf(text: string): string {
  return text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

function parse(text: string): Feature {
  const parts = lf(text).split(/^(?=[ \t]*Rule:)/m);
  const isRule = (part: string): boolean => /^[ \t]*Rule:/.test(part);
  return {
    head: parts.filter((part) => !isRule(part)).join(""),
    rules: parts.filter(isRule).map((part) => ({ title: (/^[ \t]*Rule:(.*)$/m.exec(part)?.[1] ?? "").trim(), text: part.trimEnd() })),
  };
}

function titleOf(head: string): string {
  return (/^\s*Feature:(.*)$/m.exec(head)?.[1] ?? "").trim();
}

function marked(text: string, kind: string): string[] {
  return text.split("\n").flatMap((line) => {
    const [, mark, title = ""] = MARK.exec(line) ?? [];
    return mark === kind ? [title] : [];
  });
}

// 「原本：」只有併入時用得到；註解是談需求時留下的
function withoutNotes(text: string): string {
  return text.split("\n").filter((line) => !MARK.test(line) && !/^\s*#/.test(line)).join("\n").trimEnd();
}

function examplesOf(text: string): string[] {
  return [...text.matchAll(/^\s*(?:Example|Scenario):\s*(.+?)\s*$/gm)].map(([, title = ""]) => title);
}

function write(title: string, rules: Rule[]): string {
  return `Feature: ${title}\n\n${rules.map(({ text }) => text).join("\n\n")}\n`;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const isTry = args[0] === "try";
  const round = isTry ? args[1] : args[0];
  if (!round || !fs.existsSync(`${PLANS}/${round}`)) {
    console.error(round ? `找不到 ${PLANS}/${round}/，要在專案的根目錄跑` : "用法：node merge.ts [try] <這一輪的資料夾名稱>");
    process.exit(2);
  }
  const merged = merge(round);
  if (merged.problems.length) {
    console.error(`對不上，檔案都沒有動：\n${merged.problems.map((one) => `- ${one}`).join("\n")}`);
    process.exit(2);
  }
  if (!isTry) apply(merged);
  console.log(`${isTry ? "併得進去，這一輪的改變" : "併好了"}：\n${merged.report.map((one) => `- ${one}`).join("\n") || "- 沒有改到規則"}`);
}
