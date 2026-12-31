// 整理程式之前先留一份原樣，改不成就整組還原。
//
// 用法（在專案的根目錄）：
//   node snapshot.ts save     留下現在的樣子，上一次留的就不要了
//   node snapshot.ts changed  印出留下之後改了哪些檔案
//   node snapshot.ts restore  改過的檔案全部變回留下時的樣子，新增的刪掉
// 結束代碼：0 好了，2 沒辦法做
//
// 用自己的暫存區，存在 .git 裡：這一輪的程式還沒有 commit，使用者的暫存區也不能動。

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [, , command = ""] = process.argv;
const [root, savedPath, indexPath] = git("rev-parse", "--show-toplevel", "--git-path", "specforge-refactor", "--git-path", "specforge-refactor-index").split("\n");
const SAVED = path.resolve(savedPath);
const INDEX = path.resolve(indexPath);
const TREE = /^[0-9a-f]{40,64}$/;

if (command === "save") {
  fs.writeFileSync(SAVED, now());
  console.log("留好了");
} else if (command === "changed") {
  const files = changedSince(saved(), now());
  console.log(files.map(({ mark, file }) => `${mark} ${file}`).join("\n") || "沒有改到檔案");
} else if (command === "restore") {
  restore();
} else {
  stop("用法：node snapshot.ts save、changed 或 restore");
}

function restore(): void {
  const before = saved();
  const after = now();
  const files = changedSince(before, after);
  for (const { mark, file } of files) if (mark === "A") fs.rmSync(path.join(root, file));
  git("read-tree", before);
  const back = files.filter(({ mark }) => mark !== "A").map(({ file }) => file);
  if (back.length) runGit(["checkout-index", "--force", "-z", "--stdin"], back.join("\0"));
  console.log(`還原了 ${files.length} 個檔案，還原之前的樣子用 git show ${after}:檔名 看得到`);
}

// 現在的每一個檔案，沒有 commit 和還沒加進 git 的也算，.gitignore 的不算
function now(): string {
  git("read-tree", "HEAD");
  git("add", "--all");
  return git("write-tree");
}

function saved(): string {
  const tree = fs.existsSync(SAVED) ? fs.readFileSync(SAVED, "utf8").trim() : "";
  return TREE.test(tree) ? tree : stop("還沒有留下原樣，先跑 save");
}

function changedSince(before: string, after: string): { mark: string; file: string }[] {
  const parts = git("diff-tree", "-r", "-z", "--no-renames", "--name-status", before, after).split("\0").filter(Boolean);
  return parts.flatMap((mark, index) => (index % 2 ? [] : [{ mark, file: parts[index + 1] }]));
}

function git(...args: string[]): string {
  return runGit(args);
}

// 路徑都從 git 的根目錄算；第一次還不知道根目錄在哪裡
function runGit(args: string[], input = ""): string {
  const isFirst = args[0] === "rev-parse";
  const env = isFirst ? process.env : { ...process.env, GIT_INDEX_FILE: INDEX };
  const { status, stdout, stderr } = spawnSync("git", args, { cwd: isFirst ? undefined : root, encoding: "utf8", env, input, maxBuffer: 2 ** 28 });
  if (status !== 0) stop(`git ${args.join(" ")} 沒跑成功：${stderr}`);
  return stdout.trimEnd();
}

function stop(message: string): never {
  console.error(message);
  process.exit(2);
}
