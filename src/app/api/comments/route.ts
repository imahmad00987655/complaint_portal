import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db-mysql";
import { calculateAutoTimeline } from "@/lib/business-time";

// Helper function to aggressively sanitize timeline values
function sanitizeTimelineValue(value: any): string | null {
  // If null or undefined, return null
  if (value === null || value === undefined) {
    return null;
  }
  
  // Convert to string and trim
  const strValue = String(value).trim();
  
  // Check for invalid values
  if (strValue === "" || 
      strValue === "0.0.0" || 
      strValue === "0" ||
      strValue === "null" ||
      strValue === "undefined" ||
      strValue === "NULL" ||
      strValue === "UNDEFINED" ||
      strValue.toLowerCase() === "null" ||
      strValue.toLowerCase() === "undefined") {
    return null;
  }
  
  return strValue;
}

export async function POST(request: NextRequest) {
  let requestBody: any = null;
  try {
    requestBody = await request.json();
    const {
      complaint_id,
      comment,
      commentType,
      agentName,
      taggedTo,
      timelineDate,
      timelineTime,
      expirePrevious = true,
    } = requestBody;

    // Log incoming values for debugging
    console.log('Received request body:', {
      complaint_id,
      comment,
      commentType,
      agentName,
      taggedTo,
      timelineDate,
      timelineTime,
      timelineDateType: typeof timelineDate,
      timelineTimeType: typeof timelineTime,
    });

    if (!complaint_id || !comment || !commentType || !agentName) {
      return NextResponse.json(
        { status: "error", message: "Missing required parameters" },
        { status: 400 }
      );
    }

    // Immediate validation: Convert "0.0.0" or empty strings to null right away
    let sanitizedTimelineDate = sanitizeTimelineValue(timelineDate);
    let sanitizedTimelineTime = sanitizeTimelineValue(timelineTime);
    
    console.log('After initial sanitization:', {
      sanitizedTimelineDate,
      sanitizedTimelineTime,
    });

    // Get current date/time in Pakistan Standard Time (Asia/Karachi)
    const now = new Date();
    const pakistanTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
    const currentDate = pakistanTime.toISOString().split("T")[0];
    
    // Format time in AM/PM format
    const hours = pakistanTime.getHours();
    const minutes = pakistanTime.getMinutes();
    const seconds = pakistanTime.getSeconds();
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    const currentTime = `${String(displayHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} ${period}`;

    // Helper function to check if comment is "Done"
    const isDoneComment = (commentText: string, commentTypeValue?: string): boolean => {
      if (!commentText) return false;
      const normalized = commentText.trim().toLowerCase();
      // Strict check: only treat as Done when:
      // - commentType is "5" (Done), OR
      // - text exactly "done", "done.", "done!", or starts with "done ("
      // DO NOT treat phrases like "inspection not done" as Done.
      const isDoneType = commentTypeValue === "5";
      return (
        isDoneType ||
        normalized === "done" ||
        normalized.startsWith("done (") ||
        normalized === "done." ||
        normalized === "done!"
      );
    };

    // Check if this is a "Done" comment - if yes, skip Rizwan tagging and timeline
    const isDone = isDoneComment(comment, commentType);

    // Check comment count (existing interactions, excluding Auto)
    const [countResult] = await pool.execute(
      "SELECT COUNT(*) as count FROM comments WHERE complaint_id = ? AND comment_type != 'Auto'",
      [complaint_id]
    );
    const count = (countResult as any)[0].count as number;

    let finalTaggedTo = taggedTo || "";
    const rizwanTag = "Rizwan (Manager)";

    // Special escalation type: "Replacement issue at dealer end"
    // comments_types table mein is ka id 13 hai.
    const isReplacementIssueDealerEnd =
      commentType === "13" ||
      comment?.trim().toLowerCase() === "replacement issue at dealer end";

    // Rule:
    // - Normal case: Interaction 3 se onward (count >= 2) aur comment "Done" na ho,
    //   to Rizwan auto-tag hoga.
    // - PLUS: agar comment type "Replacement issue at dealer end" ho,
    //   to Rizwan hamesha auto-tag hoga (chahe interaction number kuch bhi ho),
    //   bas comment "Done" na ho.
    if (!isDone && (count >= 2 || isReplacementIssueDealerEnd)) {
      const normalizedTagged = finalTaggedTo ? finalTaggedTo.trim() : "";
      const taggedList = normalizedTagged
        .split(",")
        .map((t: string) => t.trim())
        .filter((t: string) => t.length > 0);

      const hasRizwan = taggedList.some(
        (tag: string) =>
          tag.toLowerCase() === rizwanTag.toLowerCase() || tag === rizwanTag
      );

      if (!hasRizwan) {
        if (normalizedTagged && normalizedTagged !== "") {
          finalTaggedTo = `${normalizedTagged}, ${rizwanTag}`;
        } else {
          finalTaggedTo = rizwanTag;
        }
      }
    }

    // Use timeline from frontend (already processed)
    // Convert invalid values to null to avoid database errors
    // Check for empty strings, "0.0.0", null, undefined, or invalid date formats
    let finalTimelineDate: string | null = null;
    let finalTimelineTime: string | null = null;
    
    // For "Done" comments, always set timeline to null (no timeline should run)
    if (!isDone) {
      // Validate and sanitize timeline_date (use pre-sanitized values)
      if (sanitizedTimelineDate) {
        // Double-check it's not "0.0.0" or invalid
        if (sanitizedTimelineDate === "0.0.0" || sanitizedTimelineDate === "" || sanitizedTimelineDate.trim() === "") {
          finalTimelineDate = null;
        } else {
          // Validate date format (should be YYYY-MM-DD)
          const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
          const trimmedDate = sanitizedTimelineDate.trim();
          if (dateRegex.test(trimmedDate)) {
            finalTimelineDate = trimmedDate;
          } else {
            console.warn(`Invalid timeline_date format: ${sanitizedTimelineDate}, setting to null`);
            finalTimelineDate = null;
          }
        }
      }
      
      // Validate and sanitize timeline_time (use pre-sanitized values)
      if (sanitizedTimelineTime) {
        // Double-check it's not "0.0.0" or invalid
        if (sanitizedTimelineTime === "0.0.0" || sanitizedTimelineTime === "" || sanitizedTimelineTime.trim() === "") {
          finalTimelineTime = null;
        } else {
          // Validate time format (should be HH:MM or HH:MM:SS, with or without AM/PM)
          const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?(\s?(AM|PM))?$/i;
          const trimmedTime = sanitizedTimelineTime.trim();
          if (timeRegex.test(trimmedTime)) {
            finalTimelineTime = trimmedTime;
          } else {
            console.warn(`Invalid timeline_time format: ${sanitizedTimelineTime}, setting to null`);
            finalTimelineTime = null;
          }
        }
      }
      
      // If one is null, set both to null (they should be paired)
      if (!finalTimelineDate || !finalTimelineTime) {
        finalTimelineDate = null;
        finalTimelineTime = null;
      }

      // Final safety check: Ensure we never pass "0.0.0" or invalid values to database
      // Use the helper function again for absolute certainty
      finalTimelineDate = sanitizeTimelineValue(finalTimelineDate);
      finalTimelineTime = sanitizeTimelineValue(finalTimelineTime);
      
      // If one is null after final check, set both to null
      if (!finalTimelineDate || !finalTimelineTime) {
        finalTimelineDate = null;
        finalTimelineTime = null;
      }
    } else {
      // For "Done" comments, explicitly set timeline to null
      finalTimelineDate = null;
      finalTimelineTime = null;
    }
    
    console.log('After all validation:', {
      finalTimelineDate,
      finalTimelineTime,
    });

    // Log for debugging (remove in production if needed)
    console.log('Inserting comment with timeline:', {
      timelineDate: finalTimelineDate,
      timelineTime: finalTimelineTime,
      complaint_id
    });

    // Note: isDoneComment function is now defined earlier in the code

    // ALWAYS freeze previous comments' countdowns when:
    // 1. A new comment with timeline is added, OR
    // 2. A "Done" comment is added
    // This ensures only the latest active comment's countdown is active
    // BUT DO NOT remove timeline_date and timeline_time - they must be preserved
    const shouldFreezePrevious = (sanitizedTimelineDate && sanitizedTimelineTime) || isDone;
    
    if (shouldFreezePrevious) {
        // Get ALL previous comments with timelines for this complaint
        const [previousComments] = await pool.execute(
          `SELECT id, timeline_date, timeline_time, countdown_seconds
           FROM comments 
           WHERE complaint_id = ? 
           AND timeline_date IS NOT NULL 
           AND timeline_time IS NOT NULL
           ORDER BY id DESC`,
          [complaint_id]
        );
        
        // Freeze countdown_seconds for each previous comment at the CURRENT moment
        // This preserves timeline_date and timeline_time but freezes the countdown
        for (const prevComment of previousComments as any[]) {
          if (prevComment.timeline_date && prevComment.timeline_time) {
            try {
              // Parse timeline date and time
              const [year, month, day] = String(prevComment.timeline_date).split("-").map(Number);
              let hours: number, minutes: number;
              
              // Parse time (handle both 24-hour and 12-hour formats)
              const timeStr = String(prevComment.timeline_time);
              if (timeStr.includes("AM") || timeStr.includes("PM")) {
                const timeMatch = timeStr.match(/(\d+):(\d+)/);
                if (timeMatch) {
                  let h = parseInt(timeMatch[1]);
                  minutes = parseInt(timeMatch[2]);
                  const period = timeStr.toUpperCase().includes("PM") ? "PM" : "AM";
                  if (period === "PM" && h !== 12) h += 12;
                  if (period === "AM" && h === 12) h = 0;
                  hours = h;
                } else {
                  hours = 0;
                  minutes = 0;
                }
              } else {
                const [h, m] = timeStr.split(":").map(Number);
                hours = h || 0;
                minutes = m || 0;
              }
              
              // Create deadline date
              const deadline = new Date(year, month - 1, day, hours, minutes, 0);
              const now = new Date();
              const remainingMs = deadline.getTime() - now.getTime();
              // Freeze at current remaining seconds (or 0 if expired)
              const frozenCountdown = Math.max(0, Math.floor(remainingMs / 1000));
              
              // ALWAYS update countdown_seconds to freeze it at current moment
              // This ensures old comments stop counting down when a new comment is added
              await pool.execute(
                `UPDATE comments 
                 SET countdown_seconds = ? 
                 WHERE id = ?`,
                [frozenCountdown, prevComment.id]
              );
              
              console.log(`Frozen countdown for comment ${prevComment.id}: ${frozenCountdown} seconds`);
            } catch (error) {
              console.error("Error freezing countdown for previous comment:", error);
              // If calculation fails, set to 0 to invalidate
              try {
                await pool.execute(
                  `UPDATE comments 
                   SET countdown_seconds = 0 
                   WHERE id = ?`,
                  [prevComment.id]
                );
              } catch (updateError) {
                console.error("Error setting countdown to 0:", updateError);
              }
            }
          }
        }
        
        // If it's a "Done" comment, log it
        if (isDone) {
          const previousCommentsArray = previousComments as any[];
          console.log(`Done comment detected - frozen ${previousCommentsArray.length} previous comment countdowns`);
        }
    }

    // Insert comment - handle null values properly
    // Use the sanitize function one more time for absolute certainty
    let finalDbTimelineDate = sanitizeTimelineValue(finalTimelineDate);
    let finalDbTimelineTime = sanitizeTimelineValue(finalTimelineTime);

    // ABSOLUTE FINAL CHECK - Convert to null if ANY possibility of "0.0.0"
    // Handle null first, then check as string
    if (finalDbTimelineDate === null || finalDbTimelineDate === undefined) {
      finalDbTimelineDate = null;
    } else {
      const dateStr = String(finalDbTimelineDate).trim();
      if (dateStr === "0.0.0" || 
          dateStr === "0" ||
          dateStr === "" ||
          dateStr === "null" ||
          dateStr === "undefined") {
        finalDbTimelineDate = null;
      }
    }
    
    if (finalDbTimelineTime === null || finalDbTimelineTime === undefined) {
      finalDbTimelineTime = null;
    } else {
      const timeStr = String(finalDbTimelineTime).trim();
      if (timeStr === "0.0.0" || 
          timeStr === "0" ||
          timeStr === "" ||
          timeStr === "null" ||
          timeStr === "undefined") {
        finalDbTimelineTime = null;
      }
    }

    // Log values before insert for debugging
    console.log('About to insert comment with FINAL values:', {
      complaint_id,
      comment,
      commentType,
      agentName,
      finalTaggedTo,
      finalDbTimelineDate,
      finalDbTimelineTime,
      finalDbTimelineDateType: typeof finalDbTimelineDate,
      finalDbTimelineTimeType: typeof finalDbTimelineTime,
      finalDbTimelineDateString: String(finalDbTimelineDate),
      finalDbTimelineTimeString: String(finalDbTimelineTime),
      isFinalDbTimelineDateNull: finalDbTimelineDate === null,
      isFinalDbTimelineTimeNull: finalDbTimelineTime === null,
    });

    // THROW ERROR if we somehow still have "0.0.0" - this should never happen
    if (finalDbTimelineDate !== null && (finalDbTimelineDate === "0.0.0" || String(finalDbTimelineDate).includes("0.0.0"))) {
      console.error("CRITICAL: Attempted to insert '0.0.0' for timeline_date! This should never happen!");
      console.error("Value was:", finalDbTimelineDate, "Type:", typeof finalDbTimelineDate);
      finalDbTimelineDate = null;
    }
    
    if (finalDbTimelineTime !== null && (finalDbTimelineTime === "0.0.0" || String(finalDbTimelineTime).includes("0.0.0"))) {
      console.error("CRITICAL: Attempted to insert '0.0.0' for timeline_time! This should never happen!");
      console.error("Value was:", finalDbTimelineTime, "Type:", typeof finalDbTimelineTime);
      finalDbTimelineTime = null;
    }

    // Prepare values array - ensure null is actually null, not undefined or empty string
    // Use a helper function to absolutely ensure we never pass "0.0.0"
    const prepareTimelineValue = (value: any): null => {
      if (value === null || value === undefined) return null;
      const str = String(value).trim();
      if (str === "" || str === "0.0.0" || str === "0" || str === "null" || str === "undefined") {
        return null;
      }
      // If it somehow still contains "0.0.0", return null
      if (str.includes("0.0.0")) {
        console.error("CRITICAL: Value contains '0.0.0':", value);
        return null;
      }
      return null; // Always return null for timeline if not valid date/time format
    };
    
    // For timeline_date, validate it's a proper date format, otherwise null
    let safeTimelineDate: string | null = null;
    if (finalDbTimelineDate && typeof finalDbTimelineDate === 'string') {
      const dateStr = finalDbTimelineDate.trim();
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (dateRegex.test(dateStr) && dateStr !== "0.0.0" && !dateStr.includes("0.0.0")) {
        safeTimelineDate = dateStr;
      }
    }
    
    // For timeline_time, validate it's a proper time format, otherwise null
    let safeTimelineTime: string | null = null;
    if (finalDbTimelineTime && typeof finalDbTimelineTime === 'string') {
      const timeStr = finalDbTimelineTime.trim();
      const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?(\s?(AM|PM))?$/i;
      if (timeRegex.test(timeStr) && timeStr !== "0.0.0" && !timeStr.includes("0.0.0")) {
        safeTimelineTime = timeStr;
      }
    }
    
    // If one is null, set both to null
    if (!safeTimelineDate || !safeTimelineTime) {
      safeTimelineDate = null;
      safeTimelineTime = null;
    }

    const insertValues = [
      complaint_id,
      comment,
      commentType || null,
      currentDate,
      currentTime,
      agentName,
      finalTaggedTo || null,
      safeTimelineDate,  // Guaranteed to be null or valid date string
      safeTimelineTime,  // Guaranteed to be null or valid time string
    ];

    // Final verification before insert
    console.log('Final INSERT values array:', insertValues);
    console.log('Timeline values in array:', {
      timeline_date_index_7: insertValues[7],
      timeline_time_index_8: insertValues[8],
      timeline_date_type: typeof insertValues[7],
      timeline_time_type: typeof insertValues[8],
      timeline_date_is_null: insertValues[7] === null,
      timeline_time_is_null: insertValues[8] === null,
      timeline_date_string: String(insertValues[7]),
      timeline_time_string: String(insertValues[8]),
    });

    // One more absolute check - if somehow "0.0.0" got through, force to null
    if (insertValues[7] === "0.0.0" || String(insertValues[7] || "").includes("0.0.0")) {
      console.error("EMERGENCY: Found '0.0.0' in insertValues[7]! Forcing to null.");
      insertValues[7] = null;
    }
    if (insertValues[8] === "0.0.0" || String(insertValues[8] || "").includes("0.0.0")) {
      console.error("EMERGENCY: Found '0.0.0' in insertValues[8]! Forcing to null.");
      insertValues[8] = null;
    }

    // Calculate countdown_seconds if timeline is set
    let countdownSeconds: number | null = null;
    if (safeTimelineDate && safeTimelineTime) {
      try {
        // Parse timeline date and time
        const [year, month, day] = safeTimelineDate.split("-").map(Number);
        let hours: number, minutes: number;
        
        // Parse time (handle both 24-hour and 12-hour formats)
        if (safeTimelineTime.includes("AM") || safeTimelineTime.includes("PM")) {
          const timeMatch = safeTimelineTime.match(/(\d+):(\d+)/);
          if (timeMatch) {
            let h = parseInt(timeMatch[1]);
            minutes = parseInt(timeMatch[2]);
            const period = safeTimelineTime.toUpperCase().includes("PM") ? "PM" : "AM";
            if (period === "PM" && h !== 12) h += 12;
            if (period === "AM" && h === 12) h = 0;
            hours = h;
          } else {
            hours = 0;
            minutes = 0;
          }
        } else {
          const [h, m] = safeTimelineTime.split(":").map(Number);
          hours = h || 0;
          minutes = m || 0;
        }
        
        // Create deadline date
        const deadline = new Date(year, month - 1, day, hours, minutes, 0);
        const now = new Date();
        const remainingMs = deadline.getTime() - now.getTime();
        countdownSeconds = Math.max(0, Math.floor(remainingMs / 1000));
      } catch (error) {
        console.error("Error calculating countdown:", error);
        countdownSeconds = null;
      }
    }

    // Always explicitly set timeline fields to NULL if they're null
    // This prevents database defaults from inserting "0.0.0"
    // Use conditional SQL: only include timeline columns if we have valid values
    if (safeTimelineDate === null || safeTimelineTime === null) {
      // Insert with explicit NULL for timeline fields to override any defaults
      await pool.execute(
        `INSERT INTO comments 
        (complaint_id, comment, comment_type, comment_date, comment_time, agent_name, tagged_to, timeline_date, timeline_time, countdown_seconds) 
        VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL)`,
        [
          complaint_id,
          comment,
          commentType || null,
          currentDate,
          currentTime,
          agentName,
          finalTaggedTo || null,
        ]
      );
    } else {
      // Insert with timeline fields (both are valid)
    await pool.execute(
      `INSERT INTO comments 
        (complaint_id, comment, comment_type, comment_date, comment_time, agent_name, tagged_to, timeline_date, timeline_time, countdown_seconds) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        complaint_id,
        comment,
        commentType || null,
        currentDate,
        currentTime,
        agentName,
        finalTaggedTo || null,
          safeTimelineDate,
          safeTimelineTime,
          countdownSeconds,
      ]
    );
    }

    return NextResponse.json({
      status: "success",
      message: "Comment added successfully",
    });
  } catch (error: any) {
    console.error("Error adding comment:", error);
    console.error("Error details:", {
      message: error?.message,
      stack: error?.stack,
      code: error?.code,
      sqlMessage: error?.sqlMessage,
      errno: error?.errno,
      sqlState: error?.sqlState,
    });
    
    // Log the request body for debugging
    if (requestBody) {
      console.error("Request body that caused error:", JSON.stringify(requestBody, null, 2));
    }
    
    return NextResponse.json(
      { 
        status: "error", 
        message: error?.sqlMessage || error?.message || "Error adding comment",
        errorCode: error?.code,
        sqlState: error?.sqlState,
        details: process.env.NODE_ENV === 'development' ? error?.stack : undefined
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const complaintId = searchParams.get("complaint_id");

    if (!complaintId) {
      return NextResponse.json(
        { status: "error", message: "Missing complaint_id" },
        { status: 400 }
      );
    }

    // Fetch comments
    // Note: we select raw timeline_date and handle formatting safely in JavaScript
    // This avoids MySQL errors if old rows contain invalid date strings like "0.0.0"
    const [rows] = await pool.execute(
      `SELECT 
        id,
        comment, 
        comment_date,
        comment_time,
        agent_name, 
        tagged_to, 
        timeline_date, 
        timeline_time,
        countdown_seconds
      FROM comments 
      WHERE complaint_id = ? 
      ORDER BY id DESC`,
      [complaintId]
    );

    // Helper function to format timestamp as "Sun Nov 09 2025 03:31:40 PM"
    const formatTimestamp = (dateStr: string, timeStr: string): string => {
      try {
        // Parse date and time
        const [datePart] = dateStr.split(" ");
        const [year, month, day] = datePart.split("-").map(Number);
        
        // Parse time
        let hours: number, minutes: number, seconds: number;
        
        if (timeStr.includes("AM") || timeStr.includes("PM")) {
          // Already in AM/PM format
          const timeMatch = timeStr.match(/(\d+):(\d+):(\d+)\s*(AM|PM)/i);
          if (timeMatch) {
            hours = parseInt(timeMatch[1]);
            minutes = parseInt(timeMatch[2]);
            seconds = parseInt(timeMatch[3]);
            const period = timeMatch[4].toUpperCase();
            if (period === "PM" && hours !== 12) hours += 12;
            if (period === "AM" && hours === 12) hours = 0;
          } else {
            return `${dateStr} ${timeStr}`;
          }
        } else {
          // 24-hour format
          const [h, m, s] = timeStr.split(":").map(Number);
          hours = h || 0;
          minutes = m || 0;
          seconds = s || 0;
        }
        
        // Create date object in Pakistan timezone
        const date = new Date(year, month - 1, day, hours, minutes, seconds);
        
        // Format day name (Sun, Mon, etc.)
        const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const dayName = dayNames[date.getDay()];
        
        // Format month name (Nov, Dec, etc.)
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const monthName = monthNames[month - 1];
        
        // Format time in 12-hour AM/PM
        const period = hours >= 12 ? "PM" : "AM";
        const displayHours = hours % 12 || 12;
        const formattedTime = `${String(displayHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} ${period}`;
        
        // Format: "Sun Nov 09 2025 03:31:40 PM"
        return `${dayName} ${monthName} ${String(day).padStart(2, "0")} ${year} ${formattedTime}`;
      } catch (e) {
        return `${dateStr} ${timeStr}`;
      }
    };

    // Process rows to format times in AM/PM (Pakistan Standard Time)
    const processedRows = (rows as any[]).map((row) => {
      // Format comment timestamp
      let formattedTimestamp = "N/A";
      if (row.comment_date && row.comment_time) {
        formattedTimestamp = formatTimestamp(row.comment_date, row.comment_time);
      }

      // Format timeline time - handle various formats
      // Always preserve the original value if it's valid
      let formattedTimelineTime = row.timeline_time;
      
      // Check if timeline_time exists and is valid
      if (row.timeline_time !== null && row.timeline_time !== undefined) {
        try {
          // Convert to string first
          const timeStr = String(row.timeline_time).trim();
          
          // Skip if it's an invalid marker
          if (timeStr === "" || timeStr === "0.0.0" || timeStr.toLowerCase() === "null" || timeStr.toLowerCase() === "undefined") {
            formattedTimelineTime = null;
          } else {
            // If already in AM/PM format, use as is (but clean it)
            if (timeStr.includes("AM") || timeStr.includes("PM")) {
              // Clean up the format
              const match = timeStr.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)/i);
              if (match) {
                const hours = parseInt(match[1]);
                const minutes = match[2];
                const period = match[3].toUpperCase();
                formattedTimelineTime = `${hours}:${minutes} ${period}`;
              } else {
                formattedTimelineTime = timeStr; // Keep original if can't parse
              }
            } else {
              // Parse 24-hour format (HH:MM or HH:MM:SS)
              const timeParts = timeStr.split(":");
              if (timeParts.length >= 2) {
                const hours = parseInt(timeParts[0]);
                const minutes = parseInt(timeParts[1]);
                if (!isNaN(hours) && !isNaN(minutes) && hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
          const period = hours >= 12 ? "PM" : "AM";
          const displayHours = hours % 12 || 12;
          formattedTimelineTime = `${String(displayHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
                } else {
                  formattedTimelineTime = timeStr; // Keep original if parsing fails
                }
              } else {
                formattedTimelineTime = timeStr; // Keep original if format is unexpected
              }
            }
          }
        } catch (e) {
          console.error("Error formatting timeline_time:", e, row.timeline_time);
          // On error, try to preserve original
          formattedTimelineTime = String(row.timeline_time); // Keep original as string if parsing fails
        }
      } else {
        formattedTimelineTime = null;
      }

      // Format timeline date - ensure it's in YYYY-MM-DD format
      // MySQL DATE columns can come as Date objects, strings, or null
      let formattedTimelineDate = null;
      
      // Check if timeline_date exists and is valid
      if (row.timeline_date !== null && row.timeline_date !== undefined) {
        try {
          let dateStr: string;
          
          // Handle Date objects from MySQL
          if (row.timeline_date instanceof Date) {
            // If it's a valid Date object, format it
            if (!isNaN(row.timeline_date.getTime())) {
              const year = row.timeline_date.getFullYear();
              const month = String(row.timeline_date.getMonth() + 1).padStart(2, "0");
              const day = String(row.timeline_date.getDate()).padStart(2, "0");
              formattedTimelineDate = `${year}-${month}-${day}`;
            } else {
              formattedTimelineDate = null;
            }
          } else {
            // Convert to string first
            dateStr = String(row.timeline_date).trim();
            
            // Skip if it's an invalid marker
            if (dateStr === "" || dateStr === "0.0.0" || dateStr.toLowerCase() === "null" || dateStr.toLowerCase() === "undefined" || dateStr === "Invalid Date") {
              formattedTimelineDate = null;
            } else {
              // If it's an ISO date string, extract just the date part
              if (dateStr.includes("T")) {
                formattedTimelineDate = dateStr.split("T")[0];
              } else if (dateStr.includes(" ")) {
                // If it has time part, extract just date
                formattedTimelineDate = dateStr.split(" ")[0];
              } else {
                formattedTimelineDate = dateStr;
              }
              
              // Validate it's in YYYY-MM-DD format
              if (!formattedTimelineDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
                // Try to parse and reformat
                const parsed = new Date(formattedTimelineDate);
                if (!isNaN(parsed.getTime())) {
                  const year = parsed.getFullYear();
                  const month = String(parsed.getMonth() + 1).padStart(2, "0");
                  const day = String(parsed.getDate()).padStart(2, "0");
                  formattedTimelineDate = `${year}-${month}-${day}`;
                } else {
                  // If parsing fails but original looks valid, keep it
                  if (dateStr.match(/^\d{4}[-/]\d{2}[-/]\d{2}/)) {
                    formattedTimelineDate = dateStr.replace(/\//g, "-").split(" ")[0].split("T")[0];
                  } else {
                    formattedTimelineDate = null;
                  }
                }
              }
            }
          }
        } catch (e) {
          console.error("Error formatting timeline_date:", e, row.timeline_date, typeof row.timeline_date);
          // On error, try to preserve original if it looks like a date
          if (row.timeline_date instanceof Date && !isNaN(row.timeline_date.getTime())) {
            const year = row.timeline_date.getFullYear();
            const month = String(row.timeline_date.getMonth() + 1).padStart(2, "0");
            const day = String(row.timeline_date.getDate()).padStart(2, "0");
            formattedTimelineDate = `${year}-${month}-${day}`;
          } else {
            const originalStr = String(row.timeline_date);
            if (originalStr.match(/^\d{4}[-/]\d{2}[-/]\d{2}/)) {
              formattedTimelineDate = originalStr.replace(/\//g, "-").split(" ")[0].split("T")[0];
            } else {
              formattedTimelineDate = null;
            }
          }
        }
      }

      // Debug logging for timeline data - log all entries
      console.log('Processing comment:', {
        id: row.id,
        complaint_id: complaintId,
        original_timeline_date: row.timeline_date,
        original_timeline_time: row.timeline_time,
        original_timeline_date_type: typeof row.timeline_date,
        original_timeline_time_type: typeof row.timeline_time,
        formatted_timeline_date: formattedTimelineDate,
        formatted_timeline_time: formattedTimelineTime,
        countdown_seconds: row.countdown_seconds,
      });

      return {
        id: row.id, // Include comment ID for countdown updates
        comment: row.comment,
        timestamp: formattedTimestamp,
        agent_name: row.agent_name,
        tagged_to: row.tagged_to,
        timeline_date: formattedTimelineDate,
        timeline_time: formattedTimelineTime,
        // Preserve exact value from DB (can be number, 0, or null)
        countdown_seconds: row.countdown_seconds,
      };
    });

    // Debug: Log final processed rows
    console.log('Final processed rows count:', processedRows.length);
    processedRows.forEach((row, idx) => {
      if (row.timeline_date || row.timeline_time) {
        console.log(`Processed row ${idx + 1}:`, {
          id: row.id,
          timeline_date: row.timeline_date,
          timeline_time: row.timeline_time,
          countdown_seconds: row.countdown_seconds,
        });
      }
    });

    return NextResponse.json(processedRows);
  } catch (error) {
    console.error("Error loading history:", error);
    return NextResponse.json(
      { status: "error", message: "Error loading history" },
      { status: 500 }
    );
  }
}
