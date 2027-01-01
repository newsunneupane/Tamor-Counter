"use client";

import { memo, useCallback, type FormEvent } from "react";
import { Badge } from "@/client/components/ui/Badge";
import { Button } from "@/client/components/ui/Button";
import { Dialog } from "@/client/components/ui/Dialog";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { CheckboxField, TextField } from "@/client/components/ui/Field";
import { useCategories, useExpenseMutations, useExpensePolicy } from "@/client/hooks/useExpenses";
import { useSubmit } from "@/client/hooks/useSubmit";

export const CategoriesDialog = memo(function CategoriesDialog({ onClose }: { onClose: () => void }) {
  const { categories, error } = useCategories();
  const policy = useExpensePolicy();
  const { createCategory, updateCategory, setCashierExpenses } = useExpenseMutations();

  const add = useCallback(
    async (form: HTMLFormElement) => {
      await createCategory(String(new FormData(form).get("name") ?? ""));
      form.reset();
    },
    [createCategory],
  );
  const adding = useSubmit(add);
  const updating = useSubmit(updateCategory);
  const switching = useSubmit(setCashierExpenses);

  const handleAdd = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      adding.submit(event.currentTarget);
    },
    [adding],
  );

  return (
    <Dialog title="Expense setup" onClose={onClose}>
      <div className="space-y-4 p-5">
        <CheckboxField
          label="Allow cashiers to record expenses"
          checked={policy?.cashierExpensesEnabled ?? false}
          disabled={!policy || switching.isPending}
          onChange={(e) => switching.submit(e.target.checked)}
        />
        <form method="post" onSubmit={handleAdd} className="flex items-end gap-2">
          <div className="flex-1">
            <TextField label="New category" name="name" required />
          </div>
          <Button type="submit" disabled={adding.isPending}>
            Add
          </Button>
        </form>
        <ErrorMessage message={error?.message ?? adding.error ?? updating.error ?? switching.error} />
        {categories?.length === 0 && (
          <p className="text-sm text-slate-500">No categories yet, for example Rent or Electricity.</p>
        )}
        <ul className="divide-y divide-slate-100 text-sm">
          {categories?.map((category) => (
            <li key={category.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {category.name} {!category.isActive && <Badge tone="danger">Inactive</Badge>}
              </span>
              <Button
                variant="ghost"
                disabled={updating.isPending}
                onClick={() => updating.submit(category.id, { isActive: !category.isActive })}
              >
                {category.isActive ? "Deactivate" : "Activate"}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
});
