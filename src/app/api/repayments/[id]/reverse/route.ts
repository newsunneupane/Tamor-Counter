import { reversalRoute } from "@/server/http/reversalRoute";
import { customerService } from "@/server/services/customerService";

export const POST = reversalRoute("Repayment", customerService.reverseRepayment, ["customers"]);
