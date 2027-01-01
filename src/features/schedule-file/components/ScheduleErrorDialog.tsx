// 責務: スケジュールを読み込めない理由をダイアログで出す。
import { ModalDialog } from "../../../shared/ui/ModalDialog";

type ScheduleErrorDialogProps = {
  title?: string;
  message: string;
  onClose: () => void;
};

export function ScheduleErrorDialog({
  title = "スケジュールを読み込めません",
  message,
  onClose,
}: ScheduleErrorDialogProps) {
  return (
    <ModalDialog title={title} onClose={onClose}>
      <pre className="error-text">{message}</pre>
    </ModalDialog>
  );
}
