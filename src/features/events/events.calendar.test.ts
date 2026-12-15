import { toCalendarFile } from "./events.calendar.web";
import { fromPickerDate, toPickerDate } from "./events.format";

describe("calendar file", () => {
  it("carries the date and a reminder one day before", () => {
    const file = toCalendarFile(
      {
        end: new Date("2027-03-09T21:00:00Z"),
        location: "Hall, 1 Main St",
        notes: "Bring a friend;\nand food",
        start: new Date("2027-03-09T19:00:00Z"),
        title: "Retreat",
      },
      new Date("2027-01-01T00:00:00Z"),
    );
    expect(file).toContain("DTSTART:20270309T190000Z");
    expect(file).toContain("TRIGGER:-PT1440M");
    expect(file).toContain("LOCATION:Hall\\, 1 Main St");
    expect(file).toContain("DESCRIPTION:Bring a friend\\;\\nand food");
  });
});

describe("picker values", () => {
  it("round-trips dates and times without a time zone shift", () => {
    expect(fromPickerDate(toPickerDate("2027-03-14", "date"), "date")).toBe("2027-03-14");
    expect(fromPickerDate(toPickerDate("18:05", "time"), "time")).toBe("18:05");
  });
});
