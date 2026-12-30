import type { BeastRealm as Realm } from "@tt/shared";
import { useState } from "react";

/** Tên cảnh giới yêu tộc; bấm vào thì hiện cảnh giới tu sĩ ngang với nó. */
export function BeastRealm({ realm }: { realm: Realm }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => setOpen(!open)}
      className="pointer-events-auto relative before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] cursor-pointer border-0 bg-transparent p-0 text-left text-inherit underline decoration-dotted underline-offset-4"
    >
      {realm.name}
      {open ? ` (ngang ${realm.equal})` : ""}
    </button>
  );
}
