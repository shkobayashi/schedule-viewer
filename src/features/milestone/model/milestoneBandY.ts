// 責務: マイルストンのグループ内 y と帯 Stage y を型で区別し offsetY による相互変換と、ひし形中心の帯 Stage y から上端の帯 Stage y（milestoneDiamondTopY、uiScale なし）への変換を行う。

declare const milestoneGroupLocalYBrand: unique symbol;
/** グループのブロックに対する相対 y（段の中心など）。 */
export type MilestoneGroupLocalY = number & {
  readonly [milestoneGroupLocalYBrand]: typeof milestoneGroupLocalYBrand;
};

declare const milestoneBandStageYBrand: unique symbol;
/** 帯 Stage の y。 */
export type MilestoneBandStageY = number & {
  readonly [milestoneBandStageYBrand]: typeof milestoneBandStageYBrand;
};

function asMilestoneGroupLocalY(value: number): MilestoneGroupLocalY {
  return value as MilestoneGroupLocalY;
}

function asMilestoneBandStageY(value: number): MilestoneBandStageY {
  return value as MilestoneBandStageY;
}

/** layoutMilestoneBand がブロックの offsetY を積み上げるときだけ使う。 */
export function milestoneBandStageYFromAccumulated(
  value: number,
): MilestoneBandStageY {
  return asMilestoneBandStageY(value);
}

export function milestoneGroupLocalYFromLane(
  lane: number,
  laneHeight: number,
): MilestoneGroupLocalY {
  return asMilestoneGroupLocalY(lane * laneHeight + laneHeight / 2);
}

export function milestoneGroupLocalYToBandStageY(
  localY: MilestoneGroupLocalY,
  offsetY: MilestoneBandStageY,
): MilestoneBandStageY {
  return asMilestoneBandStageY(localY + offsetY);
}

export function milestoneBandStageYToGroupLocalY(
  bandY: MilestoneBandStageY,
  offsetY: MilestoneBandStageY,
): MilestoneGroupLocalY {
  return asMilestoneGroupLocalY(bandY - offsetY);
}

export function milestoneBandStageYAfterBlock(block: {
  offsetY: MilestoneBandStageY;
  height: number;
}): MilestoneBandStageY {
  return asMilestoneBandStageY(block.offsetY + block.height);
}

/** ひし形中心の帯 Stage y から、ひし形上端の帯 Stage y を返す（uiScale は掛けない）。 */
export function milestoneDiamondTopY(
  centerY: MilestoneBandStageY,
  diamondSize: number,
): MilestoneBandStageY {
  return asMilestoneBandStageY(centerY - diamondSize / 2);
}