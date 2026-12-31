export type ScheduleFieldType = "text" | "number" | "date" | "choice";

export type ScheduleFieldDef = {
  key: string;
  name: string;
  type: ScheduleFieldType;
  meaning?: string;
  instruction?: string;
  required?: true;
  default?: string | number;
  percent?: true;
  choices?: string[];
};
