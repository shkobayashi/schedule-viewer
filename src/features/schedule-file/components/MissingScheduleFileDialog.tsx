// 責務: 前回のファイルが見つからないことを知らせる。
import { ModalDialog } from "../../../shared/ui/ModalDialog";

type MissingScheduleFileDialogProps = {
  fileLabel: string;
  onClose: () => void;
};

export function MissingScheduleFileDialog({
  fileLabel,
  onClose,
}: MissingScheduleFileDialogProps) {
  return (
    <ModalDialog title="ファイルが見つかりません" onClose={onClose}>
      <p>
        前回開いていた {fileLabel}{" "}
        が見つかりません。サンプルを表示します。
      </p>
    </ModalDialog>
  );
}
