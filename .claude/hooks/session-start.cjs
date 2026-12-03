// SessionStart hook: inject HANDOFF.md + git state into the new session's context,
// so any Claude account/session continues exactly where the previous one stopped.
// Cross-platform (macOS + Windows), plain CommonJS so it also runs on old Node (no shell commands).
// Never fails the session: any error still prints valid output and exits 0.
"use strict";
var childProcess = require("child_process");
var fs = require("fs");
var path = require("path");

var root = path.resolve(__dirname, "..", "..");
var MAX_HANDOFF_CHARS = 12000;

function git(args) {
  try {
    return childProcess
      .execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
      .trim();
  } catch (e) {
    return null;
  }
}

var parts = ["# Bàn giao phiên (tự động từ .claude/hooks/session-start.cjs)"];

try {
  var handoffPath = path.join(root, "HANDOFF.md");
  if (fs.existsSync(handoffPath)) {
    var text = fs.readFileSync(handoffPath, "utf8");
    if (text.length > MAX_HANDOFF_CHARS) {
      text = text.slice(0, MAX_HANDOFF_CHARS) + "\n…(cắt bớt – đọc đủ trong HANDOFF.md)";
    }
    parts.push("## HANDOFF.md", text);
  } else {
    parts.push(
      "## HANDOFF.md",
      'KHÔNG TÌM THẤY HANDOFF.md – tạo lại theo mẫu trong CLAUDE.md mục "Bàn giao giữa các phiên".',
    );
  }

  var status = git(["status", "--short", "--branch"]);
  if (status === null) {
    parts.push("## Git", "Thư mục chưa phải git repo (hoặc không có git). Chưa có lịch sử commit để đối chiếu.");
  } else {
    var log = git(["log", "--oneline", "-8"]);
    parts.push("## git status", status || "(sạch)", "## git log -8", log || "(chưa có commit)");
  }
} catch (e) {
  parts.push("## Lỗi hook", String(e && e.message ? e.message : e));
}

parts.push(
  "## Việc đầu tiên",
  'Làm theo CLAUDE.md mục "Bàn giao giữa các phiên" → "Bắt đầu phiên": đối chiếu HANDOFF với git status/log ở trên trước khi làm tiếp.',
);

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: parts.join("\n\n") },
  }),
);
