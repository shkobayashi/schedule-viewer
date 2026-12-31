// 責務: ステータス列の表示名、または一覧に無い id の札を描く。
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import { resolveStatusSidebarDisplay } from "../../catalogs/model/statusDisplay";

export function StatusSidebarCell({
  statuses,
  statusId,
}: {
  statuses: readonly StatusItem[];
  statusId: string;
}) {
  const display = resolveStatusSidebarDisplay(statuses, statusId);
  if (display.kind === "known") {
    return (
      <span className="sidebar-col status" title={display.label}>
        {display.label}
      </span>
    );
  }
  const label = `一覧に無いステータス、${display.id}`;
  return (
    <span className="sidebar-col status status-col-unknown" title={display.id}>
      <span className="status-unknown-badge" aria-label={label}>
        {display.id}
      </span>
    </span>
  );
}