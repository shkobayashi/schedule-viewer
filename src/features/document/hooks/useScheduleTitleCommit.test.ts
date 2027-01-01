/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { sampleScheduleDocument } from "../../../sample/schedule";
import { snapshotFromDocument } from "../model/documentSnapshot";
import { useScheduleTitleCommit } from "./useScheduleTitleCommit";

function renderTitleCommit(options?: { blocked?: boolean }) {
  const snapshot = snapshotFromDocument(sampleScheduleDocument("2026-10-01"));
  const documentRef = { current: snapshot };
  let title = snapshot.title;
  const setTitle = (next: string) => {
    title = next;
  };
  const commitDocument = (
    buildNext: (current: DocumentSnapshot) => DocumentSnapshot,
  ) => {
    documentRef.current = buildNext(documentRef.current);
  };
  const blockDocumentEditsRef = { current: options?.blocked === true };
  const hook = renderHook(() =>
    useScheduleTitleCommit({
      documentRef,
      setTitle,
      commitDocument,
      blockDocumentEditsRef,
    }),
  );
  return {
    ...hook,
    documentRef,
    getTitle: () => title,
  };
}

describe("useScheduleTitleCommit", () => {
  // feature: EDIT-20
  it("keeps a blank title and does not commit", () => {
    const { result, documentRef, getTitle } = renderTitleCommit();
    const before = documentRef.current.title;
    let commitResult: ReturnType<typeof result.current.commitTitle> | undefined;
    act(() => {
      commitResult = result.current.commitTitle("   ");
    });
    expect(commitResult).toEqual({ kind: "blank" });
    expect(documentRef.current.title).toBe(before);
    expect(getTitle()).toBe(before);
  });

  // feature: EDIT-20
  it("treats a trimmed equal title as unchanged", () => {
    const { result, documentRef } = renderTitleCommit();
    const before = documentRef.current.title;
    let commitResult: ReturnType<typeof result.current.commitTitle> | undefined;
    act(() => {
      commitResult = result.current.commitTitle(`  ${before}  `);
    });
    expect(commitResult).toEqual({ kind: "unchanged" });
    expect(documentRef.current.title).toBe(before);
  });

  // feature: EDIT-20
  it("commits a changed title and updates the screen title", () => {
    const { result, documentRef, getTitle } = renderTitleCommit();
    let commitResult: ReturnType<typeof result.current.commitTitle> | undefined;
    act(() => {
      commitResult = result.current.commitTitle("  新しい題  ");
    });
    expect(commitResult).toEqual({ kind: "changed", title: "新しい題" });
    expect(documentRef.current.title).toBe("新しい題");
    expect(getTitle()).toBe("新しい題");
    expect(result.current.getDocumentTitle()).toBe("新しい題");
  });

  // feature: EDIT-20
  it("does not commit a changed title while document edits are blocked", () => {
    const { result, documentRef, getTitle } = renderTitleCommit({
      blocked: true,
    });
    const before = documentRef.current.title;
    let commitResult: ReturnType<typeof result.current.commitTitle> | undefined;
    act(() => {
      commitResult = result.current.commitTitle("差し替え");
    });
    expect(commitResult).toEqual({ kind: "unchanged" });
    expect(documentRef.current.title).toBe(before);
    expect(getTitle()).toBe(before);
  });
});
