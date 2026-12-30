import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useState } from "react";
import { describe, expect, it } from "vitest";
import {
  chartLinkChartStateAfterSelectionChange,
  type ChartLinkKind,
} from "../features/dependency-line/model/chartLinkMode";
import {
  shouldSidebarMilestoneGroupToggle,
  shouldSidebarTaskRowSelect,
} from "../features/dependency-line/model/chartLinkMode";

const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TASK_C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function ChartLinkDriftFixture() {
  const [linkSourceId, setLinkSourceId] = useState<string | null>(TASK_A);
  const [linkKind, setLinkKind] = useState<ChartLinkKind | null>("connection");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [chartConnectionOtherId, setChartConnectionOtherId] = useState<
    string | null
  >(null);
  const [selectedTaskId, setSelectedTaskId] = useState(TASK_A);
  const [lastSelectedTask, setLastSelectedTask] = useState<string | null>(null);
  const [milestoneToggles, setMilestoneToggles] = useState(0);
  const [targetClicks, setTargetClicks] = useState(0);

  useEffect(() => {
    setSelectedTaskId(TASK_B);
  }, []);

  useEffect(() => {
    const next = chartLinkChartStateAfterSelectionChange(
      {
        linkSourceId,
        linkKind,
        linkError,
        chartConnectionOtherId,
      },
      selectedTaskId,
    );
    if (next.linkSourceId !== linkSourceId) setLinkSourceId(next.linkSourceId);
    if (next.linkKind !== linkKind) setLinkKind(next.linkKind);
    if (next.linkError !== linkError) setLinkError(next.linkError);
    if (next.chartConnectionOtherId !== chartConnectionOtherId) {
      setChartConnectionOtherId(next.chartConnectionOtherId);
    }
  }, [
    chartConnectionOtherId,
    linkError,
    linkKind,
    linkSourceId,
    selectedTaskId,
  ]);

  const onChartLinkTargetClick = () => {
    setTargetClicks((count) => count + 1);
  };

  return (
    <>
      <button
        type="button"
        data-testid="task-row"
        onClick={() => {
          if (
            !shouldSidebarTaskRowSelect(linkKind, onChartLinkTargetClick)
          ) {
            onChartLinkTargetClick();
            return;
          }
          setLastSelectedTask(TASK_C);
        }}
      >
        task row
      </button>
      <button
        type="button"
        data-testid="milestone-row"
        onClick={() => {
          if (!shouldSidebarMilestoneGroupToggle(linkKind)) return;
          setMilestoneToggles((count) => count + 1);
        }}
      >
        milestone group
      </button>
      <span data-testid="selected">{lastSelectedTask ?? ""}</span>
      <span data-testid="milestone-toggles">{milestoneToggles}</span>
      <span data-testid="target-clicks">{targetClicks}</span>
    </>
  );
}

describe("chart link selection drift", () => {
  it("restores sidebar selection and milestone toggles after selection leaves the source", async () => {
    render(<ChartLinkDriftFixture />);
    await waitFor(() => {
      expect(screen.getByTestId("target-clicks").textContent).toBe("0");
    });
    fireEvent.click(screen.getByTestId("task-row"));
    expect(screen.getByTestId("selected").textContent).toBe(TASK_C);
    expect(screen.getByTestId("target-clicks").textContent).toBe("0");
    fireEvent.click(screen.getByTestId("milestone-row"));
    expect(screen.getByTestId("milestone-toggles").textContent).toBe("1");
  });
});