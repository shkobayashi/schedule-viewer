// 責務: 開発用のポインター診断について、記録の切り替えと保存とコピーを出す。

import { useSyncExternalStore, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import {
  copySpeechBubblePointerTrace,
  saveSpeechBubblePointerTraceFile,
} from "../model/speechBubblePointerTraceExport";
import {
  getSpeechBubblePointerTraceEnabled,
  isSpeechBubblePointerTraceDevBuild,
  setSpeechBubblePointerTraceEnabled,
  subscribeSpeechBubblePointerTrace,
} from "../model/speechBubblePointerTrace";

export function SpeechBubblePointerTraceSettings() {
  const enabled = useSyncExternalStore(
    subscribeSpeechBubblePointerTrace,
    getSpeechBubblePointerTraceEnabled,
    getSpeechBubblePointerTraceEnabled,
  );
  const [statusText, setStatusText] = useState("");

  if (!isSpeechBubblePointerTraceDevBuild()) {
    return null;
  }

  const handleSave = () => {
    void (async () => {
      try {
        const path = await saveSpeechBubblePointerTraceFile();
        if (typeof path === "string") {
          setStatusText("保存しました");
        } else if (isTauri()) {
          setStatusText("保存をキャンセルしました");
        } else {
          setStatusText("保存しました");
        }
      } catch {
        setStatusText("保存できませんでした");
      }
    })();
  };

  const handleCopy = () => {
    void (async () => {
      try {
        await copySpeechBubblePointerTrace();
        setStatusText("コピーしました");
      } catch {
        setStatusText("コピーできませんでした");
      }
    })();
  };

  return (
    <>
      <label className="settings-field-check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => {
            setSpeechBubblePointerTraceEnabled(e.target.checked);
          }}
        />
        <span>ポインター操作を記録する</span>
      </label>
      <p className="settings-note">
        オフのときは記録しません。スケジュールのファイルには書きません。
      </p>
      <button type="button" onClick={handleSave}>
        記録をファイルに保存
      </button>
      <button type="button" onClick={handleCopy}>
        記録をコピー
      </button>
      {statusText ? <p className="settings-note">{statusText}</p> : null}
    </>
  );
}