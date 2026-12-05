import type { ScheduleId } from "./types";

export type ChartLinkKind = "predecessor" | "connection";

export type ChartLinkModeState = {
  linkSourceId: ScheduleId | null;
  linkKind: ChartLinkKind | null;
};

export type ChartLinkModeTransition = ChartLinkModeState & {
  linkError: string | null;
};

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