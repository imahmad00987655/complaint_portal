import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db-mysql";

// Helper function to format datetime to Pakistan timezone with AM/PM
function formatDateTimePakistan(datetime: string | Date): string {
  try {
    const date = typeof datetime === 'string' ? new Date(datetime) : datetime;
    
    // Convert to Pakistan timezone (Asia/Karachi)
    const pakistanTime = new Date(date.toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
    
    // Format date as DD/MM/YYYY
    const day = String(pakistanTime.getDate()).padStart(2, "0");
    const month = String(pakistanTime.getMonth() + 1).padStart(2, "0");
    const year = pakistanTime.getFullYear();
    const formattedDate = `${day}/${month}/${year}`;
    
    // Format time in AM/PM
    const hours = pakistanTime.getHours();
    const minutes = pakistanTime.getMinutes();
    const seconds = pakistanTime.getSeconds();
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    const formattedTime = `${String(displayHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} ${period}`;
    
    return `${formattedDate} ${formattedTime}`;
  } catch (error) {
    return datetime.toString();
  }
}

// Helper function to get current Pakistan time as MySQL datetime string
function getPakistanDateTime(): string {
  const now = new Date();
  const pakistanTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
  
  const year = pakistanTime.getFullYear();
  const month = String(pakistanTime.getMonth() + 1).padStart(2, "0");
  const day = String(pakistanTime.getDate()).padStart(2, "0");
  const hours = String(pakistanTime.getHours()).padStart(2, "0");
  const minutes = String(pakistanTime.getMinutes()).padStart(2, "0");
  const seconds = String(pakistanTime.getSeconds()).padStart(2, "0");
  
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

// GET: Check if a complaint is seen by an agent
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const complaintId = searchParams.get("complaint_id");
    const agentName = searchParams.get("agent_name");

    if (!complaintId) {
      return NextResponse.json(
        { status: "error", message: "Missing complaint_id" },
        { status: 400 }
      );
    }

    if (!agentName) {
      return NextResponse.json(
        { status: "error", message: "Missing agent_name" },
        { status: 400 }
      );
    }

    // Check if complaint is seen by this agent
    const [rows] = await pool.execute(
      `SELECT id, seen_at, created_at, updated_at
       FROM seen_status 
       WHERE complaint_id = ? AND agent_name = ? 
       LIMIT 1`,
      [complaintId, agentName]
    );

    const seenRecords = rows as any[];
    const isSeen = seenRecords.length > 0;

    if (isSeen) {
      const record = seenRecords[0];
      return NextResponse.json({
        status: "success",
        isSeen: true,
        seenAt: formatDateTimePakistan(record.seen_at),
        seenAtRaw: record.seen_at,
        createdAt: formatDateTimePakistan(record.created_at),
        updatedAt: formatDateTimePakistan(record.updated_at),
      });
    }

    return NextResponse.json({
      status: "success",
      isSeen: false,
      seenAt: null,
    });
  } catch (error: any) {
    console.error("Error checking seen status:", error);
    return NextResponse.json(
      {
        status: "error",
        message: error?.sqlMessage || error?.message || "Error checking seen status",
      },
      { status: 500 }
    );
  }
}

// POST: Mark a complaint as seen
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { complaint_id, agent_name } = body;

    if (!complaint_id || !agent_name) {
      return NextResponse.json(
        { status: "error", message: "Missing complaint_id or agent_name" },
        { status: 400 }
      );
    }

    // Get Pakistan timezone datetime
    const pakistanDateTime = getPakistanDateTime();

    // Insert or update seen status (using INSERT ... ON DUPLICATE KEY UPDATE)
    await pool.execute(
      `INSERT INTO seen_status (complaint_id, agent_name, seen_at, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE 
         seen_at = ?,
         updated_at = ?`,
      [complaint_id, agent_name, pakistanDateTime, pakistanDateTime, pakistanDateTime, pakistanDateTime, pakistanDateTime]
    );

    return NextResponse.json({
      status: "success",
      message: "Complaint marked as seen",
      seenAt: formatDateTimePakistan(pakistanDateTime),
    });
  } catch (error: any) {
    console.error("Error marking complaint as seen:", error);
    return NextResponse.json(
      {
        status: "error",
        message: error?.sqlMessage || error?.message || "Error marking complaint as seen",
      },
      { status: 500 }
    );
  }
}

// DELETE: Unmark a complaint as seen (optional - if needed)
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const complaintId = searchParams.get("complaint_id");
    const agentName = searchParams.get("agent_name");

    if (!complaintId || !agentName) {
      return NextResponse.json(
        { status: "error", message: "Missing complaint_id or agent_name" },
        { status: 400 }
      );
    }

    await pool.execute(
      `DELETE FROM seen_status 
       WHERE complaint_id = ? AND agent_name = ?`,
      [complaintId, agentName]
    );

    return NextResponse.json({
      status: "success",
      message: "Complaint unmarked as seen",
    });
  } catch (error: any) {
    console.error("Error unmarking complaint as seen:", error);
    return NextResponse.json(
      {
        status: "error",
        message: error?.sqlMessage || error?.message || "Error unmarking complaint as seen",
      },
      { status: 500 }
    );
  }
}

