"use client";

import { memo, useCallback } from "react";
import { SelectField, TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { amount, parseWith, text } from "@/client/features/daybook/forms";
import { useCustomerMutations } from "@/client/hooks/useCustomers";
import { CUSTOMER_STATUSES } from "@/shared/sale";
import { createCustomerSchema, updateCustomerSchema } from "@/shared/schemas/customer";
import type { CustomerDto } from "@/shared/types";

interface Props {
  customer: CustomerDto | null;
  onClose: () => void;
}

export const CustomerFormDialog = memo(function CustomerFormDialog({ customer, onClose }: Props) {
  const { createCustomer, updateCustomer } = useCustomerMutations();

  const save = useCallback(
    (form: FormData) => {
      const values = {
        name: text(form, "name"),
        phone: text(form, "phone"),
        address: text(form, "address") || null,
      };
      if (customer) {
        const input = { ...values, status: text(form, "status") };
        return updateCustomer(customer.id, parseWith(updateCustomerSchema, input));
      }
      const openingBalancePaisa = text(form, "openingBalance")
        ? amount(form, "openingBalance", "Previous due")
        : 0;
      return createCustomer(parseWith(createCustomerSchema, { ...values, openingBalancePaisa }));
    },
    [customer, createCustomer, updateCustomer],
  );

  return (
    <FormDialog title={customer ? "Edit customer" : "New customer"} onSave={save} onClose={onClose}>
      <TextField label="Name" name="name" defaultValue={customer?.name} required />
      <TextField label="Phone" name="phone" type="tel" defaultValue={customer?.phone} required />
      <TextField label="Address (optional)" name="address" defaultValue={customer?.address ?? ""} />
      {customer ? (
        <SelectField label="Status" name="status" options={CUSTOMER_STATUSES} defaultValue={customer.status} />
      ) : (
        <TextField label="Previous due in NPR (optional)" name="openingBalance" inputMode="decimal" />
      )}
    </FormDialog>
  );
});
