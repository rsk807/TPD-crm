export interface TimezoneOption {
  value: string;
  label: string;
  offset: string;
  city: string;
}

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { value: "Asia/Kolkata", label: "India Standard Time (IST)", offset: "UTC +05:30", city: "New Delhi / Kolkata" },
  { value: "Asia/Dubai", label: "Gulf Standard Time (GST)", offset: "UTC +04:00", city: "Dubai" },
  { value: "Asia/Singapore", label: "Singapore Standard Time (SGT)", offset: "UTC +08:00", city: "Singapore" },
  { value: "Europe/London", label: "Greenwich Mean / British Summer Time (GMT/BST)", offset: "UTC +00:00 / +01:00", city: "London" },
  { value: "America/New_York", label: "Eastern Time (ET)", offset: "UTC -05:00 / -04:00", city: "New York" },
  { value: "America/Los_Angeles", label: "Pacific Time (PT)", offset: "UTC -08:00 / -07:00", city: "Los Angeles" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)", offset: "UTC +00:00", city: "UTC" }
];

export const DEFAULT_TIMEZONE = "Asia/Kolkata";
