/**
 * "Add to calendar" for appointments.
 * - iPhone, iPad and Mac (any browser): an .ics file, which opens in Apple Calendar
 * - Windows, Android and others: Google Calendar in a new tab
 */

/** iPhone, iPad (iPadOS reports itself as a Mac with touch) or Mac */
export const isAppleDevice = () => {
  const ua = navigator.userAgent || "";
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  return /iPhone|iPad|iPod|Macintosh|Mac OS X/i.test(ua) || /^Mac/i.test(platform);
};

const isIOSDevice = () =>
  /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// 20261130T103000Z
const icsDate = (date) => date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

// Text in .ics files must escape \ ; , and new lines
const icsText = (value) =>
  String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

/** Builds the .ics file for one event */
export const buildIcs = ({ title, start, end, details, location }) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FashionTally//Appointments//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@fashiontally.com`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(title)}`,
    `DESCRIPTION:${icsText(details)}`,
    location ? `LOCATION:${icsText(location)}` : null,
    // Reminder 1 hour before
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");

export const googleCalendarUrl = ({ title, start, end, details, location }) =>
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}` +
  `&dates=${icsDate(start)}/${icsDate(end)}&details=${encodeURIComponent(details)}` +
  `&location=${encodeURIComponent(location || "")}`;

/**
 * Adds the event to the right calendar for this device.
 * Must be called straight from a tap/click (browsers block it otherwise).
 */
export const addToCalendar = (event) => {
  if (!isAppleDevice()) {
    window.open(googleCalendarUrl(event), "_blank");
    return "google";
  }
  const ics = buildIcs(event);
  if (isIOSDevice()) {
    // iPhone/iPad: opening the calendar data shows Apple Calendar's "Add to Calendar"
    window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
  } else {
    // Mac: download the .ics file; opening it adds the event in Apple Calendar
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "fashiontally-appointment.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return "apple";
};
