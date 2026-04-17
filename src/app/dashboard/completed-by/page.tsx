"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { motion } from "framer-motion";
import { Complaint, TaggedUser } from "@/types/complaint";
import { ComplaintTable } from "@/components/complaints/ComplaintTable";
import toast from "react-hot-toast";

export default function CompletedByPage() {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.code]); // Only depend on user code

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

      // Fetch agent name first - resolve it before filtering
      let resolvedAgentName = agentName;
      const userCode = (session?.user as any)?.code;
      if (userCode) {
        const agentRes = await fetch(`/api/agent-name?user_no=${userCode}`);
        const agentData = await agentRes.json();
        if (agentData.fullName) {
          resolvedAgentName = agentData.fullName;
          setAgentName(agentData.fullName);
        }
      }

      // If agent name is not available, don't filter yet
      if (!resolvedAgentName) {
        setComplaints([]);
        return;
      }

      // Fetch tagged users list
      const usersRes = await fetch("/api/tagged-users");
      const usersData = await usersRes.json();
      if (usersData.taggedUsers) {
        setTaggedUsers(usersData.taggedUsers);
      }

      // Fetch complaints with no cache
      const response = await fetch("/api/complaints", {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache'
        }
      });
      const data: Complaint[] = await response.json();

      console.log('Current Agent Name:', resolvedAgentName);
      console.log('Total records before filtering:', data.length);

      // Filter: Show complaints where any meta entry has agent_name = current agent AND comment = "Done"
      const filteredComplaints = data.filter((complaint) => {
        if (!complaint.meta || complaint.meta.length === 0) return false;

        return complaint.meta.some((metaObj) => {
          const meta = Object.values(metaObj)[0];
          console.log('Checking record:', complaint.CmpNo, 'Agent:', meta?.agent_name, 'Comment:', meta?.comment);
          return meta?.agent_name === resolvedAgentName && meta?.comment === "Done";
        });
      });

      console.log('Records with "Done" comment for current agent:', filteredComplaints.length);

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
        // Get tag date from meta entry where agent marked as Done
        const getTagDate = (complaint: Complaint): Date => {
          if (!complaint.meta || complaint.meta.length === 0) return new Date(0);
          // Find the meta entry where this agent marked as Done
          for (const metaObj of complaint.meta) {
            const meta = Object.values(metaObj)[0];
            if (meta?.agent_name === resolvedAgentName && meta?.comment === "Done") {
              if (meta.comment_date && meta.comment_time) {
                try {
                  const dateStr = meta.comment_date.trim();
                  let timeStr = meta.comment_time.trim();
                  
                  if (!timeStr.match(/[AP]M/i)) {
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
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500 mx-auto mb-4"></div>
          <p className="text-slate-400">Loading completed complaints...</p>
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
            Completed By{agentName && `, ${agentName}`}
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Complaints that you have marked as completed
          </p>
        </div>
        {refreshing && (
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-500"></div>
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
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <p className="text-slate-400 text-lg mb-2">No completed complaints yet</p>
          <p className="text-slate-500 text-sm">
            Complaints you mark as "Done" will appear here
          </p>
        </div>
      ) : (
        <div className="w-full">
          <ComplaintTable
            complaints={complaints}
            agentName={agentName}
            taggedUsers={taggedUsers}
            onRefresh={undefined} // No refresh needed - history updates locally
          />
        </div>
      )}
    </section>
  );
}

