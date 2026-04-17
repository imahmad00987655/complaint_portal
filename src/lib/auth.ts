import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import sql from "mssql";

// SQL Server configuration
const sqlConfig = {
  server: process.env.SQLSERVER_HOST || "192.168.1.6",
  port: parseInt(process.env.SQLSERVER_PORT || "1433"),
  user: process.env.SQLSERVER_USER || "Rizwan",
  password: process.env.SQLSERVER_PASSWORD || "cs786",
  database: process.env.SQLSERVER_DATABASE || "Rizwan",
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
};

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          throw new Error("Username and password are required");
        }

        try {
          // Connect to SQL Server
          const pool = await sql.connect(sqlConfig);

          // Query user
          const result = await pool
            .request()
            .input("username", sql.VarChar, credentials.username)
            .input("password", sql.VarChar, credentials.password)
            .query(`
              SELECT LoginName, FullName, code 
              FROM [Rizwan].[dbo].[vwUsers]
              WHERE LoginName = @username AND LoginPassword = @password
            `);

          await pool.close();

          if (result.recordset.length > 0) {
            const user = result.recordset[0];
            return {
              id: user.code.toString(),
              name: user.FullName,
              email: user.LoginName,
              code: user.code,
              fullName: user.FullName, // Add fullName explicitly
            };
          }

          return null;
        } catch (error) {
          console.error("Authentication error:", error);
          throw new Error("Authentication failed");
        }
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.code = user.code;
        const fullName = user.fullName || user.name;
        token.fullName = fullName ?? undefined; // Add fullName to token, convert null to undefined
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).code = token.code;
        (session.user as any).fullName = token.fullName; // Add fullName to session
      }
      return session;
    },
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET,
};

