// 責務: いまのウィンドウの設定ファイル束縛を持つ。
import { useCallback, useState } from "react";
import { flushSync } from "react-dom";
import type { WorkspaceWindowBinding } from "../../../core/catalog/workspaceTypes";
import { loadWorkspaceBinding } from "../../../model/workspaceLoad";

export function useWorkspaceBinding() {
  const [binding, setBinding] = useState<WorkspaceWindowBinding | null>(null);

  const clearWorkspaceBinding = useCallback(() => {
    setBinding(null);
  }, []);

  const applyWorkspaceFile = useCallback(
    async (workspacePath: string, workspaceText: string) => {
      const loaded = await loadWorkspaceBinding(workspacePath, workspaceText);
      if (!loaded.ok) {
        return loaded;
      }
      flushSync(() => {
        setBinding(loaded.binding);
      });
      return loaded;
    },
    [],
  );

  const reloadWorkspaceBinding = useCallback(async () => {
    if (!binding) return { ok: false as const, message: "設定ファイルがありません。" };
    const { readJsonFileLimitedViaTauri } = await import("../../../model/workspaceLoad");
    const text = await readJsonFileLimitedViaTauri(
      binding.workspacePath,
      64 * 1024,
    );
    return applyWorkspaceFile(binding.workspacePath, text);
  }, [applyWorkspaceFile, binding]);

  return {
    workspaceBinding: binding,
    setWorkspaceBinding: setBinding,
    clearWorkspaceBinding,
    applyWorkspaceFile,
    reloadWorkspaceBinding,
  };
}
