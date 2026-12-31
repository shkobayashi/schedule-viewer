const TEXT_INPUT_TYPES = new Set([
  "",
  "text",
  "search",
  "url",
  "tel",
  "password",
  "email",
  "number",
  "date",
  "datetime-local",
  "time",
  "month",
  "week",
]);

function targetElement(target: EventTarget | null): Element | null {
  if (target == null) return null;
  if (target instanceof Text) return target.parentElement;
  if (target instanceof Element) return target;
  return null;
}

export function isTextEntryElement(target: EventTarget | null): boolean {
  const element = targetElement(target);
  if (element == null) return false;

  const entry = element.closest("textarea, input, [contenteditable]");
  if (entry == null) return false;

  if (entry instanceof HTMLTextAreaElement) return true;

  if (entry instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(entry.type);
  }

  if (!entry.hasAttribute("contenteditable")) return false;
  const value = entry.getAttribute("contenteditable");
  return value === "" || value === "true";
}