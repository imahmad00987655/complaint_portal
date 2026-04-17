const WORK_START_HOUR = 9;
const WORK_START_MINUTE = 15; // 9:15 AM
const WORK_END_HOUR = 17;
const WORK_END_MINUTE = 30; // 5:30 PM
const WORKDAY_MINUTES = 8 * 60; // 8 working hours

const isWeekend = (date: Date) => {
  const day = date.getDay();
  return day === 0 || day === 6;
};

const clone = (date: Date) => new Date(date.getTime());

const setToWorkStart = (date: Date) => {
  date.setHours(WORK_START_HOUR, WORK_START_MINUTE, 0, 0);
  return date;
};

const minutesSinceMidnight = (date: Date) =>
  date.getHours() * 60 + date.getMinutes();

const moveToNextWorkdayStart = (date: Date) => {
  const next = clone(date);
  next.setDate(next.getDate() + 1);
  setToWorkStart(next);
  while (isWeekend(next)) {
    next.setDate(next.getDate() + 1);
  }
  return next;
};

const normalizeToWorkingWindow = (date: Date) => {
  let normalized = clone(date);
  if (isWeekend(normalized)) {
    normalized = moveToNextWorkdayStart(normalized);
    return normalized;
  }

  const currentMinutes = minutesSinceMidnight(normalized);
  const workStartMinutes = WORK_START_HOUR * 60 + WORK_START_MINUTE;
  const workEndMinutes = WORK_END_HOUR * 60 + WORK_END_MINUTE;

  if (currentMinutes < workStartMinutes) {
    setToWorkStart(normalized);
  } else if (currentMinutes >= workEndMinutes) {
    normalized = moveToNextWorkdayStart(normalized);
  }

  return normalized;
};

const formatDateForInput = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatTimeForInput = (date: Date) => {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

export const calculateAutoTimeline = (fromDate: Date = new Date()) => {
  let cursor = normalizeToWorkingWindow(fromDate);
  let minutesRemaining = WORKDAY_MINUTES;

  while (minutesRemaining > 0) {
    cursor = normalizeToWorkingWindow(cursor);

    const workEndMinutes = WORK_END_HOUR * 60 + WORK_END_MINUTE;
    const currentMinutes = minutesSinceMidnight(cursor);
    const minutesLeftToday = workEndMinutes - currentMinutes;

    if (minutesRemaining <= minutesLeftToday) {
      cursor = new Date(cursor.getTime() + minutesRemaining * 60 * 1000);
      minutesRemaining = 0;
    } else {
      minutesRemaining -= minutesLeftToday;
      cursor = moveToNextWorkdayStart(cursor);
    }
  }

  return {
    date: formatDateForInput(cursor),
    time: formatTimeForInput(cursor),
    deadline: cursor,
  };
};

/**
 * Convert manual timeline days to hours and calculate timeline
 * @param days Number of days
 * @param fromDate Starting date (defaults to now)
 * @returns Timeline object with date and time
 */
export const calculateManualTimeline = (days: number, fromDate: Date = new Date()) => {
  const hours = days * 8; // 8 working hours per day
  const minutes = hours * 60;
  
  let cursor = normalizeToWorkingWindow(fromDate);
  let minutesRemaining = minutes;

  while (minutesRemaining > 0) {
    cursor = normalizeToWorkingWindow(cursor);

    const workEndMinutes = WORK_END_HOUR * 60 + WORK_END_MINUTE;
    const currentMinutes = minutesSinceMidnight(cursor);
    const minutesLeftToday = workEndMinutes - currentMinutes;

    if (minutesRemaining <= minutesLeftToday) {
      cursor = new Date(cursor.getTime() + minutesRemaining * 60 * 1000);
      minutesRemaining = 0;
    } else {
      minutesRemaining -= minutesLeftToday;
      cursor = moveToNextWorkdayStart(cursor);
    }
  }

  return {
    date: formatDateForInput(cursor),
    time: formatTimeForInput(cursor),
    deadline: cursor,
  };
};

/**
 * Format time to AM/PM format in Pakistan Standard Time
 * @param timeString Time string in HH:MM or HH:MM:SS format, or already in AM/PM format
 * @returns Formatted time string (e.g., "09:15 AM")
 */
export const formatTimeAMPM = (timeString: string | null): string => {
  if (!timeString || timeString === "N/A" || timeString === "null" || timeString === "NULL" || timeString === "0.0.0") {
    return "N/A";
  }
  
  // If already in AM/PM format, return as is (but clean it up)
  if (timeString.includes("AM") || timeString.includes("PM")) {
    // Clean up the format
    const match = timeString.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)/i);
    if (match) {
      const hours = parseInt(match[1]);
      const minutes = match[2];
      const period = match[3].toUpperCase();
      return `${hours}:${minutes} ${period}`;
    }
    return timeString; // Return as is if we can't parse
  }
  
  // Parse 24-hour format
  try {
    const timeParts = timeString.split(":");
    if (timeParts.length < 2) {
      return "N/A";
    }
    
    const hours = parseInt(timeParts[0]);
    const minutes = parseInt(timeParts[1]) || 0;
    
    if (isNaN(hours) || isNaN(minutes)) {
      return "N/A";
    }
    
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    const displayMinutes = String(minutes).padStart(2, "0");
    
    return `${displayHours}:${displayMinutes} ${period}`;
  } catch (error) {
    console.error("Error formatting time:", error, timeString);
    return "N/A";
  }
};

/**
 * Format date and time to Pakistan Standard Time with AM/PM
 * @param dateString Date string in YYYY-MM-DD format
 * @param timeString Time string in HH:MM format
 * @returns Formatted datetime string
 */
export const formatDateTimeAMPM = (dateString: string | null, timeString: string | null): string => {
  if (!dateString || !timeString) return "N/A";
  
  try {
    const [year, month, day] = dateString.split("-").map(Number);
    const [hours, minutes] = timeString.split(":").map(Number);
    
    const date = new Date(year, month - 1, day, hours, minutes);
    
    // Format date
    const formattedDate = `${day}/${month}/${year}`;
    
    // Format time
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    const displayMinutes = String(minutes).padStart(2, "0");
    const formattedTime = `${displayHours}:${displayMinutes} ${period}`;
    
    return `${formattedDate} ${formattedTime}`;
  } catch (error) {
    return "N/A";
  }
};
