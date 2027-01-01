import {
  BEAST_MAJORS,
  beastRealm,
  CLEANSE_PILL,
  stackName,
  CHARACTER_TIERS,
  ALCHEMY_RULES,
  BOSS_MOVES,
  FORTUNE_RULES,
  FURNACE_RULES,
  FURNACES,
  RECIPE_DROP,
  RECIPE_FIND,
  BREAKTHROUGH_RULES,
  ELEMENT_COUNTERS,
  ASPECT_POWER,
  ELEMENT_MULTIPLIER,
  MAX_BOSS_ELEMENTS,
  MULTI_ELEMENT_TIER,
  ELEMENTS,
  ELITE_MOVES,
  ENHANCE_FAIL_PER_LEVEL,
  ENHANCE_MAIN_PER_LEVEL,
  ENHANCE_SAFE_BELOW,
  DIFFICULTIES,
  dropLevelRange,
  GAME_DATA,
  PET_RULES,
  PETS,
  petUnlock,
  MAX_ENHANCE,
  QUALITIES,
  REALMS,
  STAGES_PER_MAJOR,
  STAT_PER_STAGE,
  REALM_POWER_PER_STAGE,
  RARE_HARD_MULT,
  RARE_SCROLLS,
  RUN_REWARDS,
  RUN_RULES,
  SPEED_PER_TIER,
  WAVE_CURVE,
  ROOT_AFFINITY,
  ROOT_AWAKENING,
  awakeningText,
  SPIRIT_ROOTS,
  TECHNIQUE_GRADES,
  TECHNIQUE_KINDS,
  TECHNIQUE_BREAKS,
  TECHNIQUE_RULES,
  TEMPOS,
  ZONE_LADDER,
  TRIBULATION_PILLS,
  GEAR_ELEMENT,
  SET_FOUR,
  SET_TWO,
  ASPECTS,
  characterCombatElement,
  combatElement,
} from "@tt/shared";
import { setSteps, setZones } from "./gear-set-text.ts";
import type { ReactNode } from "react";
import { affinityText, ElementTag } from "../components/ui/Affinity.tsx";
import { SkillIcon } from "../components/ui/SheetIcon.tsx";
import { petTalentText } from "./pet-text.ts";
import { MODES } from "./mode-text.ts";
import { supportText } from "./pill-text.ts";
import { tempoText } from "./mode-text.ts";

/**
 * Nội dung hướng dẫn chơi. Số liệu, tên giới, chế độ và công thức lấy thẳng từ dữ liệu game, nên
 * cân bằng lại hoặc thêm giới, chế độ thì hướng dẫn tự đúng theo.
 */
export interface GuideSection {
  /** Dùng làm #hash của trang /huong-dan. */
  readonly id: string;
  readonly title: string;
  /** Cũng hiện khi tạm dừng giữa trận. */
  readonly inRun: boolean;
  readonly body: () => ReactNode;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const num = (v: number) => v.toLocaleString("vi-VN");
const skillName = (id: string) =>
  [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills].find((s) => s.id === id)?.name ?? id;

const P = ({ children }: { children: ReactNode }) => <p className="m-0">{children}</p>;
const B = ({ children }: { children: ReactNode }) => <span className="text-gold">{children}</span>;
const List = ({ children, ordered }: { children: ReactNode; ordered?: boolean }) => {
  const Tag = ordered ? "ol" : "ul";
  return <Tag className="m-0 flex flex-col gap-2 pl-6">{children}</Tag>;
};

function BatDau() {
  return (
    <List ordered>
      <li>
        Xem linh căn của tu sĩ ở <B>Động phủ</B>. Càng ít hệ thì tu vi càng nhanh, trùng hệ tu sĩ
        thì đánh đau hơn. Chưa ưng thì đổi lại, chỉ được trước trận đầu của tu sĩ đó.
      </li>
      <li>
        Bấm <B>Vào trận</B>, chọn {GAME_DATA.zones[0]?.name} và một tu sĩ.
      </li>
      <li>Sống hết giờ rồi hạ boss là phá đảo. Chưa thắng vẫn có thưởng.</li>
      <li>
        Mặc đồ vừa nhặt ở <B>Hành trang</B> (nút Mặc tốt nhất), học bí tịch ở <B>Công pháp</B>.
      </li>
      <li>
        Tiêu linh thạch ở <B>Linh mạch</B>: mạnh lên vĩnh viễn, dùng chung cho mọi tu sĩ.
      </li>
      <li>
        Tu vi đầy ở {REALMS.find((r) => r.level + 1 === FIRST_GATE?.level)?.name} thì luyện{" "}
        {FIRST_GATE?.majorName} Đan rồi độ kiếp để mạnh lên và mở tu sĩ mới.
      </li>
    </List>
  );
}
const FIRST_GATE = REALMS.find((r) => r.breakthrough);

const LAST_WAVE = WAVE_CURVE[WAVE_CURVE.length - 1] ?? WAVE_CURVE[0];
const vn = (v: number) => (Math.round(v * 10) / 10).toLocaleString("vi-VN");

function TrongTran() {
  const r = RUN_RULES;
  return (
    <>
      <P>
        <B>Di chuyển:</B> chạm giữ chỗ nào trên màn hình cũng được rồi kéo. Trên máy tính dùng WASD
        hoặc phím mũi tên. Thần thông tự đánh, bạn chỉ lo né và nhặt.
      </P>
      <P>
        <B>Lên cấp:</B> nhặt linh khí yêu thú rơi ra. Mỗi cấp chọn 1 trong {r.levelUpChoices}. “Làm
        mới” đổi cả bảng, “Cấm” loại hẳn một thứ khỏi trận này. Lựa chọn nào hợp kích được với thứ
        đang cầm thì có nhãn vàng.
      </P>
      <P>
        <B>Các ô chiêu:</B> bốn ô đầu mỗi ô một nguồn, còn lại chọn khi lên cấp.
      </P>
      <List>
        <li>
          <B>Tu sĩ:</B> chiêu riêng của tu sĩ đang chơi, luôn có sẵn.
        </li>
        <li>
          <B>Chính:</B> chiêu của quyển Công kích ở ô Chiêu chính, có sẵn nếu đã lắp.
        </li>
        <li>
          <B>Phụ:</B> hai quyển Chiêu phụ hiện ra khi lên cấp, nhưng mỗi trận chỉ nhận được một.
          Nhận quyển này rồi thì quyển kia không ra nữa.
        </li>
        <li>
          <B>Pháp bảo:</B> chiêu của pháp bảo đang mặc, hiện ra khi lên cấp. Phẩm càng cao đánh càng
          đau.
        </li>
        <li>
          <B>Công kích:</B> {r.maxActiveSkills} ô cho các thần thông hợp kích được.
        </li>
        <li>
          <B>Bị động:</B> {r.maxPassiveSkills} ô. Bí thuật cho sẵn bị động cũng dùng ô này.
        </li>
      </List>
      <P>
        <B>Đồ trên đất:</B> đan hồi {pct(r.drops.healFraction)} sinh lực, nam châm hút linh khí
        quanh bạn, bom quét yêu thú quanh người, rương nâng một thần thông hoặc bị động.
      </P>
      <P>
        <B>Tinh anh</B> rơi rương và mạnh hơn hẳn yêu thú thường. Có con chạy nhanh, có khiên, tách
        thành {r.eliteTraits.splitCount} con hoặc nổ khi chết. Cứ {vn(ELITE_MOVES.everySec)} giây ở
        tháp ({vn(ELITE_MOVES.everySec * ELITE_MOVES.outside.wait)} giây ở chế độ khác) chúng ra một
        đòn: giáng xuống chỗ bạn đứng hoặc lao thẳng tới. Thấy vòng đỏ, dải đỏ thì chạy ra; đứng yên
        là trúng. Tinh anh và boss kháng bớt choáng, chậm và hút. Bạn đứng xa thì boss cũng lao tới.
      </P>
      <P>
        <B>Yêu thú mạnh dần theo phút:</B> so với phút đầu, tới cuối trận chúng ra dày gấp{" "}
        {vn(LAST_WAVE.perSec / WAVE_CURVE[0].perSec)}, máu gấp {vn(LAST_WAVE.hp)} và đánh đau gấp{" "}
        {vn(LAST_WAVE.dmg)}. Giới càng cao thì gốc càng mạnh và mỗi cấp giới nhanh thêm{" "}
        {pct(SPEED_PER_TIER)}. Vào giới mới thua vài trận đầu là bình thường: đồ rơi ở đó tốt hơn
        hẳn, mặc vào rồi đánh lại.
      </P>
      <P>
        <B>Linh đàn:</B> hiện lần đầu ở giây {r.shrines.firstAtSec}. Bước vào sẽ nhận thử thách:
        diệt {r.shrines.killCount} yêu thú trong {r.shrines.killWithinSec} giây, đứng trong vòng{" "}
        {r.shrines.standSec} giây, hoặc {r.shrines.noHitSec} giây không trúng đòn. Xong thì được hồi
        đầy máu, tăng sát thương hoặc một rương.
      </P>
      <P>
        <B>Kỳ ngộ:</B> thỉnh thoảng có thương nhân, bí động hay tu sĩ thách đấu hiện gần bạn, đi
        theo mũi tên để tới. Bước lại gần thì trận dừng để chọn, mỗi lựa chọn ghi rõ được gì mất gì.
        Không muốn thì cứ mặc kệ, {FORTUNE_RULES.staySec} giây sau họ đi. Leo tháp không có kỳ ngộ.
      </P>
      <P>
        <B>Boss</B> ra khi hết giờ. Bạn có {r.bossFightMaxSec / 60} phút để hạ, quá giờ tính là rút
        lui. Boss ngã là thắng ngay, rương còn trên đất tự mở.
      </P>
      <P>
        <B>Tốc độ:</B> nút ở góc dưới bên phải đổi giữa{" "}
        {TEMPOS.map((t) => `×${num(t.rate)}`).join(", ")}. Yêu thú ra dày hơn và đi nhanh hơn nên
        trận ngắn lại, còn chỉ số của bạn giữ nguyên.{" "}
        {TEMPOS.slice(1)
          .map((t) => tempoText(t))
          .join(" ")}{" "}
        Phần bù chỉ gỡ lại một phần nên vẫn khó hơn. Tới boss thì tốc độ về ×1. Thưởng theo yêu thú,
        tinh anh, boss giữ nguyên; thưởng theo phút tính bằng phút thật.
      </P>
      <P>
        <B>Chết hoặc rút lui</B> vẫn giữ tu vi, linh thạch và đồ đã kiếm, chỉ mất thưởng phá đảo (
        {RUN_REWARDS.completion.spiritStones} linh thạch nhân cấp giới và{" "}
        {RUN_REWARDS.completion.insight} Ngộ đạo). Sống càng lâu càng chắc có đồ: ít nhất một món
        mỗi {RUN_REWARDS.gear.pitySec / 60} phút. Thoát giữa chừng thì mở lại chơi tiếp được.
      </P>
    </>
  );
}

function DungHop() {
  return (
    <>
      <P>
        Nâng thần thông lên <B>cấp tối đa</B>, có bị động đi kèm (cấp mấy cũng được), rồi{" "}
        <B>mở một rương</B>. Thần thông sẽ tiến hóa thành bản mạnh hơn hẳn. Chỉ{" "}
        {GAME_DATA.fusions.length} thần thông dưới đây hợp kích được; chiêu tu sĩ và chiêu công pháp
        thì không.
      </P>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {GAME_DATA.fusions.map((f) => (
          <li key={f.id} className="px-frame flex items-center gap-2 bg-panel-2 p-2">
            <SkillIcon skill={f.skill} />
            <span className="text-muted">+</span>
            <SkillIcon skill={f.passive} />
            <span className="min-w-0 flex-1 leading-tight">
              {skillName(f.skill)} + {skillName(f.passive)}
              <span className="block text-gold">{skillName(f.result)}</span>
            </span>
            <SkillIcon skill={f.result} />
          </li>
        ))}
      </ul>
    </>
  );
}

function NguHanh() {
  return (
    <>
      <P>
        <B>Thần thông:</B> đánh yêu thú bằng hệ khắc nó thì sát thương ×
        {num(ELEMENT_MULTIPLIER.counters)} (số màu cam). Dùng hệ bị nó khắc thì chỉ còn ×
        {num(ELEMENT_MULTIPLIER.countered)} (số màu xám).
      </P>
      <P>
        <B>Tu sĩ:</B> hệ của tu sĩ là hệ của thần thông khởi đầu. Khắc yêu thú thì{" "}
        {affinityText("counters")}; bị khắc thì {affinityText("countered")}. Hai phần này nhân với
        nhau.
      </P>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {ELEMENTS.map((e) => (
          <li key={e.id}>
            <ElementTag id={e.id} /> khắc <ElementTag id={ELEMENT_COUNTERS[e.id]} />
          </li>
        ))}
      </ul>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {ELEMENTS.filter((e) =>
          GAME_DATA.characters.some((c) => characterCombatElement(c) === e.id),
        ).map((e) => (
          <li key={e.id}>
            <ElementTag id={e.id} />:{" "}
            {GAME_DATA.characters
              .filter((c) => characterCombatElement(c) === e.id)
              .map((c) => c.name)
              .join(", ")}
          </li>
        ))}
      </ul>
      <P>
        <B>Ngoài ngũ hành:</B> <ElementTag id="quang" /> và <ElementTag id="am" /> khắc lẫn nhau:{" "}
        {affinityText("clash")}. <ElementTag id="hon-don" /> không ai khắc được. Thần thông ba hệ
        này mạnh hơn ngũ hành: Quang và Ám đánh hệ nào cũng ×{num(ASPECT_POWER.quang)}, đánh lẫn
        nhau ×{num(ELEMENT_MULTIPLIER.clash)}; Hỗn Độn đánh hệ nào cũng ×
        {num(ASPECT_POWER["hon-don"])}.
      </P>
      <P>
        <B>Boss nhiều hệ:</B> từ giới {MULTI_ELEMENT_TIER} boss mang nhiều hệ, mỗi hệ một thanh máu.
        Đánh hết một thanh thì boss đổi hệ, nên mang vài thần thông khác hệ sẽ dễ hơn. Từ Thiên phạt
        boss có thêm một hệ Quang hoặc Ám. Vô tận cứ mỗi lượt boss lại thêm một hệ, tới{" "}
        {MAX_BOSS_ELEMENTS} hệ ở phút 60.
      </P>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {ASPECTS.map((a) => (
          <li key={a.id}>
            <ElementTag id={a.id} />:{" "}
            {[
              ...GAME_DATA.characters.filter((c) => characterCombatElement(c) === a.id),
              ...GAME_DATA.techniques.filter((t) => t.aspect === a.id),
            ]
              .map((x) => x.name)
              .join(", ")}
          </li>
        ))}
      </ul>
      <P>
        <B>Bí tịch vô cùng hiếm:</B> boss từ giới {RARE_SCROLLS["quang-am"].tier} có thể rơi công
        pháp Quang, Ám riêng, trung bình {RARE_SCROLLS["quang-am"].average} lần hạ boss một quyển,
        chậm nhất lần thứ {RARE_SCROLLS["quang-am"].pity}. Boss từ giới{" "}
        {RARE_SCROLLS["hon-don"].tier} còn rơi công pháp Hỗn Độn, trung bình{" "}
        {RARE_SCROLLS["hon-don"].average} lần, chậm nhất lần thứ {RARE_SCROLLS["hon-don"].pity}. Từ
        Thiên phạt tỉ lệ gấp {RARE_HARD_MULT}. Quyển chưa có được ưu tiên, Bảo Các không bán.
      </P>
      <P>
        <B>Hệ gốc:</B> tu sĩ và công pháp hệ Quang, Ám vẫn có một hệ gốc trong ngũ hành. Linh căn,
        linh mạch và đồ có hệ tính theo hệ gốc; giới hệ mới cũng rơi đồ theo hệ gốc của giới.
      </P>
      <P>
        Màn Vào trận ghi hệ của từng giới và đánh dấu ▲ tu sĩ hợp, ▼ tu sĩ bị khắc, ◆ khắc lẫn nhau.
        Bị khắc vẫn qua được: lấy thần thông, công pháp và linh sủng hệ khắc giới đó để bù.
      </P>
    </>
  );
}

const TIERS = Object.entries(CHARACTER_TIERS).map(([id, t]) => ({
  ...t,
  names: GAME_DATA.characters.filter((c) => c.tier === id).map((c) => c.name),
}));

function CanhGioi() {
  const b = BREAKTHROUGH_RULES;
  const gates = REALMS.filter((r) => r.breakthrough);
  const first = gates[0];
  const majors = [...new Set(REALMS.map((r) => r.majorName))];
  return (
    <>
      <P>
        <B>Mỗi tu sĩ tu luyện riêng:</B> cảnh giới, tu vi, linh căn, Đạo chủng, công pháp đang lắp
        và giới vào được đều của riêng từng người. Tu sĩ mới bắt đầu từ {REALMS[0]?.name}. Linh
        mạch, linh thạch, kho đồ, đan và công pháp đã học thì dùng chung.
      </P>
      <P>
        <B>Tu vi</B> nhận sau mỗi trận theo thời gian sống, số tinh anh, boss và cấp giới. Đủ tu vi
        thì tự lên tầng. Mỗi tầng tăng {num(REALM_POWER_PER_STAGE * 100)}% sinh lực, công, giáp và
        hồi máu, tính trên cả trang bị, và cộng {num(STAT_PER_STAGE * 100)}% sinh lực, công gốc. Yêu
        thú giới sau cũng mạnh theo, nên bỏ bê tu luyện thì càng lên càng khó. Mỗi cảnh giới có{" "}
        {STAGES_PER_MAJOR} tầng.
      </P>
      <P>
        <B>Cảnh giới yêu tộc</B> cho biết yêu thú ngang tu sĩ nào, mỗi cảnh giới 9 giai:{" "}
        {majors.map((name, i) => `${BEAST_MAJORS[i]} ngang ${name}`).join(", ")}. Lên một giới hay
        một độ khó thì yêu thú cao thêm 3 tới 4 giai.
      </P>
      <P>
        <B>Linh căn</B> nhân tu vi nhận được:{" "}
        {SPIRIT_ROOTS.map((r) => `${r.name} ×${num(r.cultivationMultiplier)}`).join(", ")}.
      </P>
      <P>
        <B>Linh căn hợp hệ:</B> mỗi hệ trong linh căn cùng hệ với tu sĩ thì cộng hưởng, sát thương +
        {ROOT_AFFINITY.same.damagePct}%; sinh ra hệ tu sĩ (tương sinh) thì +
        {ROOT_AFFINITY.generates.damagePct}%; khắc hệ tu sĩ (xung đột) thì −
        {-ROOT_AFFINITY.counters.damagePct}%. Nhiều hệ thì cộng dồn. Kim sinh Thủy, Thủy sinh Mộc,
        Mộc sinh Hỏa, Hỏa sinh Thổ, Thổ sinh Kim.
      </P>
      <P>
        <B>Linh căn thức tỉnh:</B> trong trận, phút {ROOT_AWAKENING.atSec[0] / 60} linh căn thức
        tỉnh và phút {ROOT_AWAKENING.atSec[1] / 60} đại thành; leo tháp thì sau tầng{" "}
        {ROOT_AWAKENING.atFloor[0]} và tầng {ROOT_AWAKENING.atFloor[1]}. Mỗi hệ một hiệu ứng, có
        nhiều hệ thì chia đều sức mạnh. Số dưới đây là của Thiên linh căn. Lên cấp cũng dễ gặp thần
        thông hợp linh căn hơn.
      </P>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {ELEMENTS.map((e) => (
          <li key={e.id}>
            <ElementTag id={e.id} /> {awakeningText(e.id, 1).join(". ")}.
          </li>
        ))}
      </ul>
      <P>
        <B>Độ kiếp</B> cần khi sang đại cảnh giới mới. Lúc tu vi đầy, phần dư sẽ mất, nên hãy luyện
        sẵn đan. Đan phẩm cao hơn thì mỗi bậc phẩm thêm {pct(b.pillQualityBonus)}, tối đa{" "}
        {pct(b.maxChance)}.
      </P>
      <P>
        Tỉ lệ với đan Phàm phẩm:{" "}
        {gates.map((g) => `${g.majorName} ${pct(g.breakthrough?.baseChance ?? 0)}`).join(", ")}.
      </P>
      <P>
        <B>Đan hỗ trợ</B> uống kèm khi độ kiếp, mỗi loại một viên:{" "}
        {TRIBULATION_PILLS.map((p) => `${p.name} (${supportText(p.id, "pham")})`).join("; ")}. Phẩm
        càng cao càng mạnh. Đều cần Lôi Âm Thảo, chỉ rơi từ boss và tinh anh.
      </P>
      <P>
        Thất bại thì mất đan, mất {pct(first?.breakthrough?.failExpLoss ?? 0)} tu vi tầng 9 ở lần
        lên {first?.majorName}, {pct(gates.at(-1)?.breakthrough?.failExpLoss ?? 0)} ở các lần sau,
        và bị Tâm ma: sát thương {b.heartDemon.damagePct}% trong {b.heartDemon.minutes} phút (giờ
        thật), chỉ với tu sĩ đó. Uống {stackName(CLEANSE_PILL)} để xóa ngay.
      </P>
      <P>
        <B>Đạo chủng:</B> mỗi lần lên đại cảnh giới phải chọn một trong ba năng lực, thiên về Công,
        Thủ hoặc Cơ duyên. Chỉ có tác dụng với tu sĩ đã chọn và không đổi lại được. Xem trước các
        lựa chọn ở mục Đạo chủng trong Động phủ.
      </P>
    </>
  );
}

const dropLevels = (rank: number) => {
  const { min, max } = dropLevelRange(rank);
  return `${min}-${max}`;
};

function TrangBi() {
  return (
    <>
      <P>
        Đồ rơi từ tinh anh, boss và rương, chết vẫn giữ. Mỗi tu sĩ mặc riêng 10 ô. Mỗi giới rơi một
        danh sách món cố định, hạ boss chắc chắn được một món của bộ. Từ Tuyệt địa không còn rơi
        Phàm phẩm, ở Hỗn Độn rơi từ Huyền phẩm trở lên. Độ khó và Cơ duyên càng cao thì càng dễ ra
        phẩm tốt.
      </P>
      <P>
        Cấp đồ rơi ngẫu nhiên trong một khoảng, cấp càng cao chỉ số càng lớn. Giới đầu ở Lịch luyện
        rơi cấp {dropLevels(1)}. Mỗi giới hoặc độ khó cao hơn thì cấp tối đa thêm{" "}
        {RUN_REWARDS.gear.itemLevelPerTier}: {dropLevels(2)}, {dropLevels(3)}, {dropLevels(4)}, cứ
        thế lên.
      </P>
      <P>
        Phẩm từ thấp tới cao:{" "}
        {QUALITIES.map((q, i) => (
          <span key={q.id}>
            {i > 0 ? ", " : ""}
            <span style={{ color: q.color }}>{q.name}</span>
          </span>
        ))}
        .
      </P>
      <P>
        <B>Cường hóa</B> tới +{MAX_ENHANCE} bằng tinh thiết và linh thạch, mỗi cấp tăng{" "}
        {pct(ENHANCE_MAIN_PER_LEVEL)} chỉ số chính. Lên tới +{ENHANCE_SAFE_BELOW} thì chắc chắn
        thành công. Từ đó trở đi có thể thất bại, bắt đầu từ {pct(ENHANCE_FAIL_PER_LEVEL)} và tăng
        dần; thất bại chỉ mất nguyên liệu, đồ vẫn còn nguyên cấp.
      </P>
      <P>
        <B>Phân giải</B> đồ thừa để lấy tinh thiết. Món nào muốn giữ thì khóa lại trước khi phân
        giải hàng loạt.
      </P>
      <P>
        <B>Pháp bảo</B> đang mặc thì chiêu riêng của nó hiện ra khi lên cấp trong trận. Phẩm càng
        cao chiêu càng mạnh.
      </P>
      <P>
        <B>Đồ có hệ:</B> trang bị rơi ra hiếm khi mang một hệ ngũ hành, từ{" "}
        {pct(RUN_REWARDS.gear.elementChance.pham)} ở Phàm phẩm tới{" "}
        {pct(RUN_REWARDS.gear.elementChance.tien)} ở Tiên phẩm. Hình hệ nằm ở góc dưới ô đồ. Tu sĩ
        mặc món cùng hệ mình thì Công +{GEAR_ELEMENT.atkPct}% mỗi món, tính tối đa{" "}
        {GEAR_ELEMENT.maxPieces} món. {pct(RUN_REWARDS.gear.zoneElementShare)} đồ có hệ mang đúng hệ
        của giới, nên muốn săn thì vào giới cùng hệ với tu sĩ.
      </P>
      <P>
        <B>Bộ trang bị</B> gồm {SET_FOUR} món, tên bộ ghi ở góc ô đồ. Mặc đủ {SET_TWO} món thì tăng
        chỉ số, đủ {SET_FOUR} món thì có thêm hiệu ứng trong trận. Chạm icon bộ cạnh tu sĩ ở Hành
        trang để xem bộ đang dùng. Mỗi giới rơi đúng một bộ:
      </P>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {GAME_DATA.gearSets.map((s) => (
          <li key={s.id}>
            <B>{s.name}</B>, rơi ở {setZones(s)}.
            {setSteps(s).map((x) => (
              <span key={x.need} className="block text-muted">
                {x.need} món: {x.text}
              </span>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}

function CongPhap() {
  const t = TECHNIQUE_RULES;
  return (
    <>
      <P>
        Boss chắc chắn rơi bí tịch, tinh anh thỉnh thoảng. Học rồi phải <B>lắp vào ô</B> mới có tác
        dụng. Công pháp là bộ khởi đầu mang vào trận, còn thần thông chọn khi lên cấp chỉ dùng trong
        trận đó.
      </P>
      <List>
        {TECHNIQUE_KINDS.map((k) => (
          <li key={k.id}>
            <B>{k.name}</B> ({t.slots[k.id]} ô): {k.desc}
          </li>
        ))}
      </List>
      <P>
        <B>Chiêu chính</B> là quyển Công kích ở ô đầu: vào trận có sẵn thần thông của nó. Hai ô{" "}
        <B>Chiêu phụ</B> thì thần thông dễ hiện ra khi lên cấp, mỗi trận nhận được một trong hai.
        Bấm vào ô nào để chọn quyển cho ô đó.
      </P>
      <P>
        <B>Bốn mức mạnh:</B>{" "}
        {TECHNIQUE_GRADES.map((g, i) => (
          <span key={g.id}>
            {i > 0 ? ", " : ""}
            <span style={{ color: g.color }}>{g.name}</span>
          </span>
        ))}
        , ứng với màu chấm tròn cạnh hệ của quyển. Đây là sức vốn có của quyển, khác với phẩm của bí
        tịch. Quyển mạnh rơi hiếm hơn.
      </P>
      <P>
        <B>Mở khóa theo giới:</B> tới giới nào thì bí tịch của giới đó mới bắt đầu rơi, không phụ
        thuộc mức mạnh. Giới càng cao thì bí tịch càng có thể ra phẩm cao, học không đòi cảnh giới.
        Xem quyển nào ở đâu trong thẻ Kho quyển của màn Công pháp.
      </P>
      <P>
        <B>Cấp trong trận</B> của thần thông tăng ngay khi bạn chọn nó lúc lên cấp, hết trận là về
        lại từ đầu. Đạt cấp tối đa thì nó không ra thẻ nữa; có bị động đi kèm thì dung hợp được. Khi
        không còn gì để nâng, thẻ là hồi phục hoặc linh thạch.
      </P>
      <P>
        <B>Thuần thục</B> là kinh nghiệm lâu dài của quyển, giữ mãi: lắp công pháp rồi đi trận thì
        tự tăng, đủ thì lên tầng, tối đa tầng {t.maxLayer}. Muốn nhanh hơn thì dùng Ngộ đạo bù phần
        còn thiếu. Thần thông chiêu chính vào trận ở cấp 1 tới {t.stages.length} theo mốc{" "}
        {t.stages.map((s) => `${s.name} (tầng ${s.fromLayer})`).join(", ")}.
      </P>
      <P>
        <B>Đột phá</B> mở ra ở tầng {t.maxLayer}. Quyển vẫn ở tầng {t.maxLayer} nhưng mang danh hiệu
        mới, thanh thuần thục dài hơn nhiều. Thanh này chỉ đầy bằng đi trận, Ngộ đạo không bù được.
        Đủ điều kiện thì chắc chắn thành công.
      </P>
      <List>
        {TECHNIQUE_BREAKS.map((b, i) => (
          <li key={b.name}>
            <B>{b.name}</B>: thuần thục đầy
            {i > 0
              ? ` (gấp ${b.masteryMult / (TECHNIQUE_BREAKS[0]?.masteryMult ?? 1)} lần đầu)`
              : ""}
            , {GAME_DATA.realms[b.realmLevel]?.name}, {b.insight} Ngộ đạo,{" "}
            {b.stones.toLocaleString("vi-VN")} linh thạch.{" "}
            {["Chọn một trong hai nhánh.", "Nhánh đã chọn mạnh thêm.", "Mở tuyệt kỹ."][i]}
          </li>
        ))}
      </List>
      <P>Đổi nhánh lúc nào cũng được, tốn linh thạch.</P>
      <P>
        Công pháp cùng hệ với linh căn của tu sĩ mạnh thêm {pct(t.sameElementBonus)}, nên ưu tiên
        học trước.
      </P>
    </>
  );
}

function LuyenDan() {
  const a = ALCHEMY_RULES;
  return (
    <>
      <P>
        Thảo dược nhận sau trận: sống càng lâu, hạ càng nhiều tinh anh thì càng nhiều. Vào{" "}
        <B>Luyện đan</B> để luyện.
      </P>
      <List>
        <li>
          <B>Tu vi đan:</B> cộng thẳng tu vi. Uống nhiều sẽ tích đan độc; quá {a.toxicity.threshold}{" "}
          thì đan kém tác dụng dần. Mỗi trận giảm {a.toxicity.decayPerRun}.
        </li>
        <li>
          <B>Đan độ kiếp:</B> bắt buộc có khi độ kiếp, mỗi đại cảnh giới một loại.
        </li>
        <li>
          <B>Đan hỗ trợ độ kiếp:</B> tăng tỉ lệ thành công hoặc giảm mất mát khi thất bại.
        </li>
        <li>
          <B>Buff đan:</B> tăng sức cho một hai trận kế tiếp. Uống trước khi đánh giới khó.
        </li>
        <li>
          <B>Tẩy Tủy Đan:</B> đổi lại linh căn của tu sĩ uống.
        </li>
      </List>
      <P>
        Luyện hỏng vẫn được kinh nghiệm Đan thuật, mỗi cấp thêm {pct(a.perLevel)} tỉ lệ thành công.
        Phẩm của đan theo thảo dược kém nhất bỏ vào, nên đừng trộn cây tốt với cây thường.
      </P>
      <P>
        <B>Ghép thảo dược:</B> trong Hành trang, mục Thảo dược, chạm một cây để ghép {a.fuseCount}{" "}
        cây cùng loại cùng phẩm thành 1 cây phẩm trên. Không tốn linh thạch, không thất bại.
      </P>
      <P>
        <B>Đan văn:</B> mỗi viên tu vi đan hoặc buff đan luyện thành có {pct(a.pattern.chance)} cơ
        hội mang vân, tác dụng gấp {a.pattern.power.toLocaleString("vi-VN")} lần mà đan độc không
        tăng thêm.
      </P>
      <P>
        <B>Đan lô:</B> tăng tỉ lệ thành công và cơ hội đan lên một bậc phẩm. Mỗi lần luyện dùng một
        lô, chọn ở màn Luyện đan. Phá đảo lần đầu các giới sau thì boss rơi lô mới:{" "}
        {FURNACES.filter((f) => f.zoneId !== null)
          .map((f) => `${f.name} (${GAME_DATA.zones.find((z) => z.id === f.zoneId)?.name})`)
          .join(", ")}
        . Mỗi lô nâng được tới cấp {FURNACE_RULES.maxLevel} bằng linh thạch và tinh thiết, không
        thất bại. Lô cùng hệ với một thảo dược của đan phương thì thêm{" "}
        {pct(FURNACE_RULES.match.chance)} thành công, nên giữ lô cũ để đổi qua lại.
      </P>
      <P>
        <B>Đan phương:</B> đan độ kiếp, Tụ Khí Đan và Thanh Tâm Đan ai cũng biết sẵn.{" "}
        {Object.keys(RECIPE_FIND).length} đan phương còn lại phải tìm: phá đảo giới lần đầu chắc
        chắn có một cái, sau đó mỗi lần hạ boss có {pct(RECIPE_DROP.boss)}, mỗi rương dược có{" "}
        {pct(RECIPE_DROP.chest)}. Không bao giờ ra trùng.
      </P>
    </>
  );
}

function ManhLen() {
  return (
    <List>
      <li>
        <B>Linh mạch:</B> mua bằng linh thạch, mọi tu sĩ cùng hưởng. Nên mua sớm. Đi hết một hình
        mới tới Đạo Quả, và chỉ chọn được một Đạo Quả. Đường chấm vàng là đường tắt. Đổi ý thì bấm
        Tẩy tủy để lấy lại toàn bộ linh thạch. Giữ nút Nâng để nâng liên tục.
      </li>
      <li>
        <B>Bảo Các:</B> mua rương bằng linh thạch để lấy thảo dược, bí tịch, trang bị hoặc trứng
        linh thú. Tỉ lệ ghi ngay trong màn. Phá đảo giới cao hơn thì đồ trong rương tốt hơn, giá
        cũng tăng.
      </li>
      <li>
        <B>Kinh mạch:</B> của riêng từng tu sĩ, mở ở tab Tu sĩ. Chơi tu sĩ nào thì tu sĩ đó lên cấp
        thông thạo và có điểm.
      </li>
      <li>
        <B>Đạo tâm:</B> mỗi tu sĩ có 5 thử thách, xong thì được Ngộ đạo và chỉ số vĩnh viễn.
      </li>
      <li>
        <B>Chỉ số:</B> ở tab Tu sĩ, bấm số Lực chiến để biết nó đến từ đâu và còn nâng được chỗ nào;
        bấm bảng chỉ số để xem nguồn của từng dòng. Đổi tu sĩ ở góc trái thanh trên.
      </li>
      <li>
        <B>Tu sĩ mới:</B> xem điều kiện ở tab Tu sĩ, đủ thì bấm Mở khóa. Bậc càng cao càng khó mở và
        càng mạnh:{" "}
        {TIERS.map(
          (t) => `${t.name} (${t.names.join(", ")}${t.power > 0 ? `, +${t.power}%` : ""})`,
        ).join("; ")}
        . Phần trăm cộng vào sinh lực và công.
      </li>
    </List>
  );
}

function CacGioi() {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {ZONE_LADDER.map((z, i) => {
        const prev = ZONE_LADDER[i - 1];
        return (
          <li key={z.id}>
            <span className="flex items-baseline justify-between gap-2">
              <B>
                {z.tier}. {z.name}
              </B>
              <ElementTag id={combatElement(z)} />
            </span>
            <span className="text-muted">
              {prev ? `Mở khi phá đảo ${prev.name}.` : "Mở từ đầu."} {z.mechanicDesc}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function CheDo() {
  return (
    <List>
      {MODES.map((m) => (
        <li key={m.id}>
          <B>{m.name}:</B> {m.desc}
        </li>
      ))}
      <li>
        <B>Giới và độ khó:</B> phá đảo một giới thì mở giới kế ở Lịch luyện, và mở độ khó cao hơn
        một bậc ở giới vừa phá, không cần đủ cảnh giới. Độ khó mỗi giới phải leo riêng. Năm bậc là
        Lịch luyện, {DIFFICULTIES.map((d) => d.name).join(", ")}. Lên một độ khó khó ngang lên một
        giới, cấp đồ rơi cũng cao thêm như lên một giới. Bậc càng cao thưởng càng nhiều, nhất là tu
        vi, đồ rơi càng tốt, và lần đầu phá đảo có thưởng riêng. Muốn lên cảnh giới nhanh thì cày
        giới cũ ở bậc cao nhất bạn thắng được.
      </li>
      <li>
        <B>Bậc trận:</B> số thứ tự của giới, cộng thêm một cho mỗi độ khó trên Lịch luyện. Hai trận
        cùng bậc khó gần như nhau. Mảnh vũ khí truyền thuyết và pháp tướng ở Ngoại trang đòi đúng
        bậc này, hiện ở góc thẻ giới khi chọn trận.
      </li>
    </List>
  );
}

function MacKet() {
  return (
    <List>
      <li>
        <B>Chết sớm:</B> đừng đứng yên, đi vòng quanh bầy yêu thú để gom linh khí. Mặc đủ đồ và mua
        nút sinh lực ở Linh mạch.
      </li>
      <li>
        <B>Đánh không đau:</B> dồn vài thần thông lên cấp tối đa để hợp kích, thay vì cái nào cũng
        nâng một ít. Để ý hệ khắc.
      </li>
      <li>
        <B>Tu vi không tăng:</B> bạn đang ở bình cảnh, cần độ kiếp.
      </li>
      <li>
        <B>Thiếu tinh thiết:</B> phân giải đồ phẩm thấp ở Hành trang.
      </li>
      <li>
        <B>Sợ mất save:</B> game tự sao lưu mỗi ngày; vào Cài đặt (cột phải Động phủ) để tải file
        save về máy.
      </li>
      <li>
        <B>Muốn chơi lại từ đầu:</B> bấm “Chơi lại từ đầu” ở cuối màn Cài đặt; đổi ý thì khôi phục
        bản sao lưu ở cùng màn. Không cần các bản cũ nữa thì bấm “Xóa hết save cũ”.
      </li>
    </List>
  );
}

function LinhSung() {
  const r = PET_RULES;
  return (
    <>
      <P>
        Tu sĩ nào cũng mang được <B>một linh sủng</B>, riêng <B>Ngự thú sư mang hai con</B> và làm
        chúng mạnh thêm theo cấp trong trận. Linh sủng có mặt từ giây đầu, không chiếm ô thần thông
        và không chết. Triệu Linh Hồ vẫn là thần thông riêng, có thể dùng cùng lúc.
      </P>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {PETS.map((p) => (
          <li key={p.id}>
            <B>{p.name}</B> <ElementTag id={p.element} />: {petTalentText(p, "pham")}{" "}
            <span className="text-muted">({petUnlock(p, {}).text})</span>
          </li>
        ))}
      </ul>
      <P>
        <B>Trứng linh thú</B> rơi từ tinh anh ({pct(r.eggs.eliteChance)}) và boss (
        {pct(r.eggs.bossChance)}), cũng mua được ở Bảo Các. Nở ra một con bất kỳ cùng phẩm với
        trứng. Giới càng cao thì trứng càng dễ có phẩm tốt.
      </P>
      <P>
        <B>Con trùng</B> dùng được hai cách. Dung hợp: {r.fuseCopies} con cùng loại, cùng phẩm (tính
        cả con đang nuôi) thành một con phẩm trên, giữ nguyên kinh nghiệm. Cho ăn: đổi con trùng
        hoặc thảo dược lấy kinh nghiệm cho bất kỳ linh sủng nào.
      </P>
      <P>
        Phẩm càng cao thì tài càng mạnh và cấp tối đa càng cao, từ {r.maxLevel[0]} ở Phàm phẩm tới{" "}
        {r.maxLevel[6]} ở Thần phẩm.
      </P>
    </>
  );
}

function BossRieng() {
  return (
    <>
      <P>
        Từ <B>pha 2</B> boss dùng thêm đòn riêng, <B>pha 3</B> thêm tuyệt chiêu. Vùng màu đỏ là sắp
        nổ, ra khỏi đó trước khi nó đầy.
      </P>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {ZONE_LADDER.map((z) => {
          const special = GAME_DATA.bosses.find((b) => b.id === z.boss.id)?.special;
          if (!special) return null;
          return (
            <li key={z.id} className="px-frame bg-panel-2 p-2 leading-tight">
              <B>{GAME_DATA.monsters.find((m) => m.id === z.boss.id)?.name}</B>,{" "}
              {beastRealm(z.id, "thuong", "boss").name}
              {[special.move, special.ultimate].map((id) => (
                <span key={id} className="block">
                  {BOSS_MOVES[id].name}: <span className="text-muted">{BOSS_MOVES[id].hint}</span>
                </span>
              ))}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export const GUIDE: readonly GuideSection[] = [
  { id: "bat-dau", title: "Bắt đầu từ đâu", inRun: false, body: BatDau },
  { id: "trong-tran", title: "Trong trận", inRun: true, body: TrongTran },
  { id: "dung-hop", title: "Hợp kích thần thông", inRun: true, body: DungHop },
  { id: "ngu-hanh", title: "Hệ và tương khắc", inRun: true, body: NguHanh },
  { id: "canh-gioi", title: "Tu vi và độ kiếp", inRun: false, body: CanhGioi },
  { id: "trang-bi", title: "Trang bị", inRun: false, body: TrangBi },
  { id: "cong-phap", title: "Công pháp", inRun: false, body: CongPhap },
  { id: "linh-sung", title: "Linh sủng", inRun: false, body: LinhSung },
  { id: "luyen-dan", title: "Luyện đan", inRun: false, body: LuyenDan },
  { id: "manh-len", title: "Mạnh lên lâu dài", inRun: false, body: ManhLen },
  { id: "cac-gioi", title: "Các giới", inRun: true, body: CacGioi },
  { id: "boss", title: "Đòn riêng của boss", inRun: true, body: BossRieng },
  { id: "che-do", title: "Chế độ chơi", inRun: false, body: CheDo },
  { id: "mac-ket", title: "Khi bị kẹt", inRun: false, body: MacKet },
];

/** Danh sách mục gập mở được; `openId` là mục mở sẵn. */
export function GuideSections({
  sections,
  openId,
}: {
  sections: readonly GuideSection[];
  openId?: string | undefined;
}) {
  return (
    <div className="flex flex-col gap-2">
      {sections.map((s) => (
        <details key={s.id} id={s.id} open={s.id === openId} className="px-frame bg-panel">
          <summary className="min-h-11 cursor-pointer content-center px-3 text-2xl text-gold">
            {s.title}
          </summary>
          <div className="flex flex-col gap-3 px-3 pb-3 text-lg">
            <s.body />
          </div>
        </details>
      ))}
    </div>
  );
}
