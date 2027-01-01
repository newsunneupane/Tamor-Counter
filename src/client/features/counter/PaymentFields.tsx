import { memo } from "react";
import { Button } from "@/client/components/ui/Button";
import { CheckboxField, TextField } from "@/client/components/ui/Field";
import { paisaToRupees } from "@/shared/money";
import { PAYMENT_LABELS, PAYMENT_METHODS } from "@/shared/sale";
import { EMPTY_PAYMENT, type PaymentDraft } from "./checkout";

interface Props {
  draft: PaymentDraft;
  totalPaisa: number;
  onChange: (update: (draft: PaymentDraft) => PaymentDraft) => void;
}

export const PaymentFields = memo(function PaymentFields({ draft, totalPaisa, onChange }: Props) {
  const usesReference = !!(draft.amounts.QR || draft.amounts.BANK);

  return (
    <div className="space-y-3">
      <TextField
        label="Discount (NPR)"
        inputMode="decimal"
        value={draft.discount}
        onChange={(e) => onChange((d) => ({ ...d, discount: e.target.value }))}
      />
      {PAYMENT_METHODS.map((method) => (
        <div key={method} className="flex items-end gap-2">
          <div className="flex-1">
            <TextField
              label={`${PAYMENT_LABELS[method]} (NPR)`}
              inputMode="decimal"
              value={draft.amounts[method]}
              onChange={(e) =>
                onChange((d) => ({ ...d, amounts: { ...d.amounts, [method]: e.target.value } }))
              }
            />
          </div>
          <Button
            variant="secondary"
            disabled={totalPaisa <= 0}
            aria-label={`Pay all by ${PAYMENT_LABELS[method]}`}
            onClick={() =>
              onChange((d) => ({
                ...d,
                onCredit: false,
                amounts: { ...EMPTY_PAYMENT.amounts, [method]: paisaToRupees(totalPaisa) },
              }))
            }
          >
            Full
          </Button>
        </div>
      ))}
      {usesReference && (
        <TextField
          label="QR / bank reference (optional)"
          value={draft.reference}
          onChange={(e) => onChange((d) => ({ ...d, reference: e.target.value }))}
        />
      )}
      <CheckboxField
        label="Put the rest on credit"
        checked={draft.onCredit}
        onChange={(e) => onChange((d) => ({ ...d, onCredit: e.target.checked }))}
      />
    </div>
  );
});
