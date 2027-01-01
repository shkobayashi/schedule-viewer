// 責務: JSON 作成スキルの道具の既定選択と、選択があるかを判定する。
export type JsonSkillToolSelection = {
  cursor: boolean;
  claude: boolean;
  copilot: boolean;
};

export type JsonSkillHomeDirs = {
  cursor: boolean;
  claude: boolean;
  copilot: boolean;
};

export function defaultJsonSkillToolSelection(
  homeDirs: JsonSkillHomeDirs,
): JsonSkillToolSelection {
  const any =
    homeDirs.cursor || homeDirs.claude || homeDirs.copilot;
  if (!any) {
    return { cursor: true, claude: true, copilot: true };
  }
  return {
    cursor: homeDirs.cursor,
    claude: homeDirs.claude,
    copilot: homeDirs.copilot,
  };
}

export function hasJsonSkillToolSelection(
  tools: JsonSkillToolSelection,
): boolean {
  return tools.cursor || tools.claude || tools.copilot;
}
