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
