import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { ExternalReloadDialog } from "../features/schedule-file/components/ExternalReloadDialog";
import { MemberCatalogEditorOverlay } from "../features/catalogs/components/MemberCatalogEditorOverlay";
import { ColorCatalogEditorOverlay } from "../features/catalogs/components/ColorCatalogEditorOverlay";
import { FieldExtensionEditorOverlay } from "../features/catalogs/components/FieldExtensionEditorOverlay";
import { RecoveryConflictDialog } from "../features/schedule-file/components/RecoveryConflictDialog";
import { RecoveryInvalidDialog } from "../features/schedule-file/components/RecoveryInvalidDialog";
import { MissingScheduleFileDialog } from "../features/schedule-file/components/MissingScheduleFileDialog";
import { StatusBar } from "../components/StatusBar";
import { useAppKeyboard } from "../features/commands/hooks/useAppKeyboard";
import { writeDisplayScalePreference } from "../features/settings/io/uiScale";
import { requestApplicationQuitViaTauri } from "../features/window/io/windowSessionIo";
import { isSpeechBubbleDragInteractionLocked } from "../features/speech-bubble/hooks/useSpeechBubbleDragInteractionLock";
import { useScheduleFile } from "../hooks/useScheduleFile";
import { useSchedule } from "../hooks/useSchedule";
import { useMemberCatalog } from "../features/catalogs/hooks/useMemberCatalog";
import { useMemberCatalogEditorOverlay } from "../features/catalogs/hooks/useMemberCatalogEditorOverlay";
import { useColorCatalog } from "../features/catalogs/hooks/useColorCatalog";
import { useColorCatalogEditorOverlay } from "../features/catalogs/hooks/useColorCatalogEditorOverlay";
import { useFieldExtensionCatalog } from "../features/catalogs/hooks/useFieldExtensionCatalog";
import { useFieldExtensionEditorOverlay } from "../features/catalogs/hooks/useFieldExtensionEditorOverlay";
import { parseScheduleText } from "../features/schedule-file/model/parseScheduleText";
import { bumpSharedSettingsRevision } from "../features/settings/io/sharedSettingsRevision";
import { focusScheduleWindowViaTauri } from "../features/window/io/windowSessionIo";
import { BUILTIN_STATUS_ITEMS } from "../core/catalog/statusCatalog";
import { listTasks } from "../core/schedule/listTasks";
import { findTaskInDocument } from "../core/schedule/hierarchy";
import { documentToJsonString } from "../core/schedule/serialize";
import {
  emptyTaskSelection,
  selectTaskClick,
  visibleTaskIds,
  type TaskSelectionState,
} from "../features/task-edit/model/taskSelection";
import type {
  ScheduleDocument,
  ScheduleId,
} from "../core/schedule/types";
import { loadRegressionMembers } from "./searchErrorKeysFixtures";

export type ScheduleFileFlowHandle = {
  renameTask: (taskId: ScheduleId, name: string) => void;
  selectTask: (taskId: ScheduleId) => void;
  openMemberEditor: () => void;
  openColorEditor: () => void;
  openFieldEditor: () => void;
  taskEnd: (taskId: ScheduleId) => string | null;
  applyOpenedFile: (
    pick: { path: string; contents: string },
    options?: { recordRecent?: boolean },
  ) => Promise<void>;
  markSavedAtPath: (path: string, canonicalJson: string) => void;
  openSavedAtPath: (path: string, contents: string) => void;
  getFilePath: () => string | null;
  setTaskEnd: (taskId: ScheduleId, end: string) => void;
  save: () => Promise<void>;
  moveSelectedTasksByDays: (deltaDays: number) => void;
  undo: () => void;
  redo: () => void;
};

type ScheduleFileFlowHarnessProps = {
  initialDocument: ScheduleDocument;
  getWorkspacePath?: () => string | null;
};

export const ScheduleFileFlowHarness = forwardRef<
  ScheduleFileFlowHandle,
  ScheduleFileFlowHarnessProps
>(function ScheduleFileFlowHarness({ initialDocument, getWorkspacePath }, ref) {
  const members = useMemo(() => loadRegressionMembers(), []);
  const blockDocumentEditsRef = useRef(false);
  const applyMergedDocumentRef = useRef<
    (
      document: ScheduleDocument,
    ) => { before: import("../core/schedule/history").DocumentSnapshot; after: import("../core/schedule/history").DocumentSnapshot } | null
  >(() => null);
  const onHistoryUndoRef = useRef<(landed: import("../core/schedule/history").DocumentSnapshot) => void>(
    () => {},
  );
  const onHistoryRedoRef = useRef<(landed: import("../core/schedule/history").DocumentSnapshot) => void>(
    () => {},
  );

  const schedule = useSchedule(
    initialDocument.title,
    initialDocument.categories,
    initialDocument.milestoneGroups,
    initialDocument.milestones,
    32,
    members,
    true,
    blockDocumentEditsRef,
    (landed) => onHistoryUndoRef.current(landed),
    (landed) => onHistoryRedoRef.current(landed),
    BUILTIN_STATUS_ITEMS,
    true,
    [],
    true,
  );

  const memberCatalog = useMemberCatalog(bumpSharedSettingsRevision);
  const colorCatalog = useColorCatalog(bumpSharedSettingsRevision);
  const fieldCatalog = useFieldExtensionCatalog(bumpSharedSettingsRevision);

  const memberEditor = useMemberCatalogEditorOverlay({
    settings: memberCatalog.settings,
    appliedCatalogId: memberCatalog.settings.selectedCatalogId,
    saveCatalog: memberCatalog.saveCatalog,
    removeCatalog: memberCatalog.removeCatalog,
    workspaceTarget: null,
    onWorkspaceMembersWritten: async () => {},
    onRemovedWhileEditing: () => {},
    focusScheduleWindow: focusScheduleWindowViaTauri,
  });
  const colorEditor = useColorCatalogEditorOverlay({
    settings: colorCatalog.settings,
    appliedCatalogId: colorCatalog.settings.selectedCatalogId,
    saveCatalog: colorCatalog.saveCatalog,
    removeCatalog: colorCatalog.removeCatalog,
    workspaceTarget: null,
    onWorkspaceColorsWritten: async () => {},
    onRemovedWhileEditing: () => {},
    focusScheduleWindow: focusScheduleWindowViaTauri,
  });
  const fieldEditor = useFieldExtensionEditorOverlay({
    settings: fieldCatalog.settings,
    selectedDocuments: fieldCatalog.documents,
    workspacePinnedDocuments: [],
    saveCatalog: fieldCatalog.saveCatalog,
    removeCatalog: fieldCatalog.removeCatalog,
    refreshCatalogs: fieldCatalog.refresh,
    workspaceTarget: null,
    onWorkspaceWritten: async () => {},
    exportJson: async () => null,
    onClosedByUser: () => {},
    focusScheduleWindow: focusScheduleWindowViaTauri,
    bumpSharedSettingsRevision,
  });

  const [selection, setSelection] = useState<TaskSelectionState>(emptyTaskSelection());

  const scheduleFile = useScheduleFile({
    title: schedule.title,
    categories: schedule.categories,
    milestoneGroups: schedule.milestoneGroups,
    milestones: schedule.milestones,
    levels: schedule.levels,
    outline: schedule.outline,
    connections: schedule.connections,
    bubbles: schedule.bubbles,
    replaceDocument: schedule.replaceDocument,
    applyMergedDocument: (document) => applyMergedDocumentRef.current(document),
    reloadDocumentFromDisk: schedule.reloadDocumentFromDisk,
    onSchedulePathOpened: () => {},
    getWindowUiSnapshot: () => ({
      pxPerDay: 22,
      scrollX: 0,
      scrollY: 0,
      selectedTaskIds: [],
      lineageTaskId: null,
    }),
    applyWindowUiState: () => {},
    initialBaselineJson: (() => {
      const parsed = parseScheduleText(documentToJsonString(initialDocument));
      return parsed.ok ? parsed.canonicalJson : documentToJsonString(initialDocument);
    })(),
    hasOpenEditDialog:
      memberEditor.open || colorEditor.open || fieldEditor.open,
    blockDocumentEditsRef,
    setFilterViewState: schedule.setFilterViewState,
    getFilterViewState: schedule.getFilterViewState,
    knownMemberIds: schedule.knownMemberIds,
    memberCatalogSettled: true,
    fieldExtensionCatalogSettled: true,
    extraFieldDefs: [...schedule.fieldDefs],
    sidebarReorderDragging: false,
    getCanonicalJson: schedule.getCanonicalJson,
    getDocumentTitle: schedule.getDocumentTitle,
    getWorkspacePath,
  });

  applyMergedDocumentRef.current = schedule.applyMergedDocument;
  onHistoryUndoRef.current = scheduleFile.onHistoryUndoApplied;
  onHistoryRedoRef.current = scheduleFile.onHistoryRedoApplied;

  const reloadWorkspaceBindingRef = useRef(
    scheduleFile.handleWorkspaceBindingReload,
  );
  reloadWorkspaceBindingRef.current = scheduleFile.handleWorkspaceBindingReload;

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void listen<string>("workspace-reload", (event) => {
      const bound = getWorkspacePath?.() ?? null;
      if (bound !== event.payload) return;
      void reloadWorkspaceBindingRef.current(event.payload);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [getWorkspacePath]);

  useAppKeyboard({
    rowHeight: 32,
    scrollBy: () => {},
    fileBusy: scheduleFile.fileBusy || !scheduleFile.startupSettled,
    save: scheduleFile.save,
    requestOpen: scheduleFile.requestOpen,
    requestOpenInNewWindow: scheduleFile.requestOpenInNewWindow,
    categories: schedule.categories,
    selectedTaskId: selection.activeId,
    selectedTaskIds: selection.ids,
    linkSourceId: null,
    linkKind: null,
    startupSettled: scheduleFile.startupSettled,
    toggleLinkMode: () => {},
    toggleConnectionLinkMode: () => {},
    openTaskNote: () => {},
    clearLinkMode: () => {},
    removePredecessorLink: () => {},
    removeTaskConnection: () => {},
    chartPointerRef: {
      current: { overTask: false, overMilestone: false, link: null, hoverTaskId: null },
    },
    closeFloatingMenus: () => {},
    requestDeleteTask: () => {},
    undo: schedule.undo,
    redo: schedule.redo,
    taskSearchRef: { current: null },
    displayScalePreferenceRef: { current: "auto" },
    uiScaleRef: { current: 1 },
    onDisplayScaleChange: () => {},
    writeDisplayScalePreference,
    requestApplicationQuit: () => {
      void requestApplicationQuitViaTauri();
    },
    isSpeechBubbleDragInteractionLocked,
    onOpenShortcuts: () => {},
    visibleRows: schedule.visibleRows,
    selectTask: (taskId) =>
      setSelection({ ids: [taskId], anchorId: taskId, activeId: taskId }),
    navigateTaskSelection: () => {},
    moveTaskByDays: schedule.moveTaskByDays,
    moveSelectedTasksByDays: schedule.moveSelectedTasksByDays,
    shiftTaskEndByDays: schedule.shiftTaskEndByDays,
    focusDetailName: () => {},
    revealTaskRow: () => {},
    copyScheduleDiff: async () => {},
    commandPaletteOpen: false,
    onOpenCommandPalette: () => {},
    onCloseCommandPalette: () => {},
    onAddTask: () => {},
    onAddMilestone: () => {},
    onDuplicateTask: () => {},
    commitTaskReorder: () => {},
    filterPanelOpen: false,
    onOpenSettings: () => {},
    onGoToday: () => {},
    onSetViewTier: () => {},
    onToggleLineage: () => {},
    onToggleFilterPanel: () => {},
    onToggleTaskConfidence: () => {},
  });

  const taskEnd = useCallback(
    (taskId: ScheduleId) =>
      findTaskInDocument(schedule.categories, schedule.outline, taskId)?.end ?? null,
    [schedule.categories, schedule.outline],
  );

  useImperativeHandle(
    ref,
    () => ({
      renameTask: (taskId, name) => {
        const task = findTaskInDocument(
          schedule.categories,
          schedule.outline,
          taskId,
        );
        if (!task) return;
        schedule.applyTaskPatch(taskId, {
          name,
          start: task.start,
          end: task.end,
          assigneeIds: task.assigneeIds,
          status: task.status,
          progress: task.progress,
          confidence: task.confidence,
          predecessors: task.predecessors ?? [],
          successors: [],
          milestoneId: task.milestoneId ?? null,
          note: task.note ?? "",
          colorId: task.colorId,
        });
      },
      setTaskEnd: (taskId, end) => {
        schedule.setTaskEnd(taskId, end);
      },
      selectTask: (taskId) => {
        setSelection(
          selectTaskClick(
            visibleTaskIds(schedule.visibleRows),
            emptyTaskSelection(),
            taskId,
            { shiftKey: false, metaKey: false, ctrlKey: false },
            false,
          ),
        );
      },
      openMemberEditor: () => {
        memberEditor.openEditor();
        void memberEditor.selectCatalog(memberCatalog.settings.selectedCatalogId ?? "members");
      },
      openColorEditor: () => {
        colorEditor.openEditor();
        void colorEditor.selectCatalog(colorCatalog.settings.selectedCatalogId ?? "colors");
      },
      openFieldEditor: () => {
        fieldEditor.openEditor();
        void fieldEditor.selectCatalog("sample");
      },
      taskEnd,
      applyOpenedFile: async (pick, options) => {
        await scheduleFile.applyOpenedFile(pick, options);
      },
      markSavedAtPath: (path, canonicalJson) => {
        scheduleFile.markSavedAtPath(canonicalJson, path);
      },
      openSavedAtPath: (path, contents) => {
        const parsed = parseScheduleText(contents);
        if (!parsed.ok) return;
        schedule.replaceDocument(parsed.document);
        scheduleFile.markSavedAtPath(parsed.canonicalJson, path);
      },
      getFilePath: () => scheduleFile.filePath,
      save: () => scheduleFile.save(false),
      moveSelectedTasksByDays: (deltaDays) => {
        if (selection.ids.length === 0) return;
        schedule.moveSelectedTasksByDays(selection.ids, deltaDays);
      },
      undo: () => {
        schedule.undo();
      },
      redo: () => {
        schedule.redo();
      },
    }),
    [
      colorCatalog.settings.selectedCatalogId,
      colorEditor,
      fieldEditor,
      memberCatalog.settings.selectedCatalogId,
      memberEditor,
      schedule,
      scheduleFile,
      selection.ids,
      taskEnd,
    ],
  );

  const surveyTask = findTaskInDocument(
    schedule.categories,
    schedule.outline,
    "e1000001-0000-4000-8000-000000000001",
  );
  const designTask = findTaskInDocument(
    schedule.categories,
    schedule.outline,
    "e1000001-0000-4000-8000-000000000002",
  );

  return (
    <div>
      <span data-testid="startup-settled">{scheduleFile.startupSettled ? "yes" : "no"}</span>
      <span data-testid="startup-content-ready">
        {scheduleFile.startupContentReady ? "yes" : "no"}
      </span>
      <span data-testid="members-settled">{memberCatalog.loading ? "no" : "yes"}</span>
      <span data-testid="colors-settled">{colorCatalog.loading ? "no" : "yes"}</span>
      <span data-testid="fields-settled">{fieldCatalog.loading ? "no" : "yes"}</span>
      <span data-testid="is-dirty">{scheduleFile.isDirty ? "yes" : "no"}</span>
      <span data-testid="file-path">{scheduleFile.filePath ?? ""}</span>
      <span data-testid="survey-name">{surveyTask?.name ?? ""}</span>
      <span data-testid="survey-end">{surveyTask?.end ?? ""}</span>
      <span data-testid="design-start">{designTask?.start ?? ""}</span>
      <span data-testid="design-end">{designTask?.end ?? ""}</span>
      <span data-testid="filter-tags">{schedule.filters.tags.join(",")}</span>
      <span data-testid="merge-notice">{scheduleFile.mergeNotice ? "yes" : "no"}</span>
      <StatusBar
        fileName={scheduleFile.displayFileName}
        saveStatus={scheduleFile.statusLabel}
        saveStatusClickable={scheduleFile.isDirty}
        onSaveStatusClick={() => {}}
        membersCatalogLabel="members"
        membersCatalogError={null}
        calendarError={null}
        colorsCatalogError={null}
        tier="week"
        visibleTaskCount={schedule.visibleRows.filter((row) => row.type === "task").length}
        totalTaskCount={listTasks(schedule.categories).length}
        showDeferredReload={scheduleFile.showDeferredReload}
        onDeferredReload={scheduleFile.requestDeferredConfirm}
        onOpenSettingsMembers={() => {}}
        onOpenSettingsCalendar={() => {}}
        onOpenShortcuts={() => {}}
      />
      {scheduleFile.recoveryConflictOpen && scheduleFile.recoveryConflictLabel ? (
        <RecoveryConflictDialog
          fileLabel={scheduleFile.recoveryConflictLabel}
          missing={scheduleFile.recoveryConflictMissing}
          onOpenDisk={scheduleFile.confirmRecoveryOpenDisk}
          onRestoreEdits={scheduleFile.confirmRecoveryRestoreEdits}
        />
      ) : null}
      {scheduleFile.missingScheduleLabel ? (
        <MissingScheduleFileDialog
          fileLabel={scheduleFile.missingScheduleLabel}
          onClose={scheduleFile.dismissMissingSchedule}
        />
      ) : null}
      {scheduleFile.recoveryInvalidOpen && scheduleFile.recoveryInvalidMessage ? (
        <RecoveryInvalidDialog
          message={scheduleFile.recoveryInvalidMessage}
          onClose={scheduleFile.dismissRecoveryInvalid}
          onDiscard={scheduleFile.discardRecoveryDraft}
        />
      ) : null}
      {scheduleFile.externalReloadOpen && scheduleFile.externalReloadAssessment ? (
        <ExternalReloadDialog
          assessment={scheduleFile.externalReloadAssessment}
          review={scheduleFile.externalReloadReview}
          conflictReview={scheduleFile.externalReloadConflictReview}
          hasOpenEditDialog={
            memberEditor.open || colorEditor.open || fieldEditor.open
          }
          diskUpdatedAgain={scheduleFile.diskUpdatedAgain}
          onReload={() => {
            memberEditor.forceClose();
            colorEditor.forceClose();
            fieldEditor.forceClose();
            scheduleFile.confirmExternalReload();
          }}
          onKeepLocal={scheduleFile.keepLocalEditsOnExternalReload}
          onApplyMerge={() => {
            memberEditor.forceClose();
            colorEditor.forceClose();
            fieldEditor.forceClose();
            scheduleFile.confirmBaselineMerge();
          }}
        />
      ) : null}
      {memberEditor.open ? (
        <MemberCatalogEditorOverlay
          mode={memberEditor.mode}
          catalogs={memberEditor.catalogs}
          editingCatalogId={memberEditor.editingCatalogId}
          editingItems={memberEditor.editingItems}
          itemsRevision={memberEditor.itemsRevision}
          appliedCatalogId={memberEditor.appliedCatalogId}
          workspaceFileLabel={memberEditor.workspaceFileLabel}
          workspaceAppliedNote={memberEditor.workspaceAppliedNote}
          busy={memberEditor.busy}
          message={memberEditor.message}
          setMessage={memberEditor.setMessage}
          onDirtyChange={memberEditor.setDirty}
          discardPrompt={memberEditor.discardPrompt}
          copyConfirmOpen={memberEditor.copyConfirmOpen}
          removeConfirmOpen={memberEditor.removeConfirmOpen}
          dirty={memberEditor.dirty}
          onConfirmDiscard={() => {
            void memberEditor.confirmDiscard();
          }}
          onCancelDiscard={memberEditor.cancelDiscard}
          onConfirmCopy={memberEditor.confirmCopy}
          onCancelCopy={memberEditor.cancelCopy}
          onRequestRemoveCatalog={memberEditor.requestRemoveCatalog}
          onConfirmRemoveCatalog={() => {
            void memberEditor.confirmRemoveCatalog();
          }}
          onCancelRemoveCatalog={memberEditor.cancelRemoveCatalog}
          onSelectCatalog={memberEditor.selectCatalog}
          onRequestClose={memberEditor.requestClose}
          onRequestNewList={memberEditor.requestNewList}
          onRequestCopyList={memberEditor.requestCopyList}
          onSaveApp={memberEditor.save}
          onSaveWorkspace={memberEditor.saveWorkspace}
        />
      ) : null}
      {colorEditor.open ? (
        <ColorCatalogEditorOverlay
          mode={colorEditor.mode}
          catalogs={colorCatalog.settings.catalogs}
          editingCatalogId={colorEditor.editingCatalogId}
          editingItems={colorEditor.editingItems}
          itemsRevision={colorEditor.itemsRevision}
          appliedCatalogId={colorEditor.appliedCatalogId}
          workspaceFileLabel={colorEditor.workspaceFileLabel}
          workspaceAppliedNote={colorEditor.workspaceAppliedNote}
          busy={colorEditor.busy}
          message={colorEditor.message}
          setMessage={colorEditor.setMessage}
          onDirtyChange={colorEditor.setDirty}
          discardPrompt={colorEditor.discardPrompt}
          copyConfirmOpen={colorEditor.copyConfirmOpen}
          removeConfirmOpen={colorEditor.removeConfirmOpen}
          dirty={colorEditor.dirty}
          onConfirmDiscard={() => {
            void colorEditor.confirmDiscard();
          }}
          onCancelDiscard={colorEditor.cancelDiscard}
          onConfirmCopy={colorEditor.confirmCopy}
          onCancelCopy={colorEditor.cancelCopy}
          onRequestRemoveCatalog={colorEditor.requestRemoveCatalog}
          onConfirmRemoveCatalog={() => {
            void colorEditor.confirmRemoveCatalog();
          }}
          onCancelRemoveCatalog={colorEditor.cancelRemoveCatalog}
          onSelectCatalog={colorEditor.selectCatalog}
          onRequestClose={colorEditor.requestClose}
          onRequestNewList={colorEditor.requestNewList}
          onRequestCopyList={colorEditor.requestCopyList}
          onSaveApp={colorEditor.save}
          onSaveWorkspace={colorEditor.saveWorkspace}
        />
      ) : null}
      {fieldEditor.open ? (
        <FieldExtensionEditorOverlay state={fieldEditor} />
      ) : null}
    </div>
  );
});
