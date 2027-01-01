// 責務: 一覧幅の境界を描き、hook の操作を境界に取り付ける。
import { SIDEBAR_WIDTH_MIN } from "../../settings/model/sidebarWidth";
import { useSidebarWidthResize } from "../hooks/useSidebarWidthResize";

export function SidebarResizer({
  uiScale,
  sidebarWidth,
  preferredSidebarWidth,
  sidebarWidthMax,
  onChange,
  onCommit,
  onReset,
  onNudge,
}: {
  uiScale: number;
  sidebarWidth: number;
  preferredSidebarWidth: number;
  sidebarWidthMax: number | null;
  onChange: (unscaled: number) => void;
  onCommit: () => void;
  onReset: () => void;
  onNudge: (delta: number) => void;
}) {
  const { dragging, ...resizeHandlers } = useSidebarWidthResize({
    uiScale,
    sidebarWidth,
    onChange,
    onCommit,
    onReset,
    onNudge,
  });

  const valueNow = Math.round(preferredSidebarWidth);
  const valueMax =
    sidebarWidthMax != null && sidebarWidthMax >= valueNow
      ? sidebarWidthMax
      : undefined;

  return (
    <div
      className={`sidebar-resizer${dragging ? " dragging" : ""}`}
      role="separator"
      aria-orientation="vertical"
      aria-label="タスク一覧の幅"
      aria-valuemin={SIDEBAR_WIDTH_MIN}
      aria-valuenow={valueNow}
      aria-valuemax={valueMax}
      tabIndex={0}
      {...resizeHandlers}
    />
  );
}