import { NextResponse } from "next/server";
import { submitFeedback } from "@/lib/feedback";
import { appUrlFromRequest, assertSameOrigin, clientIp, readJson, toErrorResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = (await readJson(req)) as { payload?: unknown; turnstileToken?: string };
    const result = await submitFeedback(body.payload ?? {}, {
      ip: clientIp(req),
      appUrl: appUrlFromRequest(req),
      turnstileToken: body.turnstileToken || undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
