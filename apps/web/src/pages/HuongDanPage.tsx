import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { SubScreen } from "../components/ui/Kit.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { GUIDE, GuideSections } from "./huong-dan-noi-dung.tsx";

const TABS = [
  { id: "bat-dau", name: "Bắt đầu", topics: ["bat-dau", "mac-ket", "che-do", "cac-gioi"] },
  { id: "trong-tran", name: "Trong trận", topics: ["trong-tran", "dung-hop", "ngu-hanh", "boss"] },
  { id: "tu-luyen", name: "Tu luyện", topics: null },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Mục không thuộc hai thẻ đầu thì nằm ở Tu luyện, nên mục mới thêm không bao giờ bị lạc. */
const tabOf = (topic: string): Tab =>
  TABS.find((t) => (t.topics as readonly string[] | null)?.includes(topic))?.id ?? "tu-luyen";

/** Hướng dẫn chơi, chia ba thẻ. /huong-dan#dung-hop mở thẳng một mục. */
export function HuongDanPage() {
  const id = useLocation().hash.slice(1);
  const wanted = GUIDE.some((s) => s.id === id) ? id : "bat-dau";
  const [tab, setTab] = useState<Tab>(() => tabOf(wanted));
  useEffect(() => {
    setTab(tabOf(wanted));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [id]);
  const sections = GUIDE.filter((s) => tabOf(s.id) === tab);
  const openId = sections.some((s) => s.id === wanted) ? wanted : sections[0]?.id;
  return (
    <SubScreen narrow>
      <TabRow label="Phần hướng dẫn" tabs={TABS} value={tab} onChange={setTab} />
      <GuideSections key={`${tab}-${openId}`} sections={sections} openId={openId} />
    </SubScreen>
  );
}
