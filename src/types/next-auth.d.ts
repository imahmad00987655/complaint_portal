import NextAuth from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      code?: number;
      fullName?: string; // Add fullName to Session
    };
  }

  interface User {
    code?: number;
    fullName?: string; // Add fullName to User
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    code?: number;
    fullName?: string; // Add fullName to JWT
  }
}

