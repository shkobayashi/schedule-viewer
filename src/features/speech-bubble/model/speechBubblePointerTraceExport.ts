// 色一覧ではなく、吹き出しのポインター診断 JSON を書き出す。
// スケジュール JSON や open-windows には書かない。

import { getVersion } from "@tauri-apps/api/app";
import { invoke, isTauri } from "@tauri-apps/api/core";
import packageJson from "../../../../package.json";
import {
  buildSpeechBubblePointerTraceExport,
  getSpeechBubblePointerTraceEntries,
  getSpeechBubblePointerTraceUiScale,
} from "./speechBubblePointerTrace";

export function speechBubblePointerTraceEnvironment(): {
  os: string;
  platform: string;
} {
  const platform = navigator.platform;
  const userAgent = navigator.userAgent;
  let os = "unknown";
  if (/Mac/i.test(platform) || /Mac/i.test(userAgent)) {
    os = "macOS";
  } else if (/Win/i.test(platform) || /Windows/i.test(userAgent)) {
    os = "Windows";
  } else if (/Linux/i.test(platform) || /Linux/i.test(userAgent)) {
    os = "Linux";
  }
  return { os, platform };
}

export async function speechBubblePointerTraceAppVersion(): Promise<string> {
  if (!isTauri()) {
    return packageJson.version;
  }
  try {
    return await getVersion();
  } catch {
    return packageJson.version;
  }
}

export async function speechBubblePointerTraceExportJson(): Promise<string> {
  const appVersion = await speechBubblePointerTraceAppVersion();
  const { os, platform } = speechBubblePointerTraceEnvironment();
  const payload = buildSpeechBubblePointerTraceExport({
    appVersion,
    os,
    platform,
    uiScale: getSpeechBubblePointerTraceUiScale(),
    entries: getSpeechBubblePointerTraceEntries(),
  });
  return JSON.stringify(payload, null, 2);
}

export async function saveSpeechBubblePointerTraceFile(): Promise<string | null> {
  const json = await speechBubblePointerTraceExportJson();
  if (isTauri()) {
    return invoke<string | null>("save_colors_json", {
      contents: json,
      suggestedName: "speech-bubble-pointer-trace",
    });
  }
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "speech-bubble-pointer-trace.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return null;
}

export async function copySpeechBubblePointerTrace(): Promise<void> {
  const json = await speechBubblePointerTraceExportJson();
  await navigator.clipboard.writeText(json);
}