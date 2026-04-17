import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db-mysql";

/** Response per complaint: latest tagged_to, total interaction count, first interaction date */
export type LatestTaggedResponse = Record<
  string,
  { tagged_to: string; interaction_count: number; first_interaction_date: string }
>;

/**
 * GET /api/comments/latest-tagged?complaint_ids=id1,id2,id3
 * Returns per complaint: latest tagged_to, interaction count, and first interaction date (for export).
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const complaintIdsParam = searchParams.get("complaint_ids");

    if (!complaintIdsParam || complaintIdsParam.trim() === "") {
      return NextResponse.json({});
    }

    const ids = complaintIdsParam
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);

    if (ids.length === 0) {
      return NextResponse.json({});
    }

    const placeholders = ids.map(() => "?").join(",");

    // 1) Latest tagged_to per complaint
    const [latestRows] = await pool.execute(
      `SELECT c.complaint_id, c.tagged_to
       FROM comments c
       INNER JOIN (
         SELECT complaint_id, MAX(id) AS max_id FROM comments GROUP BY complaint_id
       ) latest ON c.complaint_id = latest.complaint_id AND c.id = latest.max_id
       WHERE c.complaint_id IN (${placeholders})`,
      ids
    );

    // 2) Interaction count per complaint
    const [countRows] = await pool.execute(
      `SELECT complaint_id, COUNT(*) AS interaction_count
       FROM comments
       WHERE complaint_id IN (${placeholders})
       GROUP BY complaint_id`,
      ids
    );

    // 3) First interaction date per complaint (oldest comment by id)
    const [firstRows] = await pool.execute(
      `SELECT c.complaint_id, c.comment_date, c.comment_time
       FROM comments c
       INNER JOIN (
         SELECT complaint_id, MIN(id) AS min_id FROM comments GROUP BY complaint_id
       ) first ON c.complaint_id = first.complaint_id AND c.id = first.min_id
       WHERE c.complaint_id IN (${placeholders})`,
      ids
    );

    const result: LatestTaggedResponse = {};

    for (const id of ids) {
      result[id] = {
        tagged_to: "",
        interaction_count: 0,
        first_interaction_date: "",
      };
    }

    for (const row of latestRows as any[]) {
      const id = String(row.complaint_id ?? "").trim();
      if (id)
        result[id].tagged_to =
          row.tagged_to != null ? String(row.tagged_to).trim() : "";
    }

    for (const row of countRows as any[]) {
      const id = String(row.complaint_id ?? "").trim();
      if (id) result[id].interaction_count = Number(row.interaction_count) || 0;
    }

    const formatFirstDate = (dateStr: string, timeStr: string): string => {
      if (!dateStr) return "";
      try {
        const d = String(dateStr).trim();
        const t = timeStr != null ? String(timeStr).trim() : "";
        if (d === "" || d === "0.0.0") return "";
        const datePart = d.includes("T") ? d.split("T")[0] : d.split(" ")[0];
        if (!datePart || datePart === "0.0.0") return "";
        if (t && t !== "" && t !== "0.0.0") {
          const timePart = t.includes("AM") || t.includes("PM") ? t : `${t} (24h)`;
          return `${datePart} ${timePart}`;
        }
        return datePart;
      } catch {
        return "";
      }
    };

    for (const row of firstRows as any[]) {
      const id = String(row.complaint_id ?? "").trim();
      if (id)
        result[id].first_interaction_date = formatFirstDate(
          row.comment_date ?? "",
          row.comment_time ?? ""
        );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching latest tagged:", error);
    return NextResponse.json(
      { error: "Failed to fetch latest tagged" },
      { status: 500 }
    );
  }
}
