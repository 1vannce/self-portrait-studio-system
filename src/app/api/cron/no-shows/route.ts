import { getCronSecret } from "@/lib/integrations/contracts";
import { secretMatches } from "@/lib/secret-matches";
import { markClosingNoShows } from "@/modules/reservations/no-show.service";

function jsonResponse(
    body: Record<string, unknown>,
    status: number,
): Response {
    return Response.json(body, {
        status,
        headers: { "Cache-Control": "no-store" },
    });
}

/**
 * Marks missed bookings as no-shows. The `closing-no-shows` schedule in
 * vercel.json calls it each day after closing. Without a CRON_SECRET of
 * 16 or more characters it changes nothing, so the job stays off until then.
 */
export async function POST(request: Request): Promise<Response> {
    let expectedSecret: string;
    try {
        expectedSecret = getCronSecret();
    } catch {
        console.error(
            "Closing no-shows are off: CRON_SECRET is missing or too short",
        );
        return jsonResponse({ error: "The schedule is not configured." }, 503);
    }

    const provided = request.headers.get("authorization");
    if (!secretMatches(`Bearer ${expectedSecret}`, provided)) {
        return jsonResponse({ error: "Unauthorized." }, 401);
    }

    try {
        const result = await markClosingNoShows();
        let status = 200;
        if (result.failed > 0) {
            // Shows the run as failed in Vercel. The next run tries again.
            status = 500;
        }
        return jsonResponse(result, status);
    } catch (error) {
        let name = "unknown";
        if (error instanceof Error) {
            name = error.name;
        }
        console.error("Closing no-shows failed", name);
        return jsonResponse({ error: "Could not mark no-shows." }, 500);
    }
}
