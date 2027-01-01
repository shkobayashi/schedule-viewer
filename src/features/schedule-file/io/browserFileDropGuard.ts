// 責務: ブラウザがドロップしたファイルへページを移さないようにする。
export function preventBrowserFileNavigation(event: DragEvent): void {
  event.preventDefault();
}

/** ドロップしたファイルへ、ブラウザがページを移さないようにする。スケジュールを開く処理はここには無い。 */
export function installBrowserFileDropGuard(): void {
  window.addEventListener("dragover", preventBrowserFileNavigation);
  window.addEventListener("drop", preventBrowserFileNavigation);
}
