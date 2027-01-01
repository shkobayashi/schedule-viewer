/**
 * ステータスの選択肢。一覧に無い `id` を持つタスクでも、今の値を選択肢に残す。
 * 一覧に無い値の表示名は呼び出し側が渡す。
 */
export function StatusOptions({
  statuses,
  current,
  currentLabel,
}: {
  statuses: readonly { id: string; name: string }[];
  current?: string;
  currentLabel?: string;
}) {
  const missing =
    current != null &&
    current !== "" &&
    !statuses.some((item) => item.id === current);
  return (
    <>
      {missing ? <option value={current}>{currentLabel}</option> : null}
      {statuses.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
        </option>
      ))}
    </>
  );
}
