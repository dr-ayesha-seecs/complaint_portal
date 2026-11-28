import { NextResponse } from "next/server";
import { requireUser } from "@/lib/current-user";
import { applyFeedbackAction } from "@/lib/feedback";
import { appUrlFromRequest, assertSameOrigin, readJson, toErrorResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const user = await requireUser();
    const { id } = await context.params;
    const body = (await readJson(req)) as { type?: "acknowledge" | "reply"; message?: string };
    if (body.type !== "acknowledge" && body.type !== "reply") {
      return NextResponse.json({ error: "Choose an action." }, { status: 400 });
    }
    await applyFeedbackAction(user, id, { type: body.type, message: body.message }, appUrlFromRequest(req));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
