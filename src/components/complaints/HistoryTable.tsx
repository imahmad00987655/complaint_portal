"use client";

import { useMemo, memo, useEffect } from "react";
import { useCountdown } from "@/hooks/useCountdown";
import { CommentHistoryItem } from "@/types/complaint";
import { formatTimeAMPM } from "@/lib/business-time";

interface HistoryTableProps {
  complaintId: string;
  history: CommentHistoryItem[];
}

const SPECIAL_CUSTOMER_GUIDED =
  "Customer is guided to wait as per already added timelines";

const normalizeComment = (entry: CommentHistoryItem) =>
  entry.comment?.trim().toLowerCase() ?? "";

const isCustomerGuidedComment = (entry: CommentHistoryItem) =>
  entry.comment === SPECIAL_CUSTOMER_GUIDED;

const isTimelineGivenComment = (entry: CommentHistoryItem) =>
  normalizeComment(entry).startsWith("done, timeline given");

const isPlainDoneComment = (entry: CommentHistoryItem) => {
  const normalized = normalizeComment(entry);
  if (isTimelineGivenComment(entry)) return false;
  return (
    normalized === "done" ||
    normalized.startsWith("done (") ||
    normalized === "done." ||
    normalized === "done!"
  );
};

const hasTimeline = (entry: CommentHistoryItem) =>
  Boolean(entry.timeline_date && entry.timeline_time);

// Check if Rizwan (Manager) is tagged in a comment
const hasRizwanTagged = (entry: CommentHistoryItem): boolean => {
  if (!entry.tagged_to) return false;
  const taggedList = entry.tagged_to.split(",").map((t: string) => t.trim());
  return taggedList.some((tag: string) => 
    tag.toLowerCase() === "rizwan (manager)" || tag === "Rizwan (Manager)"
  );
};

const findActiveTimerIndex = (history: CommentHistoryItem[]) => {
  // History is ordered DESC (newest first), so we want the FIRST entry (index 0) with a timeline
  // This will be the most recent comment with a timeline
  // IMPORTANT: If there's ANY newer comment (even "Done"), previous comments are NOT active
  for (let index = 0; index < history.length; index += 1) {
    const entry = history[index];
    
    // If this is a "Done" comment, no comment after it can be active
    if (isPlainDoneComment(entry)) {
      return -1; // No active timer after "Done" comment
    }
    
    // Check if this comment should be active (has timeline, not special)
    if (
      !isCustomerGuidedComment(entry) &&
      !isPlainDoneComment(entry) &&
      hasTimeline(entry)
    ) {
      // Check if countdown is frozen - if frozen, it's not active
      // (frozen means a newer comment was added)
      if (entry.countdown_seconds !== null && entry.countdown_seconds !== undefined) {
        // Countdown is frozen, so this is not active
        continue;
      }
      return index;
    }
  }
  return -1;
};

function HistoryTableComponent({ complaintId, history }: HistoryTableProps) {
  // Debug: Log history data to see what we're receiving
  useEffect(() => {
    if (history && history.length > 0) {
      console.log('HistoryTable received history data for complaint:', complaintId);
      history.forEach((entry, idx) => {
        console.log(`Entry ${idx + 1}:`, {
          id: entry.id,
          comment: entry.comment?.substring(0, 50),
          timeline_date: entry.timeline_date,
          timeline_time: entry.timeline_time,
          countdown_seconds: entry.countdown_seconds,
          timeline_date_type: typeof entry.timeline_date,
          timeline_time_type: typeof entry.timeline_time,
          timeline_date_value: entry.timeline_date,
          timeline_time_value: entry.timeline_time,
          timeline_date_string: String(entry.timeline_date || 'null'),
          timeline_time_string: String(entry.timeline_time || 'null'),
        });
      });
    }
  }, [history, complaintId]);

  const latestEntryIndex = useMemo(() => findActiveTimerIndex(history), [history]);

  return (
    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 shadow-xl rounded-2xl p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Previous Interactions
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Track every touchpoint and timeline commitment for this complaint.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800/70 dark:text-slate-200 dark:border-slate-700/80">
          {history.length} record{history.length === 1 ? "" : "s"}
        </span>
      </div>

      {!history || history.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700/70 bg-slate-800/40 py-10 text-center space-y-2">
          <p className="text-slate-300 font-medium">
            No previous interactions found
          </p>
          <p className="text-slate-500 text-xs">
            Comments and updates will appear here once they are added.
          </p>
        </div>
      ) : (
        <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
          {history.map((entry, index) => (
            <HistoryEntry
              key={`${complaintId}-history-${index}`}
              entry={entry}
              index={index}
              isActive={index === latestEntryIndex}
              complaintId={complaintId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function HistoryEntry({
  entry,
  index,
  isActive,
  complaintId,
}: {
  entry: CommentHistoryItem;
  index: number;
  isActive: boolean;
  complaintId: string;
}) {
  const specialComment = isCustomerGuidedComment(entry);
  const timelineGivenComment = isTimelineGivenComment(entry);
  const doneComment = isPlainDoneComment(entry);
  const hasValidTimeline = hasTimeline(entry);
  const rizwanTagged = hasRizwanTagged(entry);

  // Check if countdown is frozen (has countdown_seconds in database)
  // If frozen, don't run live countdown - use frozen value instead
  // IMPORTANT: If countdown_seconds is set, it means countdown was frozen by a newer comment
  // (either a new timeline comment or a "Done" comment), so NEVER run live countdown
  const isCountdownFrozen = entry.countdown_seconds !== null && entry.countdown_seconds !== undefined;
  
  // Only run live countdown if:
  // 1. Comment is active (latest with timeline)
  // 2. Has valid timeline
  // 3. Not a special comment
  // 4. Not a plain "Done" comment (unless it's "Done, timeline given")
  // 5. Countdown is NOT frozen (most important - if frozen, never run live)
  const shouldRunLiveCountdown = isActive &&
    hasValidTimeline &&
    !specialComment &&
    (!doneComment || timelineGivenComment) &&
    !isCountdownFrozen; // CRITICAL: Never run live if frozen
  
  const countdown = useCountdown(
    shouldRunLiveCountdown ? entry.timeline_date : null,
    shouldRunLiveCountdown ? entry.timeline_time : null,
    undefined, // No action on timer expire
    {
      commentId: entry.id,
      updateInterval: 60,
    }
  );

  // Helper function to format countdown from seconds
  const formatCountdownFromSeconds = (totalSeconds: number | null | undefined): string => {
    if (!totalSeconds || totalSeconds <= 0) {
      return "Expired";
    }
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  const getTimerDisplay = () => {
    if (specialComment) {
      return (
        <span className="text-green-400 font-semibold uppercase tracking-wide">
          Completed
        </span>
      );
    }

    if (doneComment && !hasValidTimeline) {
      return (
        <span className="text-green-400 font-semibold uppercase tracking-wide">
          Completed
        </span>
      );
    }

    if (!hasValidTimeline) {
      return (
        <span className="text-green-400 font-semibold uppercase tracking-wide">
          Completed
        </span>
      );
    }

    // Use database countdown_seconds if available
    const dbCountdown = entry.countdown_seconds;
    const hasDbCountdown = dbCountdown !== null && dbCountdown !== undefined && dbCountdown > 0;
    
    // If countdown_seconds is set in database, it means this countdown was frozen
    // (either by a newer comment with timeline or a "Done" comment)
    // ALWAYS use frozen value if available, regardless of isActive status
    const isFrozen = dbCountdown !== null && dbCountdown !== undefined;

    // PRIORITY 1: If frozen (countdown_seconds set), ALWAYS use frozen value (never live)
    if (isFrozen) {
      if (hasDbCountdown) {
        const formatted = formatCountdownFromSeconds(dbCountdown);
        if (dbCountdown <= 0) {
          return <span className="text-red-400 font-semibold">Expired</span>;
        }
        return (
          <span className="text-green-400 font-mono font-semibold">
            {formatted}
          </span>
        );
      } else {
        // Frozen but countdown is 0 or negative
        return <span className="text-red-400 font-semibold">Expired</span>;
      }
    }

    // PRIORITY 2: If active and NOT frozen, use live countdown
    if (isActive && !isFrozen) {
      if (countdown.isExpired) {
        return <span className="text-red-400 font-semibold">Expired</span>;
      }
      const hours = String(countdown.hours).padStart(2, "0");
      const minutes = String(countdown.minutes).padStart(2, "0");
      const seconds = String(countdown.seconds).padStart(2, "0");
      return (
        <span className="text-green-400 font-mono font-semibold">
          {hours}:{minutes}:{seconds}
        </span>
      );
    }

    // If not active but has database countdown, show it
    if (hasDbCountdown) {
      const formatted = formatCountdownFromSeconds(dbCountdown);
      if (dbCountdown <= 0) {
        return <span className="text-red-400 font-semibold">Expired</span>;
      }
      return (
        <span className="text-green-400 font-mono font-semibold">
          {formatted}
        </span>
      );
    }

    // If countdown hook has data (even if not active), show it
    if (countdown.hours > 0 || countdown.minutes > 0 || countdown.seconds > 0) {
    if (countdown.isExpired) {
      return <span className="text-red-400 font-semibold">Expired</span>;
    }
    const hours = String(countdown.hours).padStart(2, "0");
    const minutes = String(countdown.minutes).padStart(2, "0");
    const seconds = String(countdown.seconds).padStart(2, "0");
    return (
      <span className="text-green-400 font-mono font-semibold">
        {hours}:{minutes}:{seconds}
        </span>
      );
    }

    // Check if expired
    if (countdown.isExpired || (dbCountdown != null && dbCountdown <= 0)) {
      return <span className="text-red-400 font-semibold">Expired</span>;
    }

    // Default: show inactive only if really no timeline data
    return (
      <span className="text-slate-400 font-semibold uppercase tracking-wide">
        Inactive
      </span>
    );
  };

  return (
    <div
      className={`rounded-2xl border ${
        isActive
          ? "border-purple-500/60 bg-purple-50 dark:bg-purple-500/10 shadow-purple-500/20 shadow-lg"
          : rizwanTagged
          ? "border-orange-500/60 bg-orange-50 dark:bg-orange-500/10 shadow-orange-500/20 shadow-md"
          : "border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60"
      } p-5 transition-colors`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Interaction #{index + 1}
            </p>
            {rizwanTagged && (
              <span className="px-2 py-0.5 text-xs font-semibold bg-orange-500 text-white rounded-md shadow-sm">
                Manager Tagged
              </span>
            )}
          </div>
          <p className="text-sm md:text-base font-semibold text-slate-900 dark:text-white mt-1">
            {entry.comment || "N/A"}
          </p>
        </div>
        <div className="rounded-full bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/70 px-4 py-1 text-xs font-semibold">
          {getTimerDisplay()}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 text-xs text-slate-700 dark:text-slate-300">
        <HistoryInfo 
          label="Timestamp" 
          value={formatTimestampDisplay(entry.timestamp)} 
        />
        <HistoryInfo label="Agent" value={entry.agent_name || "N/A"} />
        <HistoryInfo label="Tagged To" value={entry.tagged_to || "N/A"} />
        <HistoryInfo 
          label="Timeline Date" 
          value={
            entry.timeline_date && 
            String(entry.timeline_date).trim() !== "" &&
            entry.timeline_date !== "0.0.0" && 
            entry.timeline_date !== "null" && 
            entry.timeline_date !== "NULL"
              ? formatTimelineDate(entry.timeline_date) 
              : "N/A"
          } 
        />
        <HistoryInfo 
          label="Timeline Time" 
          value={
            entry.timeline_time && 
            String(entry.timeline_time).trim() !== "" &&
            entry.timeline_time !== "0.0.0" &&
            entry.timeline_time !== "null" &&
            entry.timeline_time !== "NULL"
              ? formatTimeAMPM(entry.timeline_time) 
              : "N/A"
          } 
        />
        <HistoryInfo 
          label="Timer Countdown" 
          value={
            entry.countdown_seconds !== null && entry.countdown_seconds !== undefined && entry.countdown_seconds > 0
              ? formatCountdownFromSeconds(entry.countdown_seconds)
              : (countdown.hours > 0 || countdown.minutes > 0 || countdown.seconds > 0)
                ? `${String(countdown.hours).padStart(2, "0")}:${String(countdown.minutes).padStart(2, "0")}:${String(countdown.seconds).padStart(2, "0")}`
                : countdown.isExpired
                  ? "Expired"
              : "N/A"
          } 
        />
      </div>
    </div>
  );
}

/**
 * Format timeline date to readable format: "Dec 04, 2025" or "2025-12-04"
 */
const formatTimelineDate = (dateString: string | null | undefined): string => {
  if (!dateString || dateString === "N/A" || dateString === "null" || dateString === "NULL" || dateString === "0.0.0") {
    return "N/A";
  }
  
  try {
    // Convert to string first
    const dateStr = String(dateString).trim();
    
    // Extract date part if it's an ISO string
    let datePart = dateStr;
    if (dateStr.includes("T")) {
      datePart = dateStr.split("T")[0];
    } else if (dateStr.includes(" ")) {
      datePart = dateStr.split(" ")[0];
    }
    
    // Parse and format
    if (datePart.match(/^\d{4}-\d{2}-\d{2}$/)) {
      const [year, month, day] = datePart.split("-").map(Number);
      if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
        const date = new Date(year, month - 1, day);
        if (!isNaN(date.getTime())) {
          const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          return `${monthNames[month - 1]} ${day}, ${year}`;
        }
      }
    }
    
    return datePart; // Return as is if format is unexpected
  } catch (error) {
    console.error("Error formatting timeline date:", error, dateString);
    return String(dateString); // Return original as string if parsing fails
  }
};

/**
 * Format timestamp to clean format: "Sun Nov 09 2025 03:31:40 PM"
 * Removes GMT timezone information and redundant date/time parts
 */
const formatTimestampDisplay = (timestamp: string | null | undefined): string => {
  if (!timestamp || timestamp === "N/A") return "N/A";
  
  try {
    // If timestamp contains GMT or timezone info, extract and reformat
    if (timestamp.includes("GMT") || timestamp.includes("Pakistan Standard Time")) {
      // Pattern: "Sun Nov 09 2025 00:00:00 GMT+0500 (Pakistan Standard Time) 03:31:40 PM"
      // We want: "Sun Nov 09 2025 03:31:40 PM"
      
      // Extract the date part (before GMT)
      // Format: "Sun Nov 09 2025"
      const dateMatch = timestamp.match(/(Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{2})\s+(\d{4})/);
      
      // Extract the time part (after timezone info)
      // Look for time pattern like "03:31:40 PM" at the end
      const timeMatch = timestamp.match(/(\d{1,2}):(\d{2}):(\d{2})\s+(AM|PM)/i);
      
      if (dateMatch && timeMatch) {
        // We have both date and time parts
        const dayName = dateMatch[1];
        const monthName = dateMatch[2];
        const day = dateMatch[3];
        const year = dateMatch[4];
        const hours = timeMatch[1].padStart(2, "0");
        const minutes = timeMatch[2];
        const seconds = timeMatch[3];
        const period = timeMatch[4].toUpperCase();
        const timePart = `${hours}:${minutes}:${seconds} ${period}`;
        
        return `${dayName} ${monthName} ${day} ${year} ${timePart}`;
      }
      
      // Fallback: Try to parse as Date
      const dateObj = new Date(timestamp);
      if (!isNaN(dateObj.getTime())) {
        const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const dayName = dayNames[dateObj.getDay()];
        
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const monthName = monthNames[dateObj.getMonth()];
        
        const day = String(dateObj.getDate()).padStart(2, "0");
        const year = dateObj.getFullYear();
        
        const hours = dateObj.getHours();
        const minutes = dateObj.getMinutes();
        const seconds = dateObj.getSeconds();
        const period = hours >= 12 ? "PM" : "AM";
        const displayHours = hours % 12 || 12;
        const formattedTime = `${String(displayHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} ${period}`;
        
        return `${dayName} ${monthName} ${day} ${year} ${formattedTime}`;
      }
    }
    
    // If already in clean format, return as is
    // But remove any GMT/timezone info if present
    return timestamp.replace(/GMT[+-]\d+\s*\([^)]+\)\s*/gi, "").trim();
  } catch (error) {
    // If parsing fails, try to clean up the string
    return timestamp.replace(/GMT[+-]\d+\s*\([^)]+\)\s*/gi, "").trim();
  }
};

function HistoryInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
        {value}
      </p>
    </div>
  );
}

export const HistoryTable = memo(HistoryTableComponent);

