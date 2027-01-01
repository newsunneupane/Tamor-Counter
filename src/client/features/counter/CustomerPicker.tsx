"use client";

import { X } from "lucide-react";
import { memo, useState } from "react";
import { Button } from "@/client/components/ui/Button";
import { SearchField } from "@/client/components/ui/Field";
import { useCustomers } from "@/client/hooks/useCustomers";
import { useDebouncedValue } from "@/client/hooks/useDebouncedValue";
import { formatMoney } from "@/shared/money";
import type { CustomerDto } from "@/shared/types";

interface MatchProps {
  search: string;
  includeInactive: boolean;
  onSelect: (c: CustomerDto) => void;
}

function Matches({ search, includeInactive, onSelect }: MatchProps) {
  const { items, isLoading } = useCustomers(search, 1);
  const matches = items
    ?.filter((customer) => includeInactive || customer.status === "ACTIVE")
    .slice(0, 5);

  return (
    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
      {matches?.map((customer) => (
        <li key={customer.id}>
          <button
            type="button"
            onClick={() => onSelect(customer)}
            className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left hover:bg-slate-50"
          >
            <span className="truncate">{customer.name}</span>
            <span className="text-slate-500">{customer.phone}</span>
          </button>
        </li>
      ))}
      {!isLoading && matches?.length === 0 && (
        <li className="px-3 py-2 text-slate-500">No customer found. An admin can register one.</li>
      )}
    </ul>
  );
}

interface Props {
  customer: CustomerDto | null;
  onChange: (customer: CustomerDto | null) => void;
  label?: string;
  includeInactive?: boolean;
}

export const CustomerPicker = memo(function CustomerPicker({
  customer,
  onChange,
  label = "Customer (needed for credit)",
  includeInactive = false,
}: Props) {
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search.trim());

  if (customer) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
        <div className="min-w-0">
          <p className="truncate font-medium">{customer.name}</p>
          <p className="text-slate-500">Due: {formatMoney(customer.outstandingBalancePaisa)}</p>
        </div>
        <Button variant="ghost" aria-label="Remove customer" onClick={() => onChange(null)} className="px-3">
          <X className="size-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <SearchField
        label={label}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {debounced && (
        <Matches
          search={debounced}
          includeInactive={includeInactive}
          onSelect={(selected) => {
            setSearch("");
            onChange(selected);
          }}
        />
      )}
    </div>
  );
});
