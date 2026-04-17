import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db-mysql";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { commentId, countdownSeconds } = body;

    if (!commentId || countdownSeconds === undefined) {
      return NextResponse.json(
        { status: "error", message: "Missing required parameters" },
        { status: 400 }
      );
    }

    // Update countdown_seconds for the comment
    await pool.execute(
      `UPDATE comments 
       SET countdown_seconds = ? 
       WHERE id = ?`,
      [countdownSeconds, commentId]
    );

    return NextResponse.json({
      status: "success",
      message: "Countdown updated successfully",
    });
  } catch (error: any) {
    console.error("Error updating countdown:", error);
    return NextResponse.json(
      { 
        status: "error", 
        message: error?.message || "Error updating countdown"
      },
      { status: 500 }
    );
  }
}

