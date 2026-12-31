// 責務: チャート上の線を引くモードの状態遷移を決める。
import type { ScheduleId } from "../../../core/schedule/types";

export type ChartLinkKind = "predecessor" | "connection";

export type ChartLinkModeState = {
  linkSourceId: ScheduleId | null;
  linkKind: ChartLinkKind | null;
};

export type ChartLinkModeTransition = ChartLinkModeState & {
  linkError: string | null;
};

export type ChartLinkChartState = ChartLinkModeTransition & {
  chartConnectionOtherId: ScheduleId | null;
};

export const EMPTY_CHART_LINK_CHART_STATE: ChartLinkChartState = {
  linkSourceId: null,
  linkKind: null,
  linkError: null,
  chartConnectionOtherId: null,
};

/** Clears link UI state when selection leaves the source or orphan link fields remain. */
export function chartLinkChartStateAfterSelectionChange(
  state: ChartLinkChartState,
  selectedTaskId: ScheduleId | null,
): ChartLinkChartState {
  if (
    state.linkSourceId != null &&
    selectedTaskId !== state.linkSourceId
  ) {
    return EMPTY_CHART_LINK_CHART_STATE;
  }
  if (
    state.linkSourceId == null &&
    (state.linkKind != null ||
      state.linkError != null ||
      state.chartConnectionOtherId != null)
  ) {
    return EMPTY_CHART_LINK_CHART_STATE;
  }
  return state;
}

export function shouldSidebarTaskRowSelect(
  chartLinkKind: ChartLinkKind | null,
  onChartLinkTargetClick: ((taskId: ScheduleId) => void) | undefined,
): boolean {
  if (chartLinkKind === "connection" && onChartLinkTargetClick != null) {
    return false;
  }
  return true;
}

export function shouldSidebarMilestoneGroupToggle(
  chartLinkKind: ChartLinkKind | null,
): boolean {
  return chartLinkKind == null;
}

export function requestChartLink(
  current: ChartLinkModeState,
  requestedKind: ChartLinkKind,
  selectedTaskId: ScheduleId | null,
): ChartLinkModeTransition {
  const { linkSourceId, linkKind } = current;

  if (selectedTaskId == null && linkSourceId == null) {
    return { linkSourceId: null, linkKind: null, linkError: null };
  }

  if (linkSourceId != null && linkKind === requestedKind) {
    return { linkSourceId: null, linkKind: null, linkError: null };
  }

  if (linkSourceId != null && linkKind != null && linkKind !== requestedKind) {
    return {
      linkSourceId,
      linkKind: requestedKind,
      linkError: null,
    };
  }

  if (selectedTaskId == null) {
    return { linkSourceId, linkKind, linkError: null };
  }

  return {
    linkSourceId: selectedTaskId,
    linkKind: requestedKind,
    linkError: null,
  };
}