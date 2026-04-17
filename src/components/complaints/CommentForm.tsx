"use client";

import { useEffect, useState, useRef, useMemo, useCallback, memo } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { TaggedUser } from "@/types/complaint";
import toast from "react-hot-toast";
import { calculateAutoTimeline, calculateManualTimeline } from "@/lib/business-time";

// Cache comment types globally to prevent re-fetching
let cachedCommentTypes: CommentType[] | null = null;
let commentTypesLoading = false;

interface CommentType {
  id: number;
  value: string;
  label: string;
  requiresTaggedUser: boolean;
  requiresTimeline: boolean;
  autoTimeline: boolean;
  clearTimeline: boolean;
}

interface CommentFormProps {
  complaintId: string;
  agentName: string;
  taggedUsers: TaggedUser[];
  onSubmit: () => void;
}

function CommentFormComponent({
  complaintId,
  agentName,
  taggedUsers,
  onSubmit,
}: CommentFormProps) {
  const [commentTypes, setCommentTypes] = useState<CommentType[]>([]);
  const [additionalOptions, setAdditionalOptions] = useState<string[]>([]);
  const [commentType, setCommentType] = useState("");
  const [comment, setComment] = useState("");
  const [additionalComment, setAdditionalComment] = useState("");
  const [taggedTo, setTaggedTo] = useState("");
  const [timelineDate, setTimelineDate] = useState("");
  const [timelineTime, setTimelineTime] = useState("");
  const [timelineDays, setTimelineDays] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);

  // Fetch comment types on mount - only once using cache
  useEffect(() => {
    // Use cached data if available
    if (cachedCommentTypes && cachedCommentTypes.length > 0) {
      setCommentTypes(cachedCommentTypes);
      setLoading(false);
      hasLoadedRef.current = true;
      return;
    }

    // Prevent multiple simultaneous fetches
    if (commentTypesLoading || hasLoadedRef.current) {
      return;
    }

    const fetchCommentTypes = async () => {
      commentTypesLoading = true;
      try {
        const response = await fetch("/api/comment-types?module=complaint");
        const data = await response.json();
        
        if (!response.ok) {
          console.error("API Error Response:", JSON.stringify(data, null, 2));
          const errorMsg = data.message || data.error?.message || "Failed to load comment types";
          if (!cachedCommentTypes) {
            toast.error(errorMsg);
          }
          // Do not use any hardcoded fallback here; rely only on DB
          setCommentTypes(cachedCommentTypes || []);
          return;
        }
        
        if (data.commentTypes && data.commentTypes.length > 0) {
          cachedCommentTypes = data.commentTypes;
          setCommentTypes(data.commentTypes);
        } else {
          console.warn("No comment types in response:", data);
          if (!cachedCommentTypes) {
            toast.error("No comment types found. Please check database configuration.");
          }
          setCommentTypes(cachedCommentTypes || []);
        }
      } catch (error) {
        console.error("Error fetching comment types:", error);
        if (!cachedCommentTypes) {
          toast.error("Failed to load comment types");
        }
        setCommentTypes(cachedCommentTypes || []);
      } finally {
        setLoading(false);
        commentTypesLoading = false;
        hasLoadedRef.current = true;
      }
    };
    fetchCommentTypes();
  }, []);

  // Fetch additional options when comment type changes
  useEffect(() => {
    const fetchAdditionalOptions = async () => {
      if (!commentType) {
        setAdditionalOptions([]);
        return;
      }

      try {
        const response = await fetch(`/api/additional-options?comment_type_id=${commentType}`);
        const data = await response.json();
        if (data.options) {
          setAdditionalOptions(data.options);
        } else {
          setAdditionalOptions([]);
        }
      } catch (error) {
        console.error("Error fetching additional options:", error);
        setAdditionalOptions([]);
      }
    };

    fetchAdditionalOptions();
  }, [commentType]);

  const selectedCommentType = commentTypes.find((t) => t.value === commentType);
  const timelineDisabled = selectedCommentType?.clearTimeline === true;

  useEffect(() => {
    if (timelineDisabled) {
      setTimelineDate("");
      setTimelineTime("");
      setTimelineDays("");
    }
  }, [timelineDisabled]);

  const handleCommentTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setCommentType(value);
    const selectedType = commentTypes.find((t) => t.value === value);
    if (selectedType) {
      setComment(selectedType.label);
    } else {
      setComment("");
    }
    setAdditionalComment("");
  };

  const handleAdditionalCommentChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setAdditionalComment(value);
    const selectedType = commentTypes.find((t) => t.value === commentType);
    if (selectedType && value) {
      setComment(`${selectedType.label} (${value})`);
    } else if (selectedType) {
      setComment(selectedType.label);
    }
  };

  const handleSubmit = async (e?: React.MouseEvent<HTMLButtonElement>) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (!comment.trim()) {
      toast.error("Please enter a comment");
      return;
    }

    if (!agentName) {
      toast.error("Agent name is required");
      return;
    }

    if (!commentType) {
      toast.error("Please select a comment type");
      return;
    }

    const selectedType = commentTypes.find((t) => t.value === commentType);
    if (!selectedType) {
      toast.error("Invalid comment type selected");
      return;
    }

    // Check if tagged user is required
    if (selectedType.requiresTaggedUser && !taggedTo) {
      toast.error("Tagged user is required for this comment type");
      return;
    }

    // When Additional Details dropdown is visible, selection is required
    if (additionalOptions.length > 0 && !additionalComment.trim()) {
      toast.error("Please select an option from Additional Details");
      return;
    }
    
    const hasAnyTimelineInput = Boolean(timelineDate || timelineTime);
    const hasBothTimelineInputs = Boolean(timelineDate && timelineTime);
    const hasTimelineDays = Boolean(timelineDays);

    // Validation: If timeline date/time is provided, both must be filled
    if ((timelineDate && !timelineTime) || (!timelineDate && timelineTime)) {
      toast.error("Please provide both timeline date and time.");
      return;
    }

    // Check if timeline is required
    if (selectedType.requiresTimeline && !hasBothTimelineInputs && !hasTimelineDays) {
      toast.error("Timeline is required for this comment type");
      return;
    }

    setIsSubmitting(true);

    let finalTimelineDate: string | null = null;
    let finalTimelineTime: string | null = null;
    let expirePrevious = true;

    // Handle clear timeline (like "Done" or "Customer is guided")
    if (selectedType.clearTimeline) {
      finalTimelineDate = null;
      finalTimelineTime = null;
      // Don't expire for "Done but customer guided" (id: 7) or "Customer is guided" (id: 14, 23, 33)
      expirePrevious = selectedType.id !== 7 && selectedType.id !== 14 && selectedType.id !== 23 && selectedType.id !== 33;
    }
    // Handle manual timeline (days)
    else if (hasTimelineDays) {
      const days = parseInt(timelineDays);
      if (isNaN(days) || days <= 0) {
        toast.error("Please enter a valid number of days");
        setIsSubmitting(false);
        return;
      }
      const manualTimeline = calculateManualTimeline(days);
      finalTimelineDate = manualTimeline.date;
      finalTimelineTime = manualTimeline.time;
      expirePrevious = true;
      toast.success(`Timeline calculated: ${days} days (${days * 8} working hours)`);
    }
    // Handle timeline given with date/time
    else if (hasBothTimelineInputs) {
      // Validate and sanitize timeline values
      const sanitizedDate = timelineDate && timelineDate.trim() !== "" && timelineDate !== "0.0.0" ? timelineDate.trim() : null;
      const sanitizedTime = timelineTime && timelineTime.trim() !== "" && timelineTime !== "0.0.0" ? timelineTime.trim() : null;
      
      // Both must be valid, otherwise set to null
      if (sanitizedDate && sanitizedTime) {
        finalTimelineDate = sanitizedDate;
        finalTimelineTime = sanitizedTime;
      } else {
        finalTimelineDate = null;
        finalTimelineTime = null;
      }
      expirePrevious = true;
    }
    // Handle auto timeline
    else if (selectedType.autoTimeline) {
      const autoTimeline = calculateAutoTimeline();
      finalTimelineDate = autoTimeline.date;
      finalTimelineTime = autoTimeline.time;
      expirePrevious = true;
      toast.success(`Timeline auto-set to ${autoTimeline.date} ${autoTimeline.time}`);
    }

    // Final sanitization: ensure no invalid values are sent
    let sanitizedTimelineDate: string | null = null;
    let sanitizedTimelineTime: string | null = null;
    
    if (finalTimelineDate && 
        typeof finalTimelineDate === 'string' &&
        finalTimelineDate !== "0.0.0" && 
        finalTimelineDate.trim() !== "") {
      sanitizedTimelineDate = finalTimelineDate.trim();
    }
    
    if (finalTimelineTime && 
        typeof finalTimelineTime === 'string' &&
        finalTimelineTime !== "0.0.0" && 
        finalTimelineTime.trim() !== "") {
      sanitizedTimelineTime = finalTimelineTime.trim();
    }

    // ABSOLUTE FINAL CHECK - Never send "0.0.0"
    if (sanitizedTimelineDate === "0.0.0" || String(sanitizedTimelineDate || "").includes("0.0.0")) {
      console.warn("Prevented sending '0.0.0' for timelineDate");
      sanitizedTimelineDate = null;
    }
    
    if (sanitizedTimelineTime === "0.0.0" || String(sanitizedTimelineTime || "").includes("0.0.0")) {
      console.warn("Prevented sending '0.0.0' for timelineTime");
      sanitizedTimelineTime = null;
    }

    try {
      console.log('Submitting comment for complaint:', complaintId);
      console.log('Timeline values being sent:', {
        timelineDate: sanitizedTimelineDate,
        timelineTime: sanitizedTimelineTime,
        timelineDateType: typeof sanitizedTimelineDate,
        timelineTimeType: typeof sanitizedTimelineTime,
      });

      const requestBody = {
        complaint_id: complaintId,
        comment,
        commentType: commentType, // Send the ID
        agentName,
        taggedTo: taggedTo || null,
        timelineDate: sanitizedTimelineDate,
        timelineTime: sanitizedTimelineTime,
        expirePrevious,
      };

      // Final check before stringify
      if (requestBody.timelineDate === "0.0.0" || String(requestBody.timelineDate || "").includes("0.0.0")) {
        console.error("CRITICAL: About to send '0.0.0' for timelineDate! Setting to null.");
        requestBody.timelineDate = null;
      }
      if (requestBody.timelineTime === "0.0.0" || String(requestBody.timelineTime || "").includes("0.0.0")) {
        console.error("CRITICAL: About to send '0.0.0' for timelineTime! Setting to null.");
        requestBody.timelineTime = null;
      }

      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      console.log('Comment submission response:', data);

      if (data.status === "success") {
        toast.success(data.message || "Comment added successfully");
        // Reset form
        setCommentType("");
        setComment("");
        setAdditionalComment("");
        setTaggedTo("");
        setTimelineDate("");
        setTimelineTime("");
        setTimelineDays("");
        // Refresh history
        onSubmit();
      } else {
        toast.error(data.message || "Error submitting comment");
      }
    } catch (error) {
      console.error("Error submitting comment:", error);
      toast.error("Error submitting comment");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 shadow-xl rounded-2xl p-6">
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Loading comment types...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 shadow-xl rounded-2xl p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Add New Comment
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Capture your latest update and tag teammates as needed.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-700 border border-purple-300 dark:bg-purple-500/20 dark:text-purple-200 dark:border-purple-500/30">
          #{complaintId}
        </span>
      </div>

      <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
              Comment Type
            </label>
            <Select
              value={commentType}
              onChange={handleCommentTypeChange}
              className="w-full"
            >
              <option value="">Select Comment Type</option>
              {commentTypes.map((type) => (
                <option key={type.id} value={type.value}>
                  {type.label}
                </option>
              ))}
            </Select>
          </div>

          {commentType && additionalOptions.length > 0 && (
            <div className="flex flex-col">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
                Additional Details <span className="text-red-500">*</span>
              </label>
              <Select
                value={additionalComment}
                onChange={handleAdditionalCommentChange}
                className="w-full"
              >
                <option value="">Select additional details</option>
                {additionalOptions.map((option, index) => (
                  <option key={index} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
            Final Comment
          </label>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Summarize the outcome, next steps, or customer response..."
            className="min-h-[140px] bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus-visible:ring-purple-500/40"
            required
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="flex flex-col space-y-4">
            <div className="flex flex-col">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
                Agent Name
              </label>
              <Input
                value={agentName || "N/A"}
                readOnly
                className="bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-200"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
                Tagged To {selectedCommentType?.requiresTaggedUser && <span className="text-red-500">*</span>}
              </label>
              <Select
                value={taggedTo}
                onChange={(e) => setTaggedTo(e.target.value)}
              >
                <option value="">Select Tagged User</option>
                {taggedUsers.map((user) => (
                  <option key={user.code} value={user.fullName}>
                    {user.fullName}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-col space-y-4">
            <div className="flex flex-col">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
                Timeline Date {selectedCommentType?.requiresTimeline && <span className="text-red-500">*</span>}
              </label>
              <Input
                type="date"
                value={timelineDate}
                onChange={(e) => {
                  setTimelineDate(e.target.value);
                  if (e.target.value) {
                    setTimelineDays("");
                  }
                }}
                disabled={timelineDisabled}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
                Timeline Time {selectedCommentType?.requiresTimeline && <span className="text-red-500">*</span>}
              </label>
              <Input
                type="time"
                value={timelineTime}
                onChange={(e) => {
                  setTimelineTime(e.target.value);
                  if (e.target.value) {
                    setTimelineDays("");
                  }
                }}
                disabled={timelineDisabled}
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
                Timeline (Days) - Optional
                <span className="text-slate-500 dark:text-slate-500 ml-1 normal-case">
                  (Auto-converts to hours)
                </span>
              </label>
              <Input
                type="number"
                min="1"
                value={timelineDays}
                onChange={(e) => {
                  setTimelineDays(e.target.value);
                  if (e.target.value) {
                    setTimelineDate("");
                    setTimelineTime("");
                  }
                }}
                disabled={timelineDisabled}
                placeholder="Enter number of days"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || !comment.trim()}
            className="px-8 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold shadow-lg disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Submitting...
              </>
            ) : (
              "Submit Comment"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

export const CommentForm = memo(CommentFormComponent);
