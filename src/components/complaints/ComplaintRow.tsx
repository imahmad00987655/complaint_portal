"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/24/outline";
import { Complaint, TaggedUser, CommentHistoryItem } from "@/types/complaint";
import { CommentForm } from "./CommentForm";
import { HistoryTable } from "./HistoryTable";

interface ComplaintRowProps {
  complaint: Complaint;
  agentName: string;
  taggedUsers: TaggedUser[];
  onCommentSubmit: () => void;
  visibleColumns?: {
    customerName: boolean;
    contact: boolean;
    complaint: boolean;
    date: boolean;
    quality: boolean;
    size: boolean;
    coverPrice: boolean;
    status: boolean;
    remarks: boolean;
  };
}

export function ComplaintRow({
  complaint,
  agentName,
  taggedUsers,
  onCommentSubmit,
  visibleColumns = {
    customerName: true,
    contact: true,
    complaint: true,
    date: true,
    quality: true,
    size: true,
    coverPrice: true,
    status: true,
    remarks: true,
  },
}: ComplaintRowProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSeen, setIsSeen] = useState(false);
  const [history, setHistory] = useState<CommentHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const historyLoadedRef = useRef(false);

  const resolveDisplayValue = (primary?: string, fallback?: string) => {
    if (primary && primary !== "-") return primary;
    if (fallback && fallback !== "-") return fallback;
    return "N/A";
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "N/A";

    const parts = dateString.split("-");
    if (parts.length === 3) {
      const normalized = parts.reverse().join("-");
      const parsedDate = new Date(normalized);
      if (!Number.isNaN(parsedDate.getTime())) {
        return parsedDate.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
      }
    }

    return dateString;
  };

  const formatCurrency = (value?: string | number | null) => {
    if (value === null || value === undefined) return "Rs. 0.00";

    const cleaned =
      typeof value === "string"
        ? Number(value.replace(/[^0-9.-]+/g, ""))
        : Number(value);

    if (Number.isNaN(cleaned)) {
      return value?.toString() || "Rs. 0.00";
    }

    return `Rs. ${cleaned.toLocaleString("en-PK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const resolvedQuality = useMemo(() => resolveDisplayValue(
    complaint.qltytext_khi,
    complaint.qltytext
  ), [complaint.qltytext_khi, complaint.qltytext]);

  const resolvedSize = useMemo(() => resolveDisplayValue(
    complaint.sizetext_khi,
    complaint.sizetext
  ), [complaint.sizetext_khi, complaint.sizetext]);

  // Check if Rizwan (Manager) is tagged in any comment
  const hasRizwanTagged = useMemo(() => {
    if (!complaint.meta || complaint.meta.length === 0) return false;
    
    // Check all meta entries for Rizwan (Manager) in tagged_to
    return complaint.meta.some((metaObj) => {
      const meta = Object.values(metaObj)[0] as any;
      if (meta?.tagged_to) {
        const taggedList = meta.tagged_to.split(",").map((t: string) => t.trim());
        return taggedList.some((tag: string) => 
          tag.toLowerCase() === "rizwan (manager)" || tag === "Rizwan (Manager)"
        );
      }
      return false;
    });
  }, [complaint.meta]);

  const summaryItems = useMemo(() => [
    { label: "Brand", value: complaint.ProductType || "N/A" },
    
  ], [complaint.CmpNo, complaint.CName, complaint.Contact, complaint.CmpDate, complaint.ProductType, resolvedQuality, resolvedSize, complaint.cvrprice, complaint.CurrentStatus]);

  const detailItems = useMemo(
    () => [
      { label: "Contact 2", value: complaint.Contact2 || "N/A" },
      { label: "Region", value: complaint.Zone || "N/A" },
      { label: "Brand Name", value: complaint.ProductType || "N/A" },
      { label: "Gross Price", value: formatCurrency(complaint.Gr_Price) },
      {
        label: "Issue in Mattress",
        // Value should come from secondary API field
        value: complaint.IssueInMatress || "N/A",
      },
      {
        label: "Decision Management",
        // Value should come from secondary API field
        value: complaint.DecisionManagement || "N/A",
      },
      {
        label: "Customer Payment",
        value: formatCurrency(
          complaint.custpaymamt_khi || complaint.customerpayment
        ),
      },
      {
        label: "Dealer Replacement",
        value: complaint.dealtext_payment || "N/A",
      },
      {
        label: "Dealer Payment",
        value: complaint.dealtext || "N/A",
      },
      { label: "Full Address", value: complaint.Address || "N/A" },
    ],
    [
      complaint.Contact2,
      complaint.Zone,
      complaint.ProductType,
      complaint.Gr_Price,
      complaint.IssueInMatress,
      complaint.DecisionManagement,
      complaint.custpaymamt_khi,
      complaint.customerpayment,
      complaint.dealtext_payment,
      complaint.dealtext,
      complaint.Address,
    ]
  );

  // Load seen status from database
  useEffect(() => {
    const loadSeenStatus = async () => {
      if (!agentName) return;
      
      try {
        const response = await fetch(
          `/api/seen-status?complaint_id=${complaint.CmpNo}&agent_name=${encodeURIComponent(agentName)}`
        );
        const data = await response.json();
        
        if (data.status === "success") {
          setIsSeen(data.isSeen);
        }
      } catch (error) {
        console.error("Error loading seen status:", error);
        // Fallback to localStorage if API fails
        const seenStatus = localStorage.getItem(complaint.CmpNo);
        setIsSeen(seenStatus === "seen");
      }
    };

    loadSeenStatus();
  }, [complaint.CmpNo, agentName]);

  // Listen for collapse all rows event
  useEffect(() => {
    const handleCollapseAll = () => {
      setIsExpanded(false);
    };

    window.addEventListener("collapseAllRows", handleCollapseAll);
    return () => window.removeEventListener("collapseAllRows", handleCollapseAll);
  }, []);

  // Reset history loaded flag when complaint changes
  useEffect(() => {
    historyLoadedRef.current = false;
    setHistory([]);
  }, [complaint.CmpNo]);

  const toggleView = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!agentName) {
      console.error("Agent name is required to mark complaint as seen");
      return;
    }

    // Optimistically update UI
    setIsSeen(true);

    try {
      const response = await fetch("/api/seen-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          complaint_id: complaint.CmpNo,
          agent_name: agentName,
        }),
      });

      const data = await response.json();

      if (data.status !== "success") {
        // Revert on error
        setIsSeen(false);
        console.error("Failed to mark complaint as seen:", data.message);
      } else {
        // Also update localStorage as backup
        localStorage.setItem(complaint.CmpNo, "seen");
      }
    } catch (error) {
      // Revert on error
      setIsSeen(false);
      console.error("Error marking complaint as seen:", error);
      // Fallback to localStorage
      localStorage.setItem(complaint.CmpNo, "seen");
    }
  }, [complaint.CmpNo, agentName]);

  const loadHistory = useCallback(async (forceReload = false) => {
    // Only load if not already loaded or if forced
    if (historyLoadedRef.current && !forceReload && history.length > 0) {
      return;
    }

    if (isLoadingHistory) {
      return; // Prevent multiple simultaneous loads
    }

    try {
      setIsLoadingHistory(true);
      const response = await fetch(`/api/comments?complaint_id=${complaint.CmpNo}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (Array.isArray(data)) {
        setHistory(data);
        historyLoadedRef.current = true;
      } else {
        setHistory([]);
      }
    } catch (error) {
      console.error("Error loading history:", error);
      setHistory([]);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [complaint.CmpNo, history.length, isLoadingHistory]);

  const toggleExpand = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const newExpandedState = !isExpanded;
    setIsExpanded(newExpandedState);
    
    if (newExpandedState) {
      // Load history only once when expanding for the first time
      await loadHistory();
    }
  }, [isExpanded, loadHistory]);

  // Auto-refresh history while the row is expanded so new interactions
  // from the database appear without manually collapsing/re-opening.
  useEffect(() => {
    if (!isExpanded) {
      return;
    }

    // Initial refresh when expanded
    loadHistory(true);

    const intervalId = setInterval(() => {
      loadHistory(true);
    }, 30000); // refresh every 30 seconds

    return () => {
      clearInterval(intervalId);
    };
  }, [isExpanded, loadHistory]);

  const handleCommentSubmit = useCallback(async () => {
    // Force reload history after comment submission (without full page refresh)
    await loadHistory(true);
    // Don't call onCommentSubmit to prevent full page refresh
    // History is already updated, no need to refresh entire page
  }, [loadHistory]);

  return (
    <>
      {/* Main Row */}
      <tr className={`bg-white dark:bg-transparent hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors border-b border-slate-200 dark:border-slate-700 ${hasRizwanTagged ? 'border-l-4 border-l-orange-500' : ''}`}>
        <td className="px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={toggleExpand}
              type="button"
              className="w-8 h-8 bg-green-600 hover:bg-green-700 text-white rounded-lg flex items-center justify-center transition-all shadow-lg"
            >
              {isExpanded ? (
                <ChevronUpIcon className="w-4 h-4" />
              ) : (
                <ChevronDownIcon className="w-4 h-4" />
              )}
            </button>
            {hasRizwanTagged && (
              <span className="px-2 py-1 text-xs font-semibold bg-orange-500 text-white rounded-md shadow-md whitespace-nowrap">
                Manager Tagged
              </span>
            )}
          </div>
        </td>
        {visibleColumns.customerName && (
          <td className="px-4 py-3 text-slate-900 dark:text-white">
            {complaint.CName}
          </td>
        )}
        {visibleColumns.contact && (
          <td className="px-4 py-3 text-slate-900 dark:text-white">
            {complaint.Contact}
          </td>
        )}
        {visibleColumns.complaint && (
          <td className="px-4 py-3 text-slate-900 dark:text-white font-semibold">
            {complaint.CmpNo}
          </td>
        )}
        {visibleColumns.date && (
          <td className="px-4 py-3 text-slate-900 dark:text-white">
            {complaint.CmpDate}
          </td>
        )}
        {visibleColumns.quality && (
          <td className="px-4 py-3 text-slate-900 dark:text-white">
            {complaint.qltytext_khi && complaint.qltytext_khi !== "-"
              ? complaint.qltytext_khi
              : complaint.qltytext}
          </td>
        )}
        {visibleColumns.size && (
          <td className="px-4 py-3 text-slate-900 dark:text-white">
            {complaint.sizetext_khi && complaint.sizetext_khi !== "-"
              ? complaint.sizetext_khi
              : complaint.sizetext}
          </td>
        )}
        {visibleColumns.coverPrice && (
          <td className="px-4 py-3 text-slate-900 dark:text-white">
            {formatCurrency(complaint.cvrprice)}
          </td>
        )}
        {visibleColumns.status && (
          <td className="px-4 py-3 text-slate-900 dark:text-white">
            {complaint.CurrentStatus}
          </td>
        )}
        {visibleColumns.remarks && (
          <td className="px-4 py-3 text-slate-900 dark:text-white">
            {complaint.vRemarks1}
          </td>
        )}
        <td className="px-4 py-3">
          <button
            onClick={toggleView}
            type="button"
            className={`px-3 py-1 rounded-lg text-white text-sm font-medium transition-all ${
              isSeen
                ? "bg-red-600 hover:bg-red-700"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {isSeen ? "Seen" : "Not Seen"}
          </button>
        </td>
      </tr>

      {/* Expanded Row */}
      <AnimatePresence>
        {isExpanded && (
          <motion.tr
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-slate-50 dark:bg-slate-800/50"
          >
            <td colSpan={11} className="p-6">
              <div className="space-y-6">
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 shadow-lg rounded-2xl p-5 md:p-6">
                  <div className="flex flex-wrap gap-4 md:gap-6">
                    {summaryItems.map((item) => (
                      <div
                        key={item.label}
                        className="min-w-[160px] flex-1 md:flex-none"
                      >
                        <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          {item.label}
                        </p>
                        <p className="mt-1 text-sm md:text-base font-semibold text-slate-900 dark:text-white">
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1.4fr_1fr] gap-6">
                  <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/60 shadow-xl rounded-2xl p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        Complaint Details
                      </h3>
                      <span className="text-xs font-medium bg-slate-800/80 border border-slate-700 text-slate-300 px-3 py-1 rounded-full">
                        #{complaint.CmpNo}
                      </span>
                    </div>
                    <div className="space-y-4">
                      {detailItems.map((item) => (
                        <div key={item.label} className="space-y-1">
                          <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            {item.label}
                          </p>
                          <p className="text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                            {item.value || "N/A"}
                          </p>
                          <div className="h-px bg-slate-200 dark:bg-slate-800/60" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <CommentForm
                    complaintId={complaint.CmpNo}
                    agentName={agentName}
                    taggedUsers={taggedUsers}
                    onSubmit={handleCommentSubmit}
                  />

                  <HistoryTable
                    complaintId={complaint.CmpNo}
                    history={history}
                  />
                </div>
              </div>
            </td>
          </motion.tr>
        )}
      </AnimatePresence>
    </>
  );
}

