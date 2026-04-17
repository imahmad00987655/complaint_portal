"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { motion } from "framer-motion";
import { Complaint, TaggedUser } from "@/types/complaint";
import { ComplaintTable } from "@/components/complaints/ComplaintTable";
import toast from "react-hot-toast";

export default function TaggedByMePage() {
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

      // Filter: Show complaints where any meta entry has agent_name = current agent AND tagged_to is not empty
      const filteredComplaints = data.filter((complaint) => {
        if (!complaint.meta || complaint.meta.length === 0) return false;

        return complaint.meta.some((metaObj) => {
          const meta = Object.values(metaObj)[0];
          console.log(
            "Checking record:",
            complaint.CmpNo,
            "Agent:",
            meta?.agent_name,
            "Tagged To:",
            meta?.tagged_to
          );
          return meta?.agent_name === resolvedAgentName && meta?.tagged_to;
        });
      });

      console.log(
        "Records where current agent has tagged someone:",
        filteredComplaints.length
      );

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
        // Get tag date from meta entry where agent tagged someone
        const getTagDate = (complaint: Complaint): Date => {
          if (!complaint.meta || complaint.meta.length === 0) return new Date(0);
          // Find the meta entry where this agent tagged someone
          for (const metaObj of complaint.meta) {
            const meta = Object.values(metaObj)[0];
            if (meta?.agent_name === resolvedAgentName && meta?.tagged_to) {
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
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-slate-400">Loading delegated complaints...</p>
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
            Tagged by Me{agentName && `, ${agentName}`}
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Complaints that you have delegated to other team members
          </p>
        </div>
        {refreshing && (
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-500"></div>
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
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
          </div>
          <p className="text-slate-400 text-lg mb-2">No delegated complaints</p>
          <p className="text-slate-500 text-sm">
            When you tag complaints to other users, they will appear here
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

