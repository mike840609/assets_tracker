import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactElement } from "react";

export function SidebarTooltip({ label, children }: { label?: string; children: ReactElement }) {
  return (
    <Tooltip.Root disabled={!label}>
      <Tooltip.Trigger render={children} delay={250} />
      <Tooltip.Portal>
        <Tooltip.Positioner side="right" sideOffset={10} className="z-50">
          <Tooltip.Popup
            role="tooltip"
            className="rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background shadow-sm"
          >
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
