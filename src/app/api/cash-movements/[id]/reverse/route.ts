import { reversalRoute } from "@/server/http/reversalRoute";
import { cashMovementService } from "@/server/services/cashMovementService";

export const POST = reversalRoute("Money transfer", cashMovementService.reverse, ["cashMovements"]);
