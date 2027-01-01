import type { NextRequest } from "next/server";
import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseId } from "@/server/http/apiHandler";
import { daybookService } from "@/server/services/daybookService";

type Context = { params: Promise<{ id: string }> };

const setClosing = (closing: boolean) =>
  apiHandler<Context>(async (request: NextRequest, { params }) => {
    const actor = await requireActor(request, ["ADMIN"]);
    const daybook = await daybookService.setClosing(
      await parseId(params, "Daybook"),
      closing,
      actor,
    );
    invalidate("daybooks");
    return ok(daybook);
  });

export const POST = setClosing(true);
export const DELETE = setClosing(false);
