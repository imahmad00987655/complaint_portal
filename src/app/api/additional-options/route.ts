import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db-mysql";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const commentTypeId = searchParams.get("comment_type_id");

    if (!commentTypeId) {
      return NextResponse.json(
        { status: "error", message: "Missing comment_type_id" },
        { status: 400 }
      );
    }

    // Fetch additional options from database
    const [rows] = await pool.execute(
      `SELECT id, option_text
       FROM additional_options 
       WHERE comment_type_id = ? AND is_active = 1 
       ORDER BY display_order ASC`,
      [commentTypeId]
    );

    const options = (rows as any[]).map((row) => row.option_text);

    return NextResponse.json({ options });
  } catch (error) {
    console.error("Error fetching additional options:", error);
    return NextResponse.json(
      { status: "error", message: "Error fetching additional options" },
      { status: 500 }
    );
  }
}

