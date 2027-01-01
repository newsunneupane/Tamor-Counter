import { Search } from "lucide-react";
import { memo, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";

// 16px text on phones stops iOS from zooming into focused inputs
const CONTROL =
  "min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-base shadow-sm outline-none focus:border-emerald-600 focus:ring-3 focus:ring-emerald-600/15 md:min-h-10 md:text-sm";

const LABEL = "block space-y-1.5 text-sm font-medium text-slate-700";

export const TextField = memo(function TextField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={LABEL}>
      <span>{label}</span>
      <input className={CONTROL} {...props} />
    </label>
  );
});

export const SearchField = memo(function SearchField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <div className="relative w-full sm:w-72">
      <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        className={`${CONTROL} pl-9`}
        {...props}
      />
    </div>
  );
});

export const SelectField = memo(function SelectField({
  label,
  options,
  optionLabels,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: readonly string[];
  optionLabels?: Record<string, string>;
}) {
  return (
    <label className={LABEL}>
      <span>{label}</span>
      <select className={CONTROL} {...props}>
        {options.map((option) => (
          <option key={option} value={option}>
            {optionLabels?.[option] ?? option}
          </option>
        ))}
      </select>
    </label>
  );
});

export const CheckboxField = memo(function CheckboxField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700 md:min-h-9">
      <input type="checkbox" className="size-4 accent-emerald-700" {...props} />
      {label}
    </label>
  );
});
