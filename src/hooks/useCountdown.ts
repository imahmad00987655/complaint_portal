import { useState, useEffect, useRef } from "react";

interface CountdownResult {
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
  totalSeconds: number; // Total remaining seconds for database
}

interface UseCountdownOptions {
  commentId?: number | string; // Comment ID for database updates
  updateInterval?: number; // How often to update database (default: 60 seconds)
}

export function useCountdown(
  timelineDate: string | null,
  timelineTime: string | null,
  onExpire?: () => void,
  options?: UseCountdownOptions
): CountdownResult {
  const [countdown, setCountdown] = useState<CountdownResult>({
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
    totalSeconds: 0,
  });

  const onExpireRef = useRef(onExpire);
  const lastDbUpdateRef = useRef<number>(0);
  const commentIdRef = useRef(options?.commentId);
  const hasExpiredRef = useRef<boolean>(false); // Track if onExpire has already been called
  
  useEffect(() => {
    onExpireRef.current = onExpire;
    commentIdRef.current = options?.commentId;
    // Reset expired flag when timeline changes
    hasExpiredRef.current = false;
  }, [onExpire, options?.commentId, timelineDate, timelineTime]);

  useEffect(() => {
    if (!timelineDate || !timelineTime) {
      setCountdown({ hours: 0, minutes: 0, seconds: 0, isExpired: false, totalSeconds: 0 });
      return;
    }

    // Parse timeline date and time
    const parseTimeline = () => {
      try {
        const [year, month, day] = timelineDate.split("-").map(Number);
        let hours: number, minutes: number;
        
        // Parse time (handle both 24-hour and 12-hour formats)
        if (timelineTime.includes("AM") || timelineTime.includes("PM")) {
          const timeMatch = timelineTime.match(/(\d+):(\d+)/);
          if (timeMatch) {
            let h = parseInt(timeMatch[1]);
            minutes = parseInt(timeMatch[2]);
            const period = timelineTime.toUpperCase().includes("PM") ? "PM" : "AM";
            if (period === "PM" && h !== 12) h += 12;
            if (period === "AM" && h === 12) h = 0;
            hours = h;
          } else {
            hours = 0;
            minutes = 0;
          }
        } else {
          const [h, m] = timelineTime.split(":").map(Number);
          hours = h || 0;
          minutes = m || 0;
        }
        
        return new Date(year, month - 1, day, hours, minutes, 0);
      } catch (error) {
        console.error("Error parsing timeline:", error);
        return null;
      }
    };

    const endDate = parseTimeline();
    if (!endDate) {
      setCountdown({ hours: 0, minutes: 0, seconds: 0, isExpired: false, totalSeconds: 0 });
      return;
    }

    const updateCountdown = async () => {
      const now = new Date();

      if (now >= endDate) {
        setCountdown({ hours: 0, minutes: 0, seconds: 0, isExpired: true, totalSeconds: 0 });
        
        // Only call onExpire once per expiration
        if (!hasExpiredRef.current && onExpireRef.current) {
          hasExpiredRef.current = true;
          onExpireRef.current();
          
          // Update database to 0 (only once when expired)
          if (commentIdRef.current) {
            try {
              await fetch("/api/comments/update-countdown", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  commentId: commentIdRef.current,
                  countdownSeconds: 0,
                }),
              });
            } catch (error) {
              console.error("Error updating countdown in database:", error);
            }
          }
        }
        return;
      }
      
      // Reset expired flag if timer is not expired (in case timeline was extended)
      if (hasExpiredRef.current && now < endDate) {
        hasExpiredRef.current = false;
      }

      const remainingMs = endDate.getTime() - now.getTime();
      const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      setCountdown({ hours, minutes, seconds, isExpired: false, totalSeconds });

      // Update database periodically (every 60 seconds by default)
      const updateInterval = options?.updateInterval || 60;
      const nowSeconds = Math.floor(now.getTime() / 1000);
      if (commentIdRef.current && (nowSeconds - lastDbUpdateRef.current >= updateInterval)) {
        lastDbUpdateRef.current = nowSeconds;
        try {
          await fetch("/api/comments/update-countdown", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              commentId: commentIdRef.current,
              countdownSeconds: totalSeconds,
            }),
          });
        } catch (error) {
          console.error("Error updating countdown in database:", error);
        }
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [timelineDate, timelineTime, options?.updateInterval]);

  return countdown;
}

