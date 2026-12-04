import { scheduleJsonFilename, scheduleParentDirectory } from "./scheduleFile";

export function isAbsoluteFilesystemPath(path: string): boolean {
  const trimmed = path.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("\\\\")) return true;
  return /^[A-Za-z]:[\\/]/.test(trimmed);
}

/** 設定ファイルに書ける相対パス。空・絶対・ドライブ付きは不可。 */
export function isWorkspaceRelativePath(path: string): boolean {
  const trimmed = path.trim();
  if (!trimmed) return false;
  if (isAbsoluteFilesystemPath(trimmed)) return false;
  if (trimmed.endsWith("/") || trimmed.endsWith("\\")) return false;
  return true;
}

/**
 * 設定ファイルの親ディレクトリと相対パスを結合する。`..` を許可する。
 * テストと表示用。実際の読み込みは Tauri 側でも解決する。
 */
export function resolveWorkspaceRelativePath(
  workspaceFilePath: string,
  relative: string,
): string | null {
  const parent = scheduleParentDirectory(workspaceFilePath);
  if (!parent) return null;
  const sep = workspaceFilePath.includes("\\") ? "\\" : "/";
  const parentParts = parent.split(/[/\\]/).filter((part) => part.length > 0);
  const relativeParts = relative.split(/[/\\]/).filter((part) => part.length > 0);
  const stack = [...parentParts];
  for (const part of relativeParts) {
    if (part === ".") continue;
    if (part === "..") {
      if (stack.length === 0) return null;
      stack.pop();
      continue;
    }
    stack.push(part);
  }
  if (stack.length === 0) return null;
  const driveMatch = /^([A-Za-z]:)(.*)$/.exec(parent);
  if (driveMatch) {
    const rest = stack.slice(1).join(sep);
    return rest.length > 0 ? `${driveMatch[1]}${sep}${rest}` : `${driveMatch[1]}${sep}`;
  }
  if (parent.startsWith("/")) {
    return `/${stack.join("/")}`;
  }
  return stack.join(sep);
}

type ParsedAbsolutePath = {
  rootKey: string;
  segments: string[];
  sep: "/" | "\\";
};

function pathSeparatorFor(path: string): "/" | "\\" {
  return path.includes("\\") ? "\\" : "/";
}

function normalizeSeparators(path: string, sep: "/" | "\\"): string {
  if (sep === "\\") {
    return path.replace(/\//g, "\\");
  }
  return path.replace(/\\/g, "/");
}

/** 絶対パスのルート識別子（ドライブ・UNC・Unix ルート）。 */
export function filesystemRootKey(path: string): string | null {
  const trimmed = path.trim();
  if (!trimmed) return null;
  const unc = /^([/\\]{2}[^/\\?*]+[/\\][^/\\?*]+)/.exec(trimmed);
  if (unc) {
    return unc[1].replace(/\//g, "\\").toLowerCase();
  }
  const drive = /^([A-Za-z]:)/.exec(trimmed);
  if (drive) {
    return drive[1].toUpperCase();
  }
  if (trimmed.startsWith("/")) {
    return "/";
  }
  return null;
}

function parseAbsolutePath(path: string): ParsedAbsolutePath | null {
  const rootKey = filesystemRootKey(path);
  if (!rootKey) return null;
  const sep = pathSeparatorFor(path);
  const normalized = normalizeSeparators(path, sep);
  let segments: string[];
  if (rootKey === "/") {
    segments = normalized.slice(1).split(sep).filter((part) => part.length > 0);
  } else if (rootKey.length === 2 && rootKey.endsWith(":")) {
    let withoutDrive = normalized.slice(2);
    if (withoutDrive.startsWith(sep)) {
      withoutDrive = withoutDrive.slice(1);
    }
    segments = withoutDrive.split(sep).filter((part) => part.length > 0);
  } else {
    const prefix = rootKey.replace(/\\/g, sep);
    let rest = normalized;
    if (rest.toLowerCase().startsWith(prefix.toLowerCase())) {
      rest = rest.slice(prefix.length);
      if (rest.startsWith(sep)) {
        rest = rest.slice(1);
      }
    }
    segments = rest.split(sep).filter((part) => part.length > 0);
  }
  return { rootKey, segments, sep };
}

function normalizePathForRoundTrip(path: string, sep: "/" | "\\"): string {
  let normalized = normalizeSeparators(path, sep);
  const drive = /^([A-Za-z]:)(.*)$/.exec(normalized);
  if (drive) {
    normalized = `${drive[1].toUpperCase()}${drive[2]}`;
  }
  return normalized;
}

/**
 * 設定ファイルの絶対パスから、別ファイルへの workspace 相対パス。
 * ドライブや UNC シェアが違うときは null。
 */
export function relativePathBetweenFiles(
  workspaceFilePath: string,
  targetFilePath: string,
): string | null {
  const workspaceParent = scheduleParentDirectory(workspaceFilePath);
  if (!workspaceParent) return null;
  const from = parseAbsolutePath(workspaceParent);
  const to = parseAbsolutePath(targetFilePath);
  if (!from || !to) return null;
  if (from.rootKey !== to.rootKey) return null;
  const sep = pathSeparatorFor(workspaceFilePath);
  let index = 0;
  const max = Math.min(from.segments.length, to.segments.length);
  while (index < max && from.segments[index] === to.segments[index]) {
    index += 1;
  }
  const ups = from.segments.length - index;
  const relParts: string[] = [];
  for (let i = 0; i < ups; i += 1) {
    relParts.push("..");
  }
  for (let i = index; i < to.segments.length; i += 1) {
    relParts.push(to.segments[i]);
  }
  if (relParts.length === 0) return null;
  const joined = relParts.join(sep);
  const resolved = resolveWorkspaceRelativePath(workspaceFilePath, joined);
  if (!resolved) return null;
  const resolvedNorm = normalizePathForRoundTrip(resolved, sep);
  const targetNorm = normalizePathForRoundTrip(targetFilePath, sep);
  if (resolvedNorm !== targetNorm) return null;
  return joined;
}

export function workspaceSaveDefaultSuggestedName(
  bound: boolean,
  workspacePath: string | null,
): string {
  if (bound && workspacePath) {
    return scheduleJsonFilename(workspacePath) ?? "workspace.json";
  }
  return "workspace.json";
}

export function workspaceSaveDefaultDirectory(
  bound: boolean,
  workspacePath: string | null,
  schedulePath: string | null,
): string | null {
  if (bound && workspacePath) {
    return scheduleParentDirectory(workspacePath);
  }
  if (schedulePath) {
    return scheduleParentDirectory(schedulePath);
  }
  return null;
}
