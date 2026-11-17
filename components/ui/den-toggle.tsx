"use client";

import * as Switch from "@radix-ui/react-switch";

export function DenToggle({ checked, onCheckedChange }: { checked: boolean; onCheckedChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[16px] border border-hairline bg-surface p-3">
      <label htmlFor="den-legal" className="cursor-pointer">
        <span className="block text-[13px] font-semibold text-ink">Return to DEN still legal</span>
        <span className="mt-1 block text-[12px] text-muted">A human assertion. It shows the DEN return. It does not calculate fuel and it does not make the return compliant.</span>
      </label>
      <Switch.Root
        id="den-legal"
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative h-8 w-14 shrink-0 border border-rule bg-paper data-[state=checked]:bg-human"
      >
        <Switch.Thumb className="block h-6 w-6 translate-x-1 bg-ink transition-transform data-[state=checked]:translate-x-7 data-[state=checked]:bg-paper" />
      </Switch.Root>
    </div>
  );
}
