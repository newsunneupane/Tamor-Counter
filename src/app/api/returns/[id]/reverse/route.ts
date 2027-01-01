import { reversalRoute } from "@/server/http/reversalRoute";
import { saleCorrectionService } from "@/server/services/saleCorrectionService";

export const POST = reversalRoute("Return", saleCorrectionService.undoReturn, ["sales", "products", "movements", "customers"]);
