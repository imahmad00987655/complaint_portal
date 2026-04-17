import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db-mysql";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const module = searchParams.get("module") || "complaint";

    console.log("Fetching comment types for module:", module);

    // Test connection first
    try {
      await pool.execute("SELECT 1");
      console.log("Database connection successful");
    } catch (connError: any) {
      console.error("Database connection failed:", connError);
      throw new Error(`Database connection failed: ${connError?.message || connError}`);
    }

    // Check if table exists
    try {
      const result = await pool.execute(
        `SELECT COUNT(*) as count FROM information_schema.tables 
         WHERE table_schema = ? AND table_name = 'comments_types'`,
        [process.env.MYSQL_DATABASE || "callback2"]
      ) as [any[], any];
      const [tableCheck] = result[0];
      console.log("Table check result:", tableCheck);
    } catch (tableError: any) {
      console.warn("Table check failed (might not have permissions):", tableError?.message);
    }

    // Fetch comment types from database - try different table names
    let rows: any[] = [];
    let tableName = "comments_types";
    
    try {
      const result = await pool.execute(
        `SELECT id, comment_text, requires_tagged_user, requires_timeline, auto_timeline, clear_timeline
         FROM \`${tableName}\` 
         WHERE \`module\` = ? AND \`is_active\` = 1 
         ORDER BY \`display_order\` ASC`,
        [module]
      ) as [any[], any];
      rows = result[0];
      console.log(`Comment types fetched from ${tableName}:`, rows.length);
    } catch (tableError: any) {
      console.error(`Error with table ${tableName}:`, tableError?.sqlMessage || tableError?.message);
      // Try alternative table name
      tableName = "comment_types";
      try {
        const result = await pool.execute(
          `SELECT id, comment_text, requires_tagged_user, requires_timeline, auto_timeline, clear_timeline
           FROM \`${tableName}\` 
           WHERE \`module\` = ? AND \`is_active\` = 1 
           ORDER BY \`display_order\` ASC`,
          [module]
        ) as [any[], any];
        rows = result[0];
        console.log(`Comment types fetched from ${tableName}:`, rows.length);
      } catch (altError: any) {
        console.error(`Error with table ${tableName}:`, altError?.sqlMessage || altError?.message);
        throw new Error(`Table not found. Tried: comments_types and comment_types. Error: ${altError?.sqlMessage || altError?.message}`);
      }
    }

    const commentTypes = (rows as any[]).map((row) => ({
      id: row.id,
      value: row.id.toString(),
      label: row.comment_text,
      requiresTaggedUser: Boolean(row.requires_tagged_user === 1),
      requiresTimeline: Boolean(row.requires_timeline === 1),
      autoTimeline: Boolean(row.auto_timeline === 1),
      clearTimeline: Boolean(row.clear_timeline === 1),
    }));

    return NextResponse.json({ commentTypes });
  } catch (error: any) {
    console.error("Error fetching comment types:", error);
    console.error("Error details:", {
      message: error?.message,
      code: error?.code,
      sqlMessage: error?.sqlMessage,
      errno: error?.errno,
      sqlState: error?.sqlState,
    });
    // Return detailed error in development
    const errorMessage = error?.sqlMessage || error?.message || "Error fetching comment types";
    console.error("Full error object:", JSON.stringify(error, Object.getOwnPropertyNames(error)));
    
    return NextResponse.json(
      { 
        status: "error", 
        message: errorMessage,
        error: process.env.NODE_ENV === 'development' ? {
          code: error?.code,
          errno: error?.errno,
          sqlState: error?.sqlState,
          sqlMessage: error?.sqlMessage,
          message: error?.message,
          stack: error?.stack?.split('\n').slice(0, 5).join('\n'),
        } : undefined
      },
      { status: 500 }
    );
  }
}

