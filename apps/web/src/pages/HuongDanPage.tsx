import { useEffect } from "react";
import { useLocation } from "react-router";
import { PageHeader } from "../components/ui/PageHeader.tsx";
import { GUIDE, GuideSections } from "./huong-dan-noi-dung.tsx";

/** Hướng dẫn chơi. /huong-dan#dung-hop mở thẳng một mục. */
export function HuongDanPage() {
  const id = useLocation().hash.slice(1);
  const openId = GUIDE.some((s) => s.id === id) ? id : "bat-dau";
  useEffect(() => {
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [id]);
  return (
    <div className="flex flex-col gap-3 p-4">
      <PageHeader title="Hướng dẫn chơi" />
      <GuideSections key={openId} sections={GUIDE} openId={openId} />
    </div>
  );
}
