// Checkbox- and radio-backed pill. The input is sr-only, so the label wears
// both states: checked = filled brand, focus = the quiet ring treatment via
// has-focus-visible. py instead of a fixed height lets a long division title
// wrap on a narrow phone rather than overflow the pill.
export const chip =
  "inline-flex cursor-pointer items-center rounded-full border border-border px-4 py-2 text-sm transition-colors duration-200 ease-editorial select-none pointer-coarse:py-3 hover:border-muted-foreground has-checked:border-brand has-checked:bg-brand has-checked:text-brand-foreground has-focus-visible:border-ring has-focus-visible:ring-1 has-focus-visible:ring-ring";
