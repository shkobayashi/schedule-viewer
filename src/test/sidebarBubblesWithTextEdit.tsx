import { useCallback } from "react";
import { SidebarBubbles } from "../components/SidebarBubbles";
import { useSpeechBubbleTextEdit } from "../components/useSpeechBubbleTextEdit";
import type { ScheduleId, SpeechBubble } from "../model/types";
import type { ComponentProps } from "react";

type SidebarBubblesBaseProps = ComponentProps<typeof SidebarBubbles>;

type SidebarBubblesWithTextEditProps = Omit<
  SidebarBubblesBaseProps,
  "speechBubbleTextEdit"
> & {
  onCommitBubbleText: (bubbleId: ScheduleId, text: string) => void;
};

export function SidebarBubblesWithTextEdit({
  onCommitBubbleText,
  onSelectedBubbleIdChange,
  ...rest
}: SidebarBubblesWithTextEditProps) {
  const textEdit = useSpeechBubbleTextEdit({
    bubbles: rest.bubbles,
    canEditDocument: rest.canEditDocument,
    onCommitBubbleText,
    selectedBubbleId: rest.selectedBubbleId,
    enableHoverEnterEdit: true,
  });
  const { startEdit: hookStartEdit } = textEdit;
  const startEdit = useCallback(
    (bubble: SpeechBubble) => {
      onSelectedBubbleIdChange(bubble.id);
      hookStartEdit(bubble);
    },
    [onSelectedBubbleIdChange, hookStartEdit],
  );
  return (
    <SidebarBubbles
      {...rest}
      onSelectedBubbleIdChange={onSelectedBubbleIdChange}
      speechBubbleTextEdit={{ ...textEdit, startEdit }}
    />
  );
}