import { NextResponse } from "next/server";
import pool from "@/lib/db-mysql";
import { connectSQLServer } from "@/lib/db-sqlserver";

export async function GET() {
  try {
    // First, fetch user codes from MySQL tagged_users table
    const [taggedUserRows] = await pool.execute(
      `SELECT user_code, display_order 
       FROM tagged_users 
       WHERE is_active = 1 
       ORDER BY display_order ASC`
    );

    const taggedUserCodes = (taggedUserRows as any[]).map((row) => row.user_code);
    
    if (taggedUserCodes.length === 0) {
      console.warn("No active tagged users found in database");
      return NextResponse.json({ taggedUsers: [] });
    }

    // Then fetch full names from SQL Server using those codes
    const sqlServerPool = await connectSQLServer();
    
    const codesString = taggedUserCodes.join(", ");
    const result = await sqlServerPool.request().query(`
      SELECT code, FullName 
      FROM [Rizwan].[dbo].[vwUsers] 
      WHERE code IN (${codesString})
      ORDER BY code
    `);

    await sqlServerPool.close();

    const taggedUsers = result.recordset.map((row: any) => ({
      code: row.code,
      fullName: row.FullName,
    }));

    console.log(`Fetched ${taggedUsers.length} tagged users from database`);

    return NextResponse.json({ taggedUsers });
  } catch (error: any) {
    console.error("Error fetching tagged users:", error);
    console.error("Error details:", {
      message: error?.message,
      code: error?.code,
      sqlMessage: error?.sqlMessage,
    });
    return NextResponse.json(
      { 
        error: "Failed to fetch tagged users",
        message: error?.sqlMessage || error?.message,
      },
      { status: 500 }
    );
  }
}

