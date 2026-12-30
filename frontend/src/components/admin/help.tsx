"use client";

import { CircleQuestionMark } from "lucide-react";
import { Popover } from "radix-ui";
import { useId, useState } from "react";

/** 이름 옆의 도움말. 마우스는 올리면, 터치와 키보드는 누르면 표시 */
export function Help({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <button
          type="button"
          aria-label={`${label} 도움말`}
          aria-describedby={id}
          onClick={() => setOpen(true)}
          onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(true)}
          onPointerLeave={(event) => event.pointerType === "mouse" && setOpen(false)}
          onBlur={() => setOpen(false)}
          // 아이콘보다 넓은 영역에서 반응
          className="relative cursor-pointer rounded-full outline-none after:absolute after:-inset-3 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <CircleQuestionMark className="size-4" aria-hidden />
        </button>
      </Popover.Anchor>
      <span id={id} hidden>
        {children}
      </span>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          aria-hidden
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="pointer-events-none z-50 max-w-72 rounded-xl bg-primary px-3.5 py-2.5 text-[13px] text-primary-foreground"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
