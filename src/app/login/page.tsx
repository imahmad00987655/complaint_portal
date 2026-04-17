"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { UserIcon, LockClosedIcon } from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });

      if (result?.error) {
        toast.error("Invalid username or password");
      } else {
        toast.success("Login successful!");
        router.push("/dashboard");
      }
    } catch (error) {
      toast.error("An error occurred during login");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-6 overflow-hidden bg-[#f3f6ff]">
      {/* Atmosphere */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-48 -right-28 w-[28rem] h-[28rem] bg-[#0b2f6f]/12 rounded-full blur-3xl animate-blob"></div>
        <div className="absolute -bottom-56 -left-36 w-[34rem] h-[34rem] bg-[#e31e24]/12 rounded-full blur-3xl animate-blob animation-delay-2000"></div>
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[26rem] h-[26rem] bg-[#fdb714]/14 rounded-full blur-3xl animate-blob animation-delay-4000"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.75),_rgba(243,246,255,0))]"></div>
        <div className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-white/80 via-white/40 to-transparent"></div>
        <div className="absolute inset-0 bg-molty-diagonal opacity-60"></div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative w-full max-w-5xl z-10"
      >
        <div className="grid md:grid-cols-2 gap-0 rounded-[2.5rem] overflow-hidden bg-white/95 backdrop-blur-xl border border-white/70 shadow-[0_45px_100px_-55px_rgba(11,47,111,0.5)]">
          {/* Brand panel */}
          <div className="relative bg-gradient-to-br from-[#0b2f6f] via-[#123d87] to-[#0d2f6f] text-white">
            <div className="absolute inset-0 bg-molty-overlay mix-blend-soft-light"></div>
            <div className="absolute -top-24 right-10 w-48 h-48 rounded-full bg-[#fdb714]/18 blur-3xl animate-float-slow"></div>
            <div className="absolute bottom-8 left-8 w-28 h-28 rounded-[2rem] border border-white/20 rotate-12 opacity-55"></div>
            <div className="absolute bottom-8 right-8 w-16 h-16 rounded-full border border-white/15"></div>

            <div className="relative z-10 flex h-full flex-col p-8 md:p-10 gap-8">
              <motion.div
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2, duration: 0.6, ease: "easeOut" }}
                className="flex items-center gap-3"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-2 ring-white/15">
                  <span className="text-xl font-black tracking-tight">M</span>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.4em] text-white/70">
                    Master MoltyFoam
                  </p>
                  <p className="text-base font-semibold text-white">
                    Customer Care Division
                  </p>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35, duration: 0.6, ease: "easeOut" }}
                className="space-y-4"
              >
                <h1 className="text-[2.25rem] md:text-4xl font-extrabold leading-snug tracking-tight">
                  Complaints & Experience Excellence Portal
                </h1>
                <p className="text-sm md:text-base text-white/80 leading-relaxed">
                  Designed for our teams across Pakistan to resolve concerns,
                  elevate service quality, and keep the Master MoltyFoam promise
                  of restful comfort alive.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45, duration: 0.6, ease: "easeOut" }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                {[
                  { label: "Service Regions", value: "36+" },
                  { label: "Resolution Rate", value: "92%" },
                  { label: "Response Window", value: "< 4h" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl bg-white/12 border border-white/10 px-3 py-4 backdrop-blur-sm"
                  >
                    <p className="text-xl font-bold">{item.value}</p>
                    <p className="text-[0.65rem] uppercase tracking-wide text-white/70">
                      {item.label}
                    </p>
                  </div>
                ))}
              </motion.div>

              <motion.ul
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.55, duration: 0.6, ease: "easeOut" }}
                className="space-y-2 text-xs md:text-sm text-white/80"
              >
                {[
                  "Centralized case tracking with smart escalation flows",
                  "Live dashboards for QA, Sales & Retail leadership",
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-3">
                    <span className="mt-1 inline-flex h-2 w-2 rounded-full bg-[#fdb714]"></span>
                    <span>{feature}</span>
                  </li>
                ))}
              </motion.ul>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65, duration: 0.6, ease: "easeOut" }}
                className="mt-auto rounded-2xl bg-white/10 border border-white/15 px-5 py-4 backdrop-blur-sm"
              >
                <p className="text-sm font-medium text-white/85">
                  "Comfort without compromise, service without delay."
                </p>
                <p className="text-[0.65rem] text-white/60 mt-1">
                  Master MoltyFoam · Since 1963
                </p>
              </motion.div>
            </div>
          </div>

          {/* Form */}
          <div className="relative bg-white">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(11,47,111,0.12),_transparent_65%)]"></div>
            <div className="absolute top-0 right-0 h-36 w-36 translate-x-16 -translate-y-16 rounded-full bg-[#e31e24]/10 blur-3xl"></div>
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 h-24 w-56 rounded-full bg-gradient-to-r from-[#f9d77a]/40 via-[#ffe8ac]/20 to-transparent blur-3xl"></div>

            <div className="relative z-10 h-full p-7 md:p-9 flex flex-col">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.6, ease: "easeOut" }}
                className="mb-8"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-[#e7ecff] bg-[#f8faff] px-3 py-1.5 text-[0.7rem] font-semibold text-[#0b2f6f]/80 uppercase tracking-[0.28em]">
                  Secure Login
                </div>
                <h2 className="mt-5 text-2xl md:text-3xl font-bold tracking-tight text-[#0b2f6f]">
                  Welcome Back
                </h2>
                <p className="mt-2 text-xs md:text-sm text-[#4b5a7d]">
                  Use your corporate Master MoltyFoam credentials to continue.
                </p>
              </motion.div>

              <motion.form
                onSubmit={handleSubmit}
                className="space-y-6"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.6, ease: "easeOut" }}
              >
                <div>
                  <label className="block text-sm font-medium text-[#0b2f6f]/80 mb-2">
                    Username
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#98a4c5]">
                      <UserIcon className="h-5 w-5" />
                    </div>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      className="w-full pl-12 pr-4 py-3 rounded-xl border border-[#d9e2ff] bg-white text-[#112750] placeholder-[#8c9bc2] focus:outline-none focus:ring-2 focus:ring-[#fdb714]/60 focus:border-[#fdb714] transition-all"
                      placeholder="Enter your username"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0b2f6f]/80 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#98a4c5]">
                      <LockClosedIcon className="h-5 w-5" />
                    </div>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full pl-12 pr-4 py-3 rounded-xl border border-[#d9e2ff] bg-white text-[#112750] placeholder-[#8c9bc2] focus:outline-none focus:ring-2 focus:ring-[#fdb714]/60 focus:border-[#fdb714] transition-all"
                      placeholder="Enter your password"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[0.7rem] text-[#576790]">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="rounded border-[#c5d2ff] text-[#e31e24] focus:ring-[#e31e24]/60"
                    />
                    Remember me
                  </label>
                  <button
                    type="button"
                    className="font-semibold text-[#0b2f6f] hover:text-[#123d87] transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>

                <motion.button
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5, duration: 0.6, ease: "easeOut" }}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#e31e24] via-[#f23a41] to-[#fdb714] text-white font-semibold shadow-[0_18px_40px_-18px_rgba(227,30,36,0.5)] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <svg
                        className="animate-spin h-5 w-5 text-white"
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
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
                        />
                      </svg>
                      <span>Sign In</span>
                    </>
                  )}
                </motion.button>
              </motion.form>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.55, duration: 0.6, ease: "easeOut" }}
                className="mt-6 rounded-2xl border border-[#e7ecff] bg-[#f8faff] px-4 py-3"
              >
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.25em] text-[#0b2f6f]/70">
                  Support Desk
                </p>
                <p className="mt-2 text-xs text-[#4b5a7d] leading-relaxed">
                  Need help? Email{" "}
                  <span className="font-semibold text-[#0b2f6f]">
                    support@mastermoltyfoam.com
                  </span>{" "}
                  or dial extension 221 (Mon–Sat · 9am–9pm).
                </p>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Footer text */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.6, ease: "easeOut" }}
          className="text-center mt-6 text-[#52619a] text-sm"
        >
          Master MoltyFoam Complaints Management Portal © 2024
        </motion.p>
      </motion.div>

      <style jsx>{`
        @keyframes blob {
          0% {
            transform: translate(0px, 0px) scale(1);
          }
          33% {
            transform: translate(26px, -40px) scale(1.08);
          }
          66% {
            transform: translate(-18px, 24px) scale(0.94);
          }
          100% {
            transform: translate(0px, 0px) scale(1);
          }
        }
        .animate-blob {
          animation: blob 18s ease-in-out infinite;
        }
        .animation-delay-2000 {
          animation-delay: 6s;
        }
        .animation-delay-4000 {
          animation-delay: 12s;
        }
        @keyframes floatSlow {
          0% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-12px);
          }
          100% {
            transform: translateY(0px);
          }
        }
        .animate-float-slow {
          animation: floatSlow 9s ease-in-out infinite;
        }
        .bg-molty-diagonal {
          background-image: linear-gradient(
              135deg,
              rgba(11, 47, 111, 0.08) 0%,
              rgba(11, 47, 111, 0.08) 24%,
              transparent 24%,
              transparent 50%,
              rgba(227, 30, 36, 0.06) 50%,
              rgba(227, 30, 36, 0.06) 74%,
              transparent 74%,
              transparent 100%
            );
          background-size: 36px 36px;
        }
        .bg-molty-overlay {
          background-image: radial-gradient(
              circle at 20% 20%,
              rgba(253, 183, 20, 0.28),
              transparent 45%
            ),
            radial-gradient(
              circle at 80% 15%,
              rgba(255, 255, 255, 0.35),
              transparent 55%
            ),
            radial-gradient(
              circle at 50% 85%,
              rgba(227, 30, 36, 0.25),
              transparent 55%
            );
        }
      `}</style>
    </div>
  );
}

