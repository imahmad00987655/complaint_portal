"use client";

import { useMemo, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  Squares2X2Icon,
  UsersIcon,
  ClipboardDocumentListIcon,
  PencilSquareIcon,
  CalendarDaysIcon,
  DocumentTextIcon,
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  XMarkIcon,
  TagIcon,
  CheckCircleIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline";

const collapsedButtonBase =
  "flex items-center justify-center w-12 h-12 rounded-2xl transition-all";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  const menuItems = useMemo(
    () => [
      {
        name: "Dashboard",
        description: "Overview & quick stats",
        href: "/dashboard",
        icon: Squares2X2Icon,
      },
      {
        name: "Disposition Center",
        description: "Manage disposition workflows",
        href: "/dashboard/disposition",
        icon: ClipboardDocumentListIcon,
      },
      {
        name: "Tagged to You",
        description: "Complaints assigned to you",
        href: "/dashboard/tagged-to-you",
        icon: TagIcon,
      },
      {
        name: "Completed By You",
        description: "Track completed complaints",
        href: "/dashboard/completed-by",
        icon: CheckCircleIcon,
      },
      {
        name: "Tagged by You",
        description: "Delegations you have made",
        href: "/dashboard/tagged-by-me",
        icon: UserCircleIcon,
      },
    ],
    []
  );

  const collapsedIcons = [
    { icon: Squares2X2Icon, href: "/dashboard" },
    { icon: UsersIcon, href: "/dashboard/disposition" },
    { icon: ClipboardDocumentListIcon, href: "/dashboard/tagged-to-you" },
    { icon: PencilSquareIcon, href: "/dashboard/completed-by" },
    { icon: CalendarDaysIcon, href: "/dashboard/tagged-by-me" },
    { icon: DocumentTextIcon, href: "/dashboard/disposition" },
  ];

  const handleNavigation = (href: string) => {
    setIsPanelOpen(false);
    router.push(href);
  };

  const handleLogout = async () => {
    // Use current origin for callback URL - user will be redirected to login on same host
    // Must use absolute URL to prevent NextAuth from using NEXTAUTH_URL (which might be localhost)
    if (typeof window !== "undefined") {
      const callbackUrl = `${window.location.origin}/login`;
      // Sign out without redirect first, then manually redirect to ensure correct URL
      await signOut({ 
        callbackUrl: callbackUrl,
        redirect: false 
      });
      // Manually redirect to ensure we use the current origin, not NEXTAUTH_URL
      window.location.href = callbackUrl;
    } else {
      // Fallback for SSR - but this shouldn't happen in client component
      signOut({ callbackUrl: "/login" });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      {/* Collapsed Sidebar */}
      <div className="fixed left-0 top-0 h-full z-40 flex">
        <div className="hidden lg:flex flex-col items-center justify-between py-6 px-3 w-20 bg-white/5 dark:bg-slate-900/80 backdrop-blur-xl border-r border-white/10 dark:border-slate-700/50">
          <div className="flex flex-col items-center space-y-6">
            <button
              onClick={() => setIsPanelOpen(true)}
              className={`${collapsedButtonBase} bg-gradient-to-r from-indigo-500 to-blue-500 text-white shadow-lg hover:shadow-xl`}
            >
              <Bars3Icon className="h-6 w-6" />
            </button>
            <div className="h-px w-10 bg-white/10 dark:bg-slate-600/50" />
            <div className="flex flex-col items-center space-y-5">
              {collapsedIcons.map(({ icon: Icon, href }, index) => {
                const isActive = pathname === href;
                return (
                  <button
                    key={`${href}-${index}`}
                    onClick={() => handleNavigation(href)}
                    className={`${collapsedButtonBase} ${
                      isActive
                        ? "bg-gradient-to-br from-indigo-500 to-blue-500 text-white shadow-lg"
                        : "text-slate-300 dark:text-slate-400 hover:text-white dark:hover:text-slate-200 hover:bg-white/10 dark:hover:bg-slate-700/50"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center justify-center w-14 h-14 rounded-2xl border border-red-500/40 dark:border-red-600/50 text-red-400 dark:text-red-500 hover:bg-red-500/10 dark:hover:bg-red-900/20 transition-all"
          >
            <ArrowRightOnRectangleIcon className="h-6 w-6" />
          </button>
        </div>

        {/* Mobile trigger */}
        <div className="lg:hidden flex flex-col items-center justify-start py-4 px-3 w-16 bg-white/5 dark:bg-slate-900/80 backdrop-blur-xl border-r border-white/10 dark:border-slate-700/50">
          <button
            onClick={() => setIsPanelOpen(true)}
            className={`${collapsedButtonBase} bg-gradient-to-r from-indigo-500 to-blue-500 text-white shadow-lg`}
          >
            <Bars3Icon className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* Expandable Panel */}
      <AnimatePresence>
        {isPanelOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-40"
              onClick={() => setIsPanelOpen(false)}
            />
            <motion.aside
              initial={{ x: -360 }}
              animate={{ x: 0 }}
              exit={{ x: -360 }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="fixed left-0 top-0 h-full w-[320px] sm:w-[360px] z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-r border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col"
            >
              <div className="px-6 py-6 border-b border-slate-200 dark:border-slate-700">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-500 text-white shadow-lg mb-4">
                      <Squares2X2Icon className="h-6 w-6" />
                    </div>
                    <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                      Complaints Portal
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Streamline customer resolutions
                    </p>
                  </div>
                  <button
                    onClick={() => setIsPanelOpen(false)}
                    className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
                {menuItems.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <button
                      key={item.name}
                      onClick={() => handleNavigation(item.href)}
                      className={`w-full text-left rounded-2xl border transition-all p-4 flex items-start gap-4 ${
                        isActive
                          ? "border-indigo-500/40 bg-indigo-500/10 dark:bg-indigo-500/20 shadow-lg"
                          : "border-slate-200 dark:border-slate-700 hover:border-indigo-500/40 hover:bg-indigo-500/5 dark:hover:bg-indigo-500/10"
                      }`}
                    >
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                          isActive
                            ? "bg-gradient-to-br from-indigo-500 to-blue-500 text-white shadow-lg"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        <item.icon className="h-6 w-6" />
                      </span>
                      <span className="flex-1">
                        <span
                          className={`text-sm font-semibold ${
                            isActive ? "text-slate-900 dark:text-white" : "text-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {item.name}
                        </span>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                          {item.description}
                        </p>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="px-6 py-6 border-t border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex items-center gap-3 p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 text-white flex items-center justify-center font-semibold">
                    {session?.user?.fullName?.charAt(0)?.toUpperCase() ||
                      session?.user?.name?.charAt(0)?.toUpperCase() ||
                      "U"}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {session?.user?.fullName || session?.user?.name || "User"}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {(session?.user as any)?.role || "Support Agent"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl border border-red-200 dark:border-red-800 text-red-500 dark:text-red-400 py-3 hover:bg-red-50 dark:hover:bg-red-900/20 transition font-semibold"
                >
                  <ArrowRightOnRectangleIcon className="h-5 w-5" />
                  Logout
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="lg:ml-20 pt-10 pb-10 px-4 lg:px-6 transition-all duration-300">
        <div className="w-full pt-8 lg:pt-4">
          <div className="flex items-center justify-end mb-6">
            <ThemeToggle />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

