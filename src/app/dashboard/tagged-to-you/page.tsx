"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { motion } from "framer-motion";
import { Complaint, TaggedUser } from "@/types/complaint";
import { ComplaintTable } from "@/components/complaints/ComplaintTable";
import toast from "react-hot-toast";

export default function TaggedToYouPage() {
  const { data: session } = useSession();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [agentName, setAgentName] = useState("");
  const [taggedUsers, setTaggedUsers] = useState<TaggedUser[]>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    if (session?.user) {
      fetchData(true);
    }
    // Only run once on mount or when session user changes, not on every session update
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.code]); // Only depend on user code, not entire session object

  // Auto-refresh data every 30 seconds
  useEffect(() => {
    if (!session?.user) return;

    const intervalId = setInterval(() => {
      fetchData(false);
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.code]);

  const fetchData = async (isInitial: boolean = false) => {
    try {
      if (isInitial) {
        setLoading(true);
        setIsInitialLoad(true);
      } else {
        setRefreshing(true);
      }

      let resolvedAgentName = agentName;

      // Fetch agent name
      const userCode = (session?.user as any)?.code;
      if (userCode) {
        const agentRes = await fetch(`/api/agent-name?user_no=${userCode}`);
        const agentData = await agentRes.json();
        if (agentData.fullName) {
          resolvedAgentName = agentData.fullName;
          setAgentName(agentData.fullName);
        }
      }

      // Fetch tagged users list
      const usersRes = await fetch("/api/tagged-users");
      const usersData = await usersRes.json();
      if (usersData.taggedUsers) {
        setTaggedUsers(usersData.taggedUsers);
      }

      // If agent name is still unknown, wait for next fetch cycle
      if (!resolvedAgentName) {
        setComplaints([]);
        return;
      }

      // Fetch complaints with no cache
      const response = await fetch("/api/complaints", {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache'
        }
      });
      const data: Complaint[] = await response.json();

      // Filter: Show complaints where last meta entry's tagged_to includes current agent name
      const filteredComplaints = data.filter((complaint) => {
        if (!complaint.meta || complaint.meta.length === 0) return false;

        // Get the last meta entry
        const lastMetaObj = complaint.meta[complaint.meta.length - 1];
        const lastMeta = Object.values(lastMetaObj)[0];

        // Check if tagged_to includes agent name
        return (
          lastMeta?.tagged_to &&
          resolvedAgentName &&
          lastMeta.tagged_to.includes(resolvedAgentName)
        );
      });

      // Enrich with latest "Tagged To" from our comments (Previous Interactions) for export
      if (filteredComplaints.length > 0) {
        try {
          const ids = filteredComplaints.map((c) => c.CmpNo).filter(Boolean);
          if (ids.length > 0) {
            const res = await fetch(
              `/api/comments/latest-tagged?complaint_ids=${encodeURIComponent(ids.join(","))}`
            );
            if (res.ok) {
              const map: Record<string, { tagged_to: string; interaction_count: number; first_interaction_date: string }> = await res.json();
              filteredComplaints.forEach((c) => {
                const d = map[c.CmpNo];
                if (d) {
                  (c as any).latest_tagged_to = d.tagged_to ?? "";
                  (c as any).interaction_count = d.interaction_count ?? 0;
                  (c as any).first_interaction_date = d.first_interaction_date ?? "";
                }
              });
            }
          }
        } catch (e) {
          console.warn("Could not load latest tagged for export:", e);
        }
      }

      // Sort by tag date (oldest first, newest last)
      filteredComplaints.sort((a, b) => {
        // Get tag date from last meta entry
        const getTagDate = (complaint: Complaint): Date => {
          if (!complaint.meta || complaint.meta.length === 0) return new Date(0);
          const lastMetaObj = complaint.meta[complaint.meta.length - 1];
          const lastMeta = Object.values(lastMetaObj)[0];
          if (lastMeta?.comment_date && lastMeta?.comment_time) {
            try {
              // Parse date and time - handle different formats
              const dateStr = lastMeta.comment_date.trim();
              let timeStr = lastMeta.comment_time.trim();
              
              // If time already has AM/PM, use it as is, otherwise add it
              if (!timeStr.match(/[AP]M/i)) {
                // Try to parse 24-hour format and convert
                const [hours, mins, secs] = timeStr.split(':');
                const hour24 = parseInt(hours || '0');
                const period = hour24 >= 12 ? 'PM' : 'AM';
                const hour12 = hour24 % 12 || 12;
                timeStr = `${String(hour12).padStart(2, '0')}:${mins || '00'}:${secs || '00'} ${period}`;
              }
              
              const dateTimeStr = `${dateStr} ${timeStr}`;
              const date = new Date(dateTimeStr);
              return isNaN(date.getTime()) ? new Date(0) : date;
            } catch (e) {
              return new Date(0);
            }
          }
          return new Date(0);
        };

        const dateA = getTagDate(a);
        const dateB = getTagDate(b);
        return dateA.getTime() - dateB.getTime(); // Ascending: oldest first
      });

      setComplaints(filteredComplaints);
    } catch (error) {
      console.error("Error fetching data:", error);
      if (isInitial) {
        toast.error("Failed to load complaints");
      } else {
        toast.error("Failed to refresh complaints", { duration: 2000 });
      }
    } finally {
      if (isInitial) {
        setLoading(false);
        setIsInitialLoad(false);
      } else {
        setRefreshing(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-slate-400">Loading complaints...</p>
        </div>
      </div>
    );
  }

  return (
    <section className="w-full space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
            Tagged to You{agentName && `, ${agentName}`}
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Complaints that are currently assigned to you
          </p>
        </div>
        {refreshing && (
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
            <span>Refreshing...</span>
          </div>
        )}
      </motion.div>

      {complaints.length === 0 ? (
        <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-12 border border-slate-700/50 text-center">
          <div className="w-16 h-16 bg-slate-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-slate-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <p className="text-slate-400 text-lg mb-2">No complaints tagged to you</p>
          <p className="text-slate-500 text-sm">
            When complaints are assigned to you, they will appear here
          </p>
        </div>
      ) : (
        <div className="w-full">
          <ComplaintTable
            complaints={complaints}
            agentName={agentName}
            taggedUsers={taggedUsers}
            onRefresh={() => {
              // Only refresh if really needed, use debounce or manual refresh
              // For now, make it optional - history updates locally
            }}
          />
        </div>
      )}
    </section>
  );
}

