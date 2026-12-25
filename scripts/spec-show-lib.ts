export type FeatureSection = {
  id: string;
  title: string;
  heading: string;
  body: string;
};

export type ExtractFeatureSectionsResult =
  | { ok: true; sections: FeatureSection[] }
  | { ok: false; reason: string };

function isFeatureHeadingLine(line: string, featureId: string): boolean {
  const prefix = "### ";
  if (!line.startsWith(prefix)) {
    return false;
  }
  const rest = line.slice(prefix.length);
  if (!rest.startsWith(featureId)) {
    return false;
  }
  const afterId = rest.slice(featureId.length);
  return afterId.length === 0 || afterId.startsWith(" ");
}

function isSectionBoundary(line: string): boolean {
  return line.startsWith("### ") || line.startsWith("## ");
}

function trimTrailingEmptyLines(text: string): string {
  const lines = text.split("\n");
  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines.join("\n");
}

function parseHeading(line: string, featureId: string): { title: string; heading: string } {
  const heading = line;
  const rest = line.slice("### ".length + featureId.length);
  const title = rest.startsWith(" ") ? rest.slice(1) : "";
  return { title, heading };
}

/**
 * external-spec.md の全文から、機能 ID に一致する `###` 節を切り出す。
 */
export function extractFeatureSections(
  markdown: string,
  featureId: string,
): ExtractFeatureSectionsResult {
  if (!featureId) {
    return { ok: false, reason: "機能 ID が空です。" };
  }

  const lines = markdown.split("\n");
  const sections: FeatureSection[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!isFeatureHeadingLine(line, featureId)) {
      continue;
    }

    let end = lines.length;
    for (let j = i + 1; j < lines.length; j++) {
      if (isSectionBoundary(lines[j]!)) {
        end = j;
        break;
      }
    }

    const body = trimTrailingEmptyLines(lines.slice(i, end).join("\n"));
    const { title, heading } = parseHeading(line, featureId);
    sections.push({ id: featureId, title, heading, body });
  }

  if (sections.length === 0) {
    return {
      ok: false,
      reason: `機能 ID ${featureId} に一致する ### 見出しがありません。`,
    };
  }

  return { ok: true, sections };
}