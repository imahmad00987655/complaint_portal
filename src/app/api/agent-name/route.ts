import { NextRequest, NextResponse } from "next/server";
import { connectSQLServer, sql } from "@/lib/db-sqlserver";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userNo = searchParams.get("user_no");

    if (!userNo) {
      return NextResponse.json(
        { error: "User number not provided" },
        { status: 400 }
      );
    }

    const pool = await connectSQLServer();
    
    const result = await pool
      .request()
      .input("userNo", sql.VarChar, userNo)
      .query(`
        SELECT FullName 
        FROM [Rizwan].[dbo].[vwUsers] 
        WHERE code = @userNo
      `);

    await pool.close();

    if (result.recordset.length > 0) {
      return NextResponse.json({ fullName: result.recordset[0].FullName });
    } else {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }
  } catch (error) {
    console.error("Error fetching agent name:", error);
    return NextResponse.json(
      { error: "Database error occurred" },
      { status: 500 }
    );
  }
}

