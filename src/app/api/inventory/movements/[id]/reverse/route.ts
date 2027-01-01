import { reversalRoute } from "@/server/http/reversalRoute";
import { inventoryService } from "@/server/services/inventoryService";

export const POST = reversalRoute("Stock entry", inventoryService.reverse, ["products", "movements"]);
