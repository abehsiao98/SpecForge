// 管 tasks.md：做到哪裡、下一行做什麼、規格改了之後哪幾行要重做。這份檔案只有這支程式改。
//
// 用法（在專案的根目錄）：
//   node tasks.ts start <這一輪> [改到的畫面…]  驗收 Gherkin 和雛形先存成 commit。還沒有 tasks.md 就照範本產生，規格改了就把後面的改回沒打勾，再印出下一行要做什麼
//                                               審過的規則由 merge.ts 併進 specs/truth/features/
//   node tasks.ts done <這一輪> "<行>" [先後…]  打勾，specs/truth/ 改了就把後面的改回沒打勾，再印出下一行要做什麼
//                                               多了好幾個 feature 時，要接上它們的先後才會打勾
//                                               驗收 Gherkin 或雛形改了，要先跑 start 才知道下一行
//   node tasks.ts redo <這一輪> "<行>"…         改回沒打勾，沒有的行就加上，要寫的字是要改什麼
//   node tasks.ts note <這一輪> "<行>"…         使用者決定的記在那一行底下，做完也留著，或記在「要告訴使用者的」
// redo 和 note 要寫的字接在指令後面，一行一件：<<'END'
// 結束代碼：0 好了，2 沒辦法做，tasks.md 沒有動
//
// 有哪幾行、照什麼順序、「→」後面接著做什麼，都寫在 templates/tasks.md，要改流程就改那裡。

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { apply, merge } from "./merge.ts";

type Item = { mark: "" | " " | "x"; text: string }; // 沒有 mark 的不是要做的，是使用者決定過的
type Row = { name: string; done: boolean; items: Item[] };

const [, , command = "", round = "", ...names] = process.argv;
const PLAN = `specs/plans/${round}`;
const FILE = `${PLAN}/tasks.md`;
const REVIEWED = [`${PLAN}/acceptance`, `${PLAN}/ui`]; // 使用者審的驗收 Gherkin 和雛形
const TRUTH = "specs/truth";
const FEATURES = `${TRUTH}/features`;
const EMPTY = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"; // git 的空資料夾，和它比，每個檔案都是新的

const ONLY_LISTED = ["雛形", "問沒寫到的事"]; // 有要改、要問的才有這兩行，只做底下寫的每一件
const BINDINGS = "綁定";
const REVIEW = "審綁定";
const RED = " 先紅"; // 前面接哪一端
const DESIGN = ["資料模型", "API 契約", "確認結構變更", BINDINGS];
const CONNECT = "接上資料模型和契約";
const LAST = "全部檢查和 commit";
const REFACTOR = "重構 "; // 後面接 feature 的那一行
const MUTATION = "突變測試 "; // 也是，只有 core 有
const WHOLE = "整行都要做";
const TELL = "要告訴使用者的";
const NO_PAGE = "沒有";

const template = linesOf(fileURLToPath(new URL("../templates/tasks.md", import.meta.url)));
const kinds = template.flatMap((line) => {
  const [, form, next] = line.match(/^- \[ \] (.+) → (.+)$/) ?? [];
  if (!form) return [];
  const pattern = form.replaceAll("{{page}}", ".+").replace(/\{\{\w+\}\}/g, "([\\w-]+)"); // 第一個括號是哪一端
  return [{ form, next, pattern: new RegExp(`^${pattern}$`) }];
});

let start = "";
const rows: Row[] = [];
let tell: string[] = [];
const reopened = new Set<string>();

if (!["start", "done", "redo", "note"].includes(command) || !round) stop("用法：node tasks.ts <start | done | redo | note> <這一輪的資料夾名稱> …，每個指令做什麼寫在這支程式的開頭");
if (!fs.existsSync(PLAN)) stop(`找不到 ${PLAN}/，要在專案的根目錄跑`);
const isNew = !fs.existsSync(FILE);
if (isNew && command !== "start") stop(`還沒有 ${FILE}，先跑 start`);
if (!isNew) load();

// 改了什麼都和 git 比，做完也存進同一個 repo，所以專案要有自己的 repo
const [prefix, seenPath] = git("rev-parse", "--show-prefix", "--git-path", "specforge-seen").split("\n");
if (prefix) stop(`這個專案放在別的 git repo 裡：${git("rev-parse", "--show-toplevel")}。把 ${process.cwd()} 整個搬到外面，在裡面執行 git init、git add --all 和 git commit --message "chore: first commit"，再用一次 /build-product`);

// 上次打勾時的規格，記在 .git 裡自己的檔案，不用 git 的暫存區：那是使用者的，隨時會取消暫存或先 commit
const SEEN = path.resolve(seenPath);
const SEEN_ENV = { ...process.env, GIT_INDEX_FILE: SEEN };
if (command === "start") commitSpecs();
if (isNew) seen("read-tree", "HEAD");
else if (!fs.existsSync(SEEN)) takeOver();

if (command === "start") begin();
else if (!names.length) stop(`${command} 後面要寫是哪一行，例如 "${BINDINGS}"`);
else if (command === "done") finish(names[0], names.slice(1));
else {
  const texts = await writtenText();
  if (!texts.length) stop(`${command} 要寫的字接在指令後面，一行一件，用 <<'END' 開始、END 結束`);
  if (command === "note") names.forEach((name) => note(name, texts));
  else redo(texts);
  save(); // 每一行都沒問題才寫
  console.log(`寫好了：${names.join("、")}`);
}
if (command === "start" || command === "done") {
  git("add", "--all", "--", TRUTH); // 新的檔案要先暫存，git diff 才看得到
  showNext();
}

// 在別台電腦做到一半的：存進 commit 的都做過了，只有併進去的 Gherkin，綁定還沒打勾就還沒用到
function takeOver(): void {
  seen("read-tree", "HEAD");
  if (rows.find(({ name }) => name === BINDINGS)?.done !== false) return;
  seen("rm", "-r", "--cached", "--quiet", "--ignore-unmatch", "--", FEATURES);
  if (git("ls-tree", start, FEATURES)) seen("read-tree", `--prefix=${FEATURES}/`, `${start}:${FEATURES}`);
}

// ---------- 四個指令 ----------

// 只存這一輪的資料夾，使用者改到一半的別的檔案不動。只改了 tasks.md 的話不存，做完那一次會一起存
function commitSpecs(): void {
  git("add", "--", PLAN);
  if (!git("status", "--short", "--", ...REVIEWED)) return;
  const message = `docs: ${round} 的驗收 Gherkin 和雛形`;
  git("commit", "--quiet", "--message", message, "--", PLAN);
  console.log(`存成 commit 了：${message}`);
}

// 起點之後，驗收 Gherkin 和雛形改了什麼；第一次就是全部
function begin(): void {
  const since = isNew ? EMPTY : start;
  const changed = git("diff", "--name-only", "--no-renames", since, "HEAD", "--", ...REVIEWED).split("\n").filter(Boolean);
  if (!isNew && !changed.length) return;

  const isDrawn = changed.some((file) => file.startsWith(`${PLAN}/ui/`));
  if (isDrawn && !names.length) {
    console.log(`先找出雛形改到哪些畫面：${whereToLook()}`);
    console.log(`再跑一次，後面接上每一個畫面的名稱，一個都沒有就寫 "${NO_PAGE}"：start ${round} "清單"`);
    process.exit(0);
  }

  const merged = merge(round);
  if (merged.problems.length) stop(`驗收 Gherkin 併不進 ${FEATURES}/，要改的是需求：\n${merged.problems.map((one) => `- ${one}`).join("\n")}`);
  apply(merged);
  const lost = merged.report.filter((one) => one.includes("AI 加的例子"));
  if (lost.length) reopen(BINDINGS, lost);

  const specs = changed.filter((file) => file.endsWith(".feature")).map((file) => ({ name: path.basename(file), old: textAt(since, file), now: textAt("HEAD", file) }));
  const hasRules = rows.some(({ name }) => name === BINDINGS) || specs.some(({ now }) => /^\s*(Rule:|(- )?刪除：)/m.test(now));
  const isOnlyLook = specs.every(({ old, now }) => withoutLook(old) === withoutLook(now));
  if (hasRules && specs.length && !isOnlyLook) for (const name of DESIGN) reopen(name, specs.map((spec) => whatChanged(`驗收改了 ${spec.name}`, spec.old, spec.now)));
  if (isDrawn) for (const page of names.filter((name) => name !== NO_PAGE)) reopen(`畫面：${page}`, ["雛形改了"]);
  reopen(LAST, []);
  start = git("rev-parse", "--short", "HEAD");
  save();
}

// 打勾的那一件事改到規格的話，後面用到的都要跟著重做。原因就是剛做完的那幾件，
// feature 的只寫自己的 Gherkin 改了什麼：抄別的 feature 的，會連別的一起做
function finish(name: string, order: string[]): void {
  const row = rowOf(name);
  if (row.done) return;

  // 審過的規則在開工時就併進去了，綁定寫好才輪到用它們的那幾行
  const isFeature = (file: string): boolean => file.startsWith(`${FEATURES}/`);
  const changed = seen("ls-files", "--modified", "--others", "--exclude-standard", "--", TRUTH).split("\n").filter((file) => file && (name === BINDINGS || !isFeature(file)));
  const affected = new Set(changed.flatMap(affectedBy));
  affected.delete(name);
  const again = inOrder([...affected], order);

  const open = row.items.filter(({ mark }) => mark === " ");
  const reasons = isFresh(row) ? [`做「${name}」時改了 ${changed.join("、")}`] : open.map(({ text }) => text);
  for (const item of open) item.mark = "x";
  row.done = true;

  for (const one of again) {
    const own = [".feature", ".ai.feature"].map((suffix) => `${FEATURES}/${one.split("/")[1]}${suffix}`).filter((file) => changed.includes(file));
    reopen(one, own.length ? own.map((file) => whatChanged(`${path.basename(file)} 改了`, textAt("", file, SEEN_ENV), textNow(file))) : one.endsWith(RED) ? [] : reasons);
  }
  if (/^[\w-]+\/[\w-]+$/.test(name)) reopen(REFACTOR + name, []); // 為什麼重做和怎麼整理無關，不寫
  if (name.startsWith(`${REFACTOR}core/`) && fs.existsSync(`${FEATURES}/${name.split("/")[1]}.feature`)) reopen(MUTATION + name.slice(REFACTOR.length), []);
  save();
  if (changed.length) seen("add", "--all", "--", ...changed);
  if (name.endsWith(RED)) fs.writeFileSync(redFile(name), seen("write-tree"));
}

// 那一端先紅過的例子，之後就會變綠，所以下次只看那之後才有的。記在 .git 裡
function redFile(name: string): string {
  return `${SEEN}-red-${name.slice(0, -RED.length)}`;
}

function redSince(name: string): string {
  return fs.existsSync(redFile(name)) ? textNow(redFile(name)).trim() : start;
}

// 先做哪個 feature 要用想的，所以由 AI 排，沒排好就不打勾。每一端都照同樣的先後
function inOrder(affected: string[], order: string[]): string[] {
  const placeOf = (one: string): number => order.findIndex((part) => `/${one}`.endsWith(`/${part}`));
  const added = affected.filter((one) => /^[\w-]+\//.test(one) && !rows.some(({ name }) => name === one));
  const choices = new Set(added.map((one) => one.slice(one.indexOf("/") + 1))); // 不寫是哪一端
  if (choices.size > 1 && added.some((one) => placeOf(one) < 0)) {
    console.log(`還沒打勾，先排好這幾個 feature 的先後：${[...choices].join("、")}`);
    console.log(`再跑一次，後面照先後接上每一個：done ${round} "${names[0]}" "先做的" "後做的"`);
    process.exit(0);
  }
  return affected.toSorted((a, b) => placeOf(a) - placeOf(b));
}

function redo(reasons: string[]): void {
  // 上次做完也存進 commit 了，這次重新算
  if (rows.every(({ done }) => done) && !git("status", "--short", "--", FILE)) {
    start = git("rev-parse", "--short", "HEAD");
    seen("read-tree", "HEAD");
    for (const end of ends()) fs.rmSync(redFile(end + RED), { force: true });
    tell = [];
    for (const row of rows) row.items = [];
  }
  for (const name of names) {
    reopen(name, reasons);
    const row = rowOf(name);
    if (isFresh(row)) add(row, " ", ONLY_LISTED.includes(name) ? reasons : [WHOLE, ...reasons]);
  }
}

function note(name: string, texts: string[]): void {
  if (name !== TELL) return add(rowOf(name), "", texts);
  const unclear = texts.filter((text) => !text.includes("："));
  if (unclear.length) stop(`「${TELL}」的每一件寫成「哪件事：選了什麼和原因」，這幾件不是：\n${unclear.map((text) => `- ${text}`).join("\n")}`);
  const about = (text: string): string => text.split("：")[0];
  for (const text of texts) tell = [...tell.filter((one) => about(one) !== about(text)), text]; // 同一件事只留最新的
}

function rowOf(name: string): Row {
  return rows.find((one) => one.name === name) ?? stop(`沒有「${name}」這一行，現在有的：\n${rows.map((one) => `- ${one.name}`).join("\n")}`);
}

// ---------- 改回沒打勾 ----------

// 沒有的行照範本的順序加上。還沒做過的本來就整行都要做，不用寫原因
function reopen(name: string, reasons: string[]): void {
  const key = orderOf(name);
  let row = rows.find((one) => one.name === name);
  if (!row || row.done) reopened.add(name);
  if (!row) {
    row = { name, done: false, items: [] };
    const before = featureOf(name) === name ? -1 : rows.findLastIndex((one) => featureOf(one.name) === featureOf(name));
    const after = before < 0 ? rows.findIndex((one) => orderOf(one.name) > key) : before + 1;
    rows.splice(after < 0 ? rows.length : after, 0, row);
  }
  if (!isFresh(row)) add(row, " ", reasons);
  row.done = false;
  if (name !== LAST) reopen(LAST, []);
}

// 還沒做過：底下沒有要做的，或寫明了整行都要做
function isFresh({ done, items }: Row): boolean {
  const open = items.filter(({ mark }) => mark === " ");
  return !done && (!open.length || open.some(({ text }) => text === WHOLE));
}

function add(row: Row, mark: Item["mark"], texts: string[]): void {
  for (const text of texts) if (!row.items.some((item) => item.mark !== "x" && item.text === text)) row.items.push({ mark, text });
}

// 長期規格的一個檔案改了，哪幾行會用到它
function affectedBy(file: string): string[] {
  const [kind, name = ""] = file.slice(TRUTH.length + 1).split("/");
  if (kind === "data") return [...DESIGN.slice(1), CONNECT];
  if (kind === "contracts") return [...DESIGN.slice(2), CONNECT];
  if (kind !== "features") return [];
  const feature = name.match(/^([\w-]+)(\.ai)?\.feature$/)?.[1];
  return [REVIEW, ...(feature ? ends().flatMap((end) => [end + RED, `${end}/${feature}`]) : [])];
}

// 有哪幾端，new-project 寫在 techstack.md
function ends(): string[] {
  const line = linesOf(`${TRUTH}/techstack.md`).find((one) => one.startsWith("| 系統有哪些端 |")) ?? "";
  const found = [...line.matchAll(/`([\w-]+)`/g)].map(([, end]) => end);
  return found.length ? found : stop(`${TRUTH}/techstack.md 沒有「系統有哪些端」那一行`);
}

// 照範本的順序；分好幾端的那幾行一端排完才排下一端，core 最前面。同一種的先加的在前面。
// 重構、突變測試的和它的 feature 算同一種：做完一個 feature 就重構、突變測試，才做下一個
function orderOf(line: string): string {
  const name = featureOf(line);
  const { form, pattern } = kindOf(name);
  const place = (index: number): string => String(index).padStart(2, "0");
  const index = kinds.findIndex((kind) => kind.form === form);
  const end = name.match(pattern)?.[1];
  if (!end) return place(index);
  return [place(kinds.findIndex((kind) => kind.form.includes("{{end}}"))), end === "core" ? "" : end, place(index)].join(" ");
}

function featureOf(name: string): string {
  const before = [REFACTOR, MUTATION].find((one) => name.startsWith(one)) ?? "";
  return name.slice(before.length);
}

function kindOf(name: string): (typeof kinds)[number] {
  const kind = kinds.find(({ pattern }) => pattern.test(name));
  if (!kind) stop(`沒有「${name}」這種行，要寫成其中一種：\n${kinds.map(({ form }) => `- ${form}`).join("\n")}`);
  return kind;
}

// ---------- 審過的規格改了什麼 ----------

function whatChanged(what: string, old: string, now: string): string {
  const rulesOf = (text: string): string[] => [...text.matchAll(/^\s*Rule:\s*(.+?)\s*$/gm)].map(([, title]) => title);
  const added = rulesOf(now).filter((title) => !rulesOf(old).includes(title)).map((title) => `加上「${title}」`);
  const gone = rulesOf(old).filter((title) => !rulesOf(now).includes(title)).map((title) => `拿掉「${title}」`);
  return `${what}：${[...added, ...gone].join("、") || "規則的標題沒變，看例子和說明"}`;
}

function withoutLook(text: string): string {
  return text.split(/\r?\n/).filter((line) => !/^\s*(- )?畫面：/.test(line)).join("\n");
}

function whereToLook(): string {
  if (!isNew) return `看 git diff ${start} HEAD -- ${PLAN}/ui`;
  const earlier = fs.readdirSync("specs/plans").sort().filter((name) => name < round && fs.existsSync(`specs/plans/${name}/ui`)).at(-1);
  return earlier ? `${PLAN}/ui/ 和 specs/plans/${earlier}/ui/ 比` : `之前沒有雛形，${PLAN}/ui/ 的每一個畫面都算`;
}

// ---------- 讀和寫 ----------

function load(): void {
  let isTell = false;
  for (const line of linesOf(FILE)) {
    const [, indent, mark = "", text] = line.match(/^(\s*)- (?:\[([ x])\] )?(.+)$/) ?? [];
    if (line.startsWith("## ")) isTell = line === `## ${TELL}`;
    else if (line.startsWith("起點：")) start = line.slice("起點：".length).trim();
    else if (!text) continue;
    else if (isTell) tell.push(text);
    else if (!indent) rows.push({ name: text, done: mark === "x", items: [] });
    else rows.at(-1)?.items.push({ mark: mark as Item["mark"], text });
  }
}

function save(): void {
  const isRow = (line: string): boolean => line.startsWith("- [ ] ");
  const list = rows.flatMap(({ name, done, items }) => [`- [${done ? "x" : " "}] ${name}`, ...items.map(({ mark, text }) => `  - ${mark && `[${mark}] `}${text}`)]);
  const text = [...template.slice(0, template.findIndex(isRow)), ...list, ...template.slice(template.findLastIndex(isRow) + 1), "", ...tell.map((one) => `- ${one}`)].join("\n");
  fs.writeFileSync(FILE, `${text.replace("{{round}}", round).replace("{{start_commit}}", start).trimEnd()}\n`);
}

function showNext(): void {
  if (reopened.size && !isNew) console.log(`改回沒打勾或加上的：${[...reopened].join("、")}`);
  // AI 會照印出來的往下做，所以 start 還沒看過改了什麼時，不印下一行：那一行可能是錯的
  if (command === "done" && (git("status", "--short", "--", ...REVIEWED) || git("diff", "--name-only", start, "HEAD", "--", ...REVIEWED))) {
    console.log("驗收 Gherkin 或雛形改了，還沒算出要重做哪幾行");
    return console.log("接著做 Phase 「準備」");
  }
  const row = rows.find(({ done }) => !done);
  if (!row) return console.log("每一行都打勾了");
  const { next } = kindOf(row.name);
  console.log(`下一行：${row.name}`);
  console.log(next.startsWith("「") ? `接著做 Phase ${next}` : `叫 ${next}，附上：${PLAN}/ 的「${row.name}」`);
  if (row.name.endsWith(RED)) console.log(`要跑的：just accept-red ${row.name.slice(0, -RED.length)} ${redSince(row.name)}`);
  for (const { mark, text } of row.items) if (mark !== "x") console.log(`${mark ? "- [ ]" : "-"} ${text}`);
}

// 接在指令後面的字。沒有接的話，Bash 不會說已經結束，所以只等 1 秒
async function writtenText(): Promise<string[]> {
  const text = await new Promise<string>((resolve) => {
    let all = "";
    const finishNow = (): void => {
      clearTimeout(timer);
      process.stdin.destroy();
      resolve(all);
    };
    const timer = setTimeout(finishNow, 1000);
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (part) => {
      clearTimeout(timer);
      all += part;
    });
    process.stdin.on("end", finishNow);
    process.stdin.on("error", finishNow);
  });
  return text.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*]\s+)?(?:\[[ x]\]\s+)?/, "").trim()).filter(Boolean);
}

function linesOf(file: string): string[] {
  return fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
}

// 沒寫 commit 就是暫存區的
function textAt(commit: string, file: string, env = process.env): string {
  const { status, stdout } = spawnSync("git", ["show", `${commit}:${file}`], { encoding: "utf8", env });
  return status === 0 ? stdout : ""; // 那時候還沒有，或已經刪掉
}

function textNow(file: string): string {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

function git(...args: string[]): string {
  return runGit(args, process.env);
}

function seen(...args: string[]): string {
  return runGit(args, SEEN_ENV);
}

function runGit(args: string[], env: NodeJS.ProcessEnv): string {
  const { status, stdout, stderr } = spawnSync("git", ["-c", "core.quotePath=false", ...args], { encoding: "utf8", env });
  if (status !== 0) stop(`git ${args.join(" ")} 沒跑成功：${stderr}`);
  return stdout.trimEnd();
}

function stop(message: string): never {
  console.error(message);
  process.exit(2);
}
