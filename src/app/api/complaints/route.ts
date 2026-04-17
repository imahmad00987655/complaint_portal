import { NextRequest, NextResponse } from "next/server";

// Force dynamic rendering - prevent Next.js from caching this route
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const primaryEndpoint =
      process.env.API_ENDPOINT ||
      "http://192.168.1.209:6007/merge_callcenter_data";

    // New secondary endpoint for extra fields (IssueInMatress, DecisionManagement, etc.)
    const secondaryEndpoint =
      process.env.REPORT_API_ENDPOINT ||
      "http://192.168.1.209:6004/callcenterreportdata";

    // Add timestamp to prevent any caching
    const timestamp = Date.now();
    const primaryUrl = `${primaryEndpoint}?t=${timestamp}`;

    const primaryResponse = await fetch(primaryUrl, {
      cache: "no-store",
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });

    if (!primaryResponse.ok) {
      throw new Error("Failed to fetch complaints data from primary API");
    }

    const primaryData: any[] = await primaryResponse.json();

    // Try to fetch secondary data; if it fails, we still return primaryData
    try {
      const secondaryUrl = `${secondaryEndpoint}?t=${timestamp}`;
      const secondaryResponse = await fetch(secondaryUrl, {
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      });

      if (secondaryResponse.ok) {
        const secondaryData: any[] = await secondaryResponse.json();

        // Build a map from CmpNo -> extra fields from secondary API
        const extraByCmpNo = new Map<
          string,
          { IssueInMatress?: string; DecisionManagement?: string }
        >();

        for (const row of secondaryData) {
          const cmpNo = String((row as any).CmpNo ?? "").trim();
          if (!cmpNo) continue;

          extraByCmpNo.set(cmpNo, {
            IssueInMatress: (row as any).IssueInMatress,
            DecisionManagement: (row as any).DecisionManagement,
          });
        }

        // Merge extra fields into primaryData without overwriting existing text
        for (const complaint of primaryData) {
          const cmpNo = String((complaint as any).CmpNo ?? "").trim();
          if (!cmpNo) continue;

          const extra = extraByCmpNo.get(cmpNo);
          if (extra) {
            // Attach new fields as-is for detailed view
            if (extra.IssueInMatress != null) {
              (complaint as any).IssueInMatress = extra.IssueInMatress;
            }
            if (extra.DecisionManagement != null) {
              (complaint as any).DecisionManagement = extra.DecisionManagement;
            }
          }
        }
      } else {
        console.error(
          "Secondary complaints report API returned non-OK:",
          secondaryResponse.status,
          secondaryResponse.statusText
        );
      }
    } catch (secondaryError) {
      console.error(
        "Error fetching or merging data from secondary complaints report API:",
        secondaryError
      );
      // Continue with primaryData only
    }

    // Return response with no-cache headers
    return NextResponse.json(primaryData, {
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
        Pragma: "no-cache",
        Expires: "0",
        "X-Timestamp": timestamp.toString(),
      },
    });
  } catch (error) {
    console.error("Error fetching complaints:", error);
    return NextResponse.json(
      { error: "Failed to fetch complaints data" },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    );
  }
}

