import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { installBrowserFileDropGuard } from "./model/browserFileDropGuard";
import { applyResolvedColorScheme, readResolvedColorScheme } from "./model/colorScheme";
import { applyFreshStartForRuntime } from "./model/devFreshStart";
import "./App.css";
import "./design/appChrome.css";
import "./components/ui/primitives.css";
import { traceMcpHarnessDiag } from "./model/mcpHarnessDiag";

declare global {
  interface Window {
    /** Issue #672 diag branch: set at module eval before other boot traces. */
    __H605_BOOTED__?: boolean;
  }
}

installBrowserFileDropGuard();

window.__H605_BOOTED__ = true;
traceMcpHarnessDiag("boot", "phase=module_eval");
window.addEventListener("error", (event) => {
  try {
    const message =
      event.error instanceof Error
        ? event.error.message
        : String(event.message ?? "unknown");
    traceMcpHarnessDiag("boot", `phase=window_error message=${message}`);
  } catch {
    // harness diag only; must not throw
  }
});
window.addEventListener("unhandledrejection", (event) => {
  try {
    const reason = event.reason;
    const message =
      reason instanceof Error ? reason.message : String(reason ?? "unknown");
    traceMcpHarnessDiag("boot", `phase=unhandled_rejection message=${message}`);
  } catch {
    // harness diag only; must not throw
  }
});

async function bootstrap(): Promise<void> {
  applyResolvedColorScheme(readResolvedColorScheme());
  await applyFreshStartForRuntime();
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void bootstrap();
