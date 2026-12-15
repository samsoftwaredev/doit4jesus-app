export type DateTimeFieldProps = {
  label: string;
  /** "YYYY-MM-DD" for a date, "HH:MM" (24-hour) for a time, or "" when unset. */
  value: string;
  onChange: (value: string) => void;
  mode: "date" | "time";
  /** Shows a button that empties the field again. */
  optional?: boolean;
};
