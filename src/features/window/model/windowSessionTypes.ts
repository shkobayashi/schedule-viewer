// 責務: ウィンドウの起動、一覧、控えの扱い、前面通知の型を持つ。

export type WindowStartupRead = {
  path: string | null;
  workspacePath: string | null;
  sample: boolean;
  transientMain: boolean;
  contents: string | null;
  error: string | null;
  draftText: string | null;
};

export type PendingScheduleWindowOpen = {
  label: string;
  path: string;
  contents: string;
  workspacePath?: string | null;
};

export type OpenWindowsSnapshot = {
  focusedLabel: string;
  windows: {
    label: string;
    path: string | null;
    workspacePath?: string | null;
    sample: boolean;
  }[];
  focusOrder: string[];
};

export type SchedulePeerNotice = {
  targetLabel: string;
  fileName: string;
  status: "applied" | "pending" | "cleared";
};

export type RecoveryPersistAction = "write" | "delete" | "skip";

export const PENDING_STARTUP_STAGE_WORKSPACE_FAILED =
  "pending-workspace-failed" as const;

export type StartupSettledResult = {
  allSettled: boolean;
};
