// 責務: 復旧の受け入れ後に、途中で進んだ操作が無いかを見て画面へ載せる。
export async function applyAfterAccept(input: {
  abortIfMovedOn: boolean;
  movedOn: () => boolean;
  accept: () => Promise<void>;
  apply: () => boolean;
}): Promise<boolean> {
  if (input.abortIfMovedOn && input.movedOn()) return false;
  await input.accept();
  if (input.abortIfMovedOn && input.movedOn()) return false;
  return input.apply();
}
