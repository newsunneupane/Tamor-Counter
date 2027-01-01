import { memo } from "react";
import { Card } from "@/client/components/ui/Card";
import { ACCOUNT_LABELS, ACCOUNTS, type Balances } from "@/shared/daybook";
import { formatMoney } from "@/shared/money";

export const BalanceCards = memo(function BalanceCards({ balances }: { balances: Balances }) {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {ACCOUNTS.map((account) => (
        <Card key={account} className="p-4">
          <p className="text-sm text-slate-500">{ACCOUNT_LABELS[account]}</p>
          <p className="mt-1 text-lg font-semibold break-words tabular-nums md:text-2xl">
            {formatMoney(balances[account])}
          </p>
        </Card>
      ))}
    </div>
  );
});
