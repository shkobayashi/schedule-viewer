import { ModalDialog } from "./ModalDialog";

type DeleteSpeechBubbleDialogProps = {
  onClose: () => void;
  onDeleteAttached: () => void;
  onKeepAttached: () => void;
};

export function DeleteSpeechBubbleDialog({
  onClose,
  onDeleteAttached,
  onKeepAttached,
}: DeleteSpeechBubbleDialogProps) {
  return (
    <ModalDialog title="吹き出しの削除" onClose={onClose}>
      <p className="form-note">
        この吹き出しに付いている吹き出しがあります。どうしますか？
      </p>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>
          キャンセル
        </button>
        <button type="button" className="btn" onClick={onKeepAttached}>
          残す
        </button>
        <button type="button" className="btn danger" onClick={onDeleteAttached}>
          削除する
        </button>
      </div>
    </ModalDialog>
  );
}