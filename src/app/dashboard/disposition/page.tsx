"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  TagIcon,
  CheckCircleIcon,
  UserCircleIcon,
  ClockIcon,
  ChartBarIcon,
} from "@heroicons/react/24/outline";

interface ComplaintStats {
  taggedToYou: number;
  completedByYou: number;
  taggedByYou: number;
  total: number;
}

export default function DispositionPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [stats, setStats] = useState<ComplaintStats>({
    taggedToYou: 0,
    completedByYou: 0,
    taggedByYou: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    const fetchStats = async (isInitial: boolean = true) => {
      console.log('=== Disposition Page Stats Fetch Started ===');
      console.log('Session:', session);
      console.log('User Full Name:', session?.user?.fullName);

      if (!session?.user?.fullName) {
        console.warn('No session or user fullName found. Waiting for session...');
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
        console.log('Loading set to true, fetching data...');
        
        // Fetch all complaints data via API route with no cache
        console.log('Fetching from /api/complaints...');
        const response = await fetch("/api/complaints", {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache'
          }
        });
        console.log('API Response Status:', response.status, response.statusText);
        
        if (!response.ok) {
          const errorText = await response.text();
          console.error('API Error Response:', errorText);
          throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
        }
        
        const complaints = await response.json();
        console.log('Total complaints fetched:', complaints.length);
        
        if (complaints.length > 0) {
          console.log('First complaint sample:', complaints[0]);
          console.log('Sample complaint meta:', complaints[0]?.meta);
        } else {
          console.warn('No complaints found in API response');
        }

        const agentName = session.user.fullName;
        console.log('Current Agent Name:', agentName);

        // Calculate Tagged to You count
        const taggedToYouCount = complaints.filter((complaint: any) => {
          if (!complaint.meta || complaint.meta.length === 0) return false;
          const lastMeta = complaint.meta[complaint.meta.length - 1];
          const lastMetaData = Object.values(lastMeta)[0] as any;
          const isTagged = lastMetaData?.tagged_to && lastMetaData.tagged_to.includes(agentName);
          if (isTagged) {
            console.log('Tagged to you found:', complaint.CmpNo, 'Tagged to:', lastMetaData.tagged_to);
          }
          return isTagged;
        }).length;

        console.log('Tagged to You Count:', taggedToYouCount);

        // Calculate Completed by You count
        const completedByYouCount = complaints.filter((complaint: any) => {
          const hasCompleted = complaint.meta?.some((metaObj: any) => {
            const meta = Object.values(metaObj)[0] as any;
            return meta.agent_name === agentName && 
                   (meta.comment === "Done" || meta.comment?.toLowerCase().includes("done"));
          });
          if (hasCompleted) {
            console.log('Completed by you found:', complaint.CmpNo);
          }
          return hasCompleted;
        }).length;

        console.log('Completed by You Count:', completedByYouCount);

        // Calculate Tagged by You count
        const taggedByYouCount = complaints.filter((complaint: any) => {
          const hasTagged = complaint.meta?.some((metaObj: any) => {
            const meta = Object.values(metaObj)[0] as any;
            return meta.agent_name === agentName && meta.tagged_to;
          });
          if (hasTagged) {
            console.log('Tagged by you found:', complaint.CmpNo);
          }
          return hasTagged;
        }).length;

        console.log('Tagged by You Count:', taggedByYouCount);

        const newStats = {
          taggedToYou: taggedToYouCount,
          completedByYou: completedByYouCount,
          taggedByYou: taggedByYouCount,
          total: complaints.length,
        };

        console.log('Final Stats:', newStats);
        setStats(newStats);
        console.log('Stats updated successfully!');
        
      } catch (error) {
        console.error('? Error fetching stats:', error);
        console.error('Error details:', {
          message: error instanceof Error ? error.message : 'Unknown error',
          stack: error instanceof Error ? error.stack : undefined
        });
      } finally {
        if (isInitial) {
          setLoading(false);
          setIsInitialLoad(false);
        } else {
          setRefreshing(false);
        }
        console.log('Loading set to false');
        console.log('=== Disposition Page Stats Fetch Completed ===');
      }
    };

    fetchStats(true);
  }, [session]);

  // Auto-refresh stats every 30 seconds
  useEffect(() => {
    if (!session?.user?.fullName) return;

    const intervalId = setInterval(() => {
      const fetchStats = async () => {
        console.log('=== Auto-refreshing Disposition Stats ===');

        try {
          setRefreshing(true);
          
          // Fetch all complaints data via API route with no cache
          const response = await fetch("/api/complaints", {
            cache: 'no-store',
            headers: {
              'Cache-Control': 'no-cache'
            }
          });
          
          if (!response.ok) {
            const errorText = await response.text();
            console.error('API Error Response:', errorText);
            return;
          }
          
          const complaints = await response.json();
          const agentName = session.user.fullName;

          // Calculate Tagged to You count
          const taggedToYouCount = complaints.filter((complaint: any) => {
            if (!complaint.meta || complaint.meta.length === 0) return false;
            const lastMeta = complaint.meta[complaint.meta.length - 1];
            const lastMetaData = Object.values(lastMeta)[0] as any;
            return lastMetaData?.tagged_to && lastMetaData.tagged_to.includes(agentName);
          }).length;

          // Calculate Completed by You count
          const completedByYouCount = complaints.filter((complaint: any) => {
            const hasCompleted = complaint.meta?.some((metaObj: any) => {
              const meta = Object.values(metaObj)[0] as any;
              return meta.agent_name === agentName && 
                     (meta.comment === "Done" || meta.comment?.toLowerCase().includes("done"));
            });
            return hasCompleted;
          }).length;

          // Calculate Tagged by You count
          const taggedByYouCount = complaints.filter((complaint: any) => {
            const hasTagged = complaint.meta?.some((metaObj: any) => {
              const meta = Object.values(metaObj)[0] as any;
              return meta.agent_name === agentName && meta.tagged_to;
            });
            return hasTagged;
          }).length;

          const newStats = {
            taggedToYou: taggedToYouCount,
            completedByYou: completedByYouCount,
            taggedByYou: taggedByYouCount,
            total: complaints.length,
          };

          setStats(newStats);
        } catch (error) {
          console.error('Error auto-refreshing stats:', error);
        } finally {
          setRefreshing(false);
        }
      };

      fetchStats();
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(intervalId);
  }, [session]);

  const quickLinks = [
    {
      title: "Tagged to You",
      description: "View and manage complaints assigned to you",
      icon: TagIcon,
      href: "/dashboard/tagged-to-you",
      gradient: "from-blue-600 to-cyan-600",
      count: loading ? "..." : stats.taggedToYou.toString(),
      color: "text-blue-400",
    },
    {
      title: "Completed By You",
      description: "Review complaints you have completed",
      icon: CheckCircleIcon,
      href: "/dashboard/completed-by",
      gradient: "from-green-600 to-emerald-600",
      count: loading ? "..." : stats.completedByYou.toString(),
      color: "text-green-400",
    },
    {
      title: "Tagged by You",
      description: "Track complaints you delegated to others",
      icon: UserCircleIcon,
      href: "/dashboard/tagged-by-me",
      gradient: "from-purple-600 to-pink-600",
      count: loading ? "..." : stats.taggedByYou.toString(),
      color: "text-purple-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
            Disposition Form
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {session?.user?.fullName ? `Welcome back, ${session.user.fullName}!` : "Manage customer complaints and track resolutions"}
          </p>
        </div>
        <div className="hidden md:flex items-center space-x-4">
          {refreshing && (
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-orange-500"></div>
              <span>Refreshing...</span>
            </div>
          )}
          <div className="text-right">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Total Complaints
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">
              {loading ? (
                <span className="animate-pulse">...</span>
              ) : (
                stats.total
              )}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Quick Stats Overview */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
      >
        <div className="bg-white dark:bg-slate-800/95 rounded-2xl border border-slate-200 dark:border-slate-700/50 shadow-lg backdrop-blur-xl">
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center">
                <ClockIcon className="h-8 w-8 text-slate-500 dark:text-slate-400 mx-auto mb-2" />
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                  Pending
                </p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {loading ? "..." : stats.taggedToYou}
                </p>
              </div>
              <div className="text-center">
                <CheckCircleIcon className="h-8 w-8 text-slate-500 dark:text-slate-400 mx-auto mb-2" />
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                  Completed
                </p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {loading ? "..." : stats.completedByYou}
                </p>
              </div>
              <div className="text-center">
                <UserCircleIcon className="h-8 w-8 text-slate-500 dark:text-slate-400 mx-auto mb-2" />
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                  Delegated
                </p>
                <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {loading ? "..." : stats.taggedByYou}
                </p>
              </div>
              <div className="text-center">
                <ChartBarIcon className="h-8 w-8 text-slate-500 dark:text-slate-400 mx-auto mb-2" />
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                  Total
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-200">
                  {loading ? "..." : stats.total}
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Quick Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {quickLinks.map((link, index) => (
          <motion.div
            key={link.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + index * 0.1 }}
            whileHover={{ scale: 1.05, y: -5 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => router.push(link.href)}
            className="cursor-pointer"
          >
            <Card className="h-full hover:shadow-2xl hover:shadow-slate-900/10 dark:hover:shadow-slate-900/50 transition-all duration-300 border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/50">
              <CardContent className="p-6">
                <div
                  className={`w-16 h-16 bg-gradient-to-br ${link.gradient} rounded-2xl flex items-center justify-center mb-4 shadow-lg`}
                >
                  <link.icon className="h-9 w-9 text-white" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  {link.title}
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm mb-6">
                  {link.description}
                </p>
                <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Total</p>
                    <span className={`text-3xl font-bold ${link.color}`}>
                      {link.count}
                    </span>
                  </div>
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/50 dark:hover:bg-slate-700 transition-colors">
                    <svg
                      className="w-5 h-5 text-slate-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* How to Use Section */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <Card className="bg-white/95 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700">
          <CardHeader>
            <CardTitle className="text-2xl text-slate-900 dark:text-white">
              About Disposition Form
            </CardTitle>
            <CardDescription className="text-slate-600 dark:text-slate-400">
              How to use the complaint management system
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-start space-x-4 p-4 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-colors">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white text-lg font-bold">1</span>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-2 text-lg">
                  Tagged to You
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  When a complaint is assigned to you, it will appear in "Tagged to You".
                  You can view details, add comments, set timelines, and tag others if needed.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-4 p-4 rounded-lg bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20 hover:bg-green-100 dark:hover:bg-green-500/20 transition-colors">
              <div className="w-10 h-10 bg-gradient-to-br from-green-600 to-emerald-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white text-lg font-bold">2</span>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-2 text-lg">
                  Mark as Complete
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Once you've resolved a complaint, mark it as "Done". It will then
                  appear in your "Completed By You" section for reference and tracking.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-4 p-4 rounded-lg bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 hover:bg-purple-100 dark:hover:bg-purple-500/20 transition-colors">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-pink-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white text-lg font-bold">3</span>
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-2 text-lg">
                  Delegate Work
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  If you need to assign a complaint to another team member, use the
                  tagging feature. Track all your delegated work in "Tagged by You".
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

