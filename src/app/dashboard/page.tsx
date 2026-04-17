"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useSession } from "next-auth/react";
import {
  ClipboardDocumentListIcon,
  TagIcon,
  CheckCircleIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { Complaint } from "@/types/complaint";

interface QuickStats {
  pendingTasks: number;
  completedToday: number;
  taggedToOthers: number;
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [stats, setStats] = useState<QuickStats>({
    pendingTasks: 0,
    completedToday: 0,
    taggedToOthers: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    const fetchStats = async (isInitial: boolean = true) => {
      if (!session?.user) {
        if (isInitial) {
          setLoading(false);
          setIsInitialLoad(false);
        }
        return;
      }

      try {
        if (isInitial) {
          setLoading(true);
          setIsInitialLoad(true);
        } else {
          setRefreshing(true);
        }

        // Resolve agent name
        let agentName = (session.user as any)?.fullName;
        
        // If fullName is not available, fetch it using user code
        if (!agentName) {
          const userCode = (session.user as any)?.code;
          if (userCode) {
            try {
              const agentRes = await fetch(`/api/agent-name?user_no=${userCode}`);
              const agentData = await agentRes.json();
              if (agentData.fullName) {
                agentName = agentData.fullName;
              }
            } catch (error) {
              console.error("Error fetching agent name:", error);
            }
          }
        }

        if (!agentName) {
          setLoading(false);
          return;
        }

        // Fetch complaints with no cache
        const response = await fetch("/api/complaints", {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache'
          }
        });
        if (!response.ok) {
          throw new Error("Failed to fetch complaints");
        }

        const complaints: Complaint[] = await response.json();

        // Get today's date in Pakistan timezone (YYYY-MM-DD format)
        const now = new Date();
        const pakistanTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
        const todayStr = `${pakistanTime.getFullYear()}-${String(pakistanTime.getMonth() + 1).padStart(2, "0")}-${String(pakistanTime.getDate()).padStart(2, "0")}`;

        // Helper function to normalize date format
        const normalizeDate = (dateStr: string | undefined): string | null => {
          if (!dateStr) return null;
          
          // Remove time part if present
          const dateOnly = dateStr.split(" ")[0].trim();
          
          // Handle different date formats
          // Format 1: YYYY-MM-DD
          if (dateOnly.match(/^\d{4}-\d{2}-\d{2}$/)) {
            return dateOnly;
          }
          
          // Format 2: DD-MM-YYYY or DD/MM/YYYY
          if (dateOnly.match(/^\d{2}[-\/]\d{2}[-\/]\d{4}$/)) {
            const parts = dateOnly.split(/[-\/]/);
            if (parts.length === 3) {
              return `${parts[2]}-${parts[1]}-${parts[0]}`;
            }
          }
          
          // Format 3: YYYY/MM/DD
          if (dateOnly.match(/^\d{4}\/\d{2}\/\d{2}$/)) {
            return dateOnly.replace(/\//g, "-");
          }
          
          // Try to parse as Date and format
          try {
            const parsed = new Date(dateOnly);
            if (!isNaN(parsed.getTime())) {
              return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
            }
          } catch (e) {
            // Ignore parse errors
          }
          
          return null;
        };

        // Calculate Pending Tasks (Tagged to You)
        const pendingTasks = complaints.filter((complaint) => {
          if (!complaint.meta || complaint.meta.length === 0) return false;
          const lastMeta = complaint.meta[complaint.meta.length - 1];
          const lastMetaData = Object.values(lastMeta)[0] as any;
          return (
            lastMetaData?.tagged_to &&
            lastMetaData.tagged_to.includes(agentName)
          );
        }).length;

        // Calculate Completed Today
        console.log("Today's date (Pakistan):", todayStr);
        const completedToday = complaints.filter((complaint) => {
          if (!complaint.meta || complaint.meta.length === 0) return false;
          return complaint.meta.some((metaObj) => {
            const meta = Object.values(metaObj)[0] as any;
            
            // Check if agent name matches and comment is "Done"
            const isDone = meta?.agent_name === agentName &&
              (meta?.comment === "Done" ||
                meta?.comment?.toLowerCase().includes("done"));
            
            if (!isDone) return false;
            
            // Normalize and compare dates
            const normalizedDate = normalizeDate(meta?.comment_date);
            const isToday = normalizedDate === todayStr;
            
            if (isToday) {
              console.log("Found completed today:", complaint.CmpNo, "Date:", meta?.comment_date, "Normalized:", normalizedDate);
            }
            
            return isToday;
          });
        }).length;
        
        console.log("Completed Today count:", completedToday);

        // Calculate Tagged to Others (Tagged by Me)
        const taggedToOthers = complaints.filter((complaint) => {
          if (!complaint.meta || complaint.meta.length === 0) return false;
          return complaint.meta.some((metaObj) => {
            const meta = Object.values(metaObj)[0] as any;
            return meta?.agent_name === agentName && meta?.tagged_to;
          });
        }).length;

        setStats({
          pendingTasks,
          completedToday,
          taggedToOthers,
        });
      } catch (error) {
        console.error("Error fetching stats:", error);
      } finally {
        if (isInitial) {
          setLoading(false);
          setIsInitialLoad(false);
        } else {
          setRefreshing(false);
        }
      }
    };

    // Only fetch if session exists and has user
    if (session?.user) {
      fetchStats(true);
    }
  }, [session?.user?.fullName, session?.user?.code]); // Only depend on specific session properties

  // Auto-refresh stats every 30 seconds
  useEffect(() => {
    if (!session?.user) return;

    const intervalId = setInterval(() => {
      const fetchStats = async () => {
        try {
          setRefreshing(true);

          // Resolve agent name
          let agentName = (session.user as any)?.fullName;
          
          // If fullName is not available, fetch it using user code
          if (!agentName) {
            const userCode = (session.user as any)?.code;
            if (userCode) {
              try {
                const agentRes = await fetch(`/api/agent-name?user_no=${userCode}`);
                const agentData = await agentRes.json();
                if (agentData.fullName) {
                  agentName = agentData.fullName;
                }
              } catch (error) {
                console.error("Error fetching agent name:", error);
              }
            }
          }

          if (!agentName) {
            return;
          }

          // Fetch complaints with no cache
          const response = await fetch("/api/complaints", {
            cache: 'no-store',
            headers: {
              'Cache-Control': 'no-cache'
            }
          });
          if (!response.ok) {
            throw new Error("Failed to fetch complaints");
          }

          const complaints: Complaint[] = await response.json();

          // Get today's date in Pakistan timezone (YYYY-MM-DD format)
          const now = new Date();
          const pakistanTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
          const todayStr = `${pakistanTime.getFullYear()}-${String(pakistanTime.getMonth() + 1).padStart(2, "0")}-${String(pakistanTime.getDate()).padStart(2, "0")}`;

          // Helper function to normalize date format
          const normalizeDate = (dateStr: string | undefined): string | null => {
            if (!dateStr) return null;
            
            const dateOnly = dateStr.split(" ")[0].trim();
            
            if (dateOnly.match(/^\d{4}-\d{2}-\d{2}$/)) {
              return dateOnly;
            }
            
            if (dateOnly.match(/^\d{2}[-\/]\d{2}[-\/]\d{4}$/)) {
              const parts = dateOnly.split(/[-\/]/);
              if (parts.length === 3) {
                return `${parts[2]}-${parts[1]}-${parts[0]}`;
              }
            }
            
            if (dateOnly.match(/^\d{4}\/\d{2}\/\d{2}$/)) {
              return dateOnly.replace(/\//g, "-");
            }
            
            try {
              const parsed = new Date(dateOnly);
              if (!isNaN(parsed.getTime())) {
                return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
              }
            } catch (e) {
              // Ignore parse errors
            }
            
            return null;
          };

          // Calculate Pending Tasks (Tagged to You)
          const pendingTasks = complaints.filter((complaint) => {
            if (!complaint.meta || complaint.meta.length === 0) return false;
            const lastMeta = complaint.meta[complaint.meta.length - 1];
            const lastMetaData = Object.values(lastMeta)[0] as any;
            return (
              lastMetaData?.tagged_to &&
              lastMetaData.tagged_to.includes(agentName)
            );
          }).length;

          // Calculate Completed Today
          const completedToday = complaints.filter((complaint) => {
            if (!complaint.meta || complaint.meta.length === 0) return false;
            return complaint.meta.some((metaObj) => {
              const meta = Object.values(metaObj)[0] as any;
              
              const isDone = meta?.agent_name === agentName &&
                (meta?.comment === "Done" ||
                  meta?.comment?.toLowerCase().includes("done"));
              
              if (!isDone) return false;
              
              const normalizedDate = normalizeDate(meta?.comment_date);
              return normalizedDate === todayStr;
            });
          }).length;

          // Calculate Tagged to Others (Tagged by Me)
          const taggedToOthers = complaints.filter((complaint) => {
            if (!complaint.meta || complaint.meta.length === 0) return false;
            return complaint.meta.some((metaObj) => {
              const meta = Object.values(metaObj)[0] as any;
              return meta?.agent_name === agentName && meta?.tagged_to;
            });
          }).length;

          setStats({
            pendingTasks,
            completedToday,
            taggedToOthers,
          });
        } catch (error) {
          console.error("Error auto-refreshing stats:", error);
        } finally {
          setRefreshing(false);
        }
      };

      fetchStats();
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(intervalId);
  }, [session?.user?.fullName, session?.user?.code]);

  const cards = [
    {
      title: "Tagged to You",
      description: "View complaints that are assigned to you",
      icon: TagIcon,
      href: "/dashboard/tagged-to-you",
      gradient: "from-blue-600 to-cyan-600",
    },
    {
      title: "Completed By",
      description: "View complaints you have completed",
      icon: CheckCircleIcon,
      href: "/dashboard/completed-by",
      gradient: "from-green-600 to-emerald-600",
    },
    {
      title: "Tagged by Me",
      description: "View complaints you have tagged to others",
      icon: UserCircleIcon,
      href: "/dashboard/tagged-by-me",
      gradient: "from-purple-600 to-pink-600",
    },
    {
      title: "Disposition Form",
      description: "Access the main disposition form",
      icon: ClipboardDocumentListIcon,
      href: "/dashboard/disposition",
      gradient: "from-orange-600 to-red-600",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-4">
          Welcome back, {session?.user?.name || "User"}!
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-lg">
          Manage and track customer complaints efficiently
        </p>
      </motion.div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 mt-12">
        {cards.map((card, index) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => router.push(card.href)}
            className="cursor-pointer"
          >
            <div className="bg-white/90 dark:bg-slate-800/50 backdrop-blur-xl rounded-2xl p-6 border border-slate-200 dark:border-slate-700/50 hover:border-slate-300 dark:hover:border-slate-600 transition-all shadow-lg hover:shadow-2xl">
              <div
                className={`w-14 h-14 bg-gradient-to-r ${card.gradient} rounded-2xl flex items-center justify-center mb-4`}
              >
                <card.icon className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
                {card.title}
              </h3>
              <p className="text-slate-600 dark:text-slate-400">
                {card.description}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-12 bg-white/90 dark:bg-slate-800/50 backdrop-blur-xl rounded-2xl p-8 border border-slate-200 dark:border-slate-700/50"
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Quick Information
          </h2>
          {refreshing && (
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-500"></div>
              <span>Refreshing...</span>
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-500 dark:text-blue-400 mb-2">
              {loading ? (
                <span className="text-lg">Loading...</span>
              ) : (
                stats.pendingTasks
              )}
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              Pending Tasks
            </div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-500 dark:text-green-400 mb-2">
              {loading ? (
                <span className="text-lg">Loading...</span>
              ) : (
                stats.completedToday
              )}
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              Completed Today
            </div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-purple-500 dark:text-purple-400 mb-2">
              {loading ? (
                <span className="text-lg">Loading...</span>
              ) : (
                stats.taggedToOthers
              )}
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              Tagged to Others
            </div>
          </div>
        </div>
        <p className="text-center text-slate-600 dark:text-slate-500 mt-6 text-sm">
          Select a view above to see detailed information
        </p>
      </motion.div>
    </div>
  );
}

