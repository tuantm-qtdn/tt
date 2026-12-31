import { type GameState, highestRealm, REALMS, type SnapshotView } from "@tt/shared";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { forgetCharacter, useSelectedRow } from "../app/selected-character.ts";
import { AudioToggles } from "../components/ui/AudioToggles.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Confirm, Section, SubScreen } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { CharacterIcon } from "../components/ui/SheetIcon.tsx";
import { AccountSection } from "./TaiKhoan.tsx";
import { clearRunLog } from "../game/run-store.ts";
import { isIos, isStandalone, pwa } from "../pwa.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const REASON: Record<SnapshotView["reason"], string> = {
  auto: "Tự động",
  manual: "Tự tay",
  "before-restore": "Trước khi khôi phục",
  "before-import": "Trước khi nhập file",
  "before-reset": "Trước khi chơi lại",
};

export const fmtBytes = (n: number) =>
  n < 1024
    ? `${n} B`
    : n < 1024 * 1024
      ? `${Math.round(n / 1024)} KB`
      : `${(Math.round((n / 1024 / 1024) * 10) / 10).toLocaleString("vi-VN")} MB`;

const when = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

type Pending =
  | { kind: "restore"; snap: SnapshotView }
  | { kind: "import"; file: File }
  | { kind: "clear" }
  | null;

/** Màn Cài đặt (T31): sao lưu, khôi phục, xuất/nhập save, âm thanh. */
export function CaiDatPage() {
  const { refresh } = useGame();
  const [list, setList] = useState<SnapshotView[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [showList, setShowList] = useState(false);
  const player = usePlayer();
  const me = useSelectedRow(player);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    api<SnapshotView[]>("GET", "/snapshots")
      .then(setList)
      .catch((e: unknown) => setMsg(errText(e)));
  }, []);
  useEffect(load, [load]);

  const run = (job: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    job()
      .then(async (text) => {
        setMsg(text);
        await refresh();
        load();
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  const exportFile = () =>
    run(async () => {
      const save = await api<{ createdAt: string }>("GET", "/export");
      const blob = new Blob([JSON.stringify(save)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `tu-tien-${save.createdAt.slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      return "Đã tải file save về máy.";
    });

  const confirm = () => {
    const p = pending;
    setPending(null);
    setShowList(false);
    if (p?.kind === "restore")
      run(async () => {
        await api("POST", `/snapshots/${p.snap.id}/restore`);
        return `Đã khôi phục bản ${when(p.snap.createdAt)}.`;
      });
    if (p?.kind === "import")
      run(async () => {
        let body: unknown;
        try {
          body = JSON.parse(await p.file.text());
        } catch {
          throw new Error("File không phải JSON");
        }
        await api("POST", "/import", body);
        return "Đã nhập file save.";
      });
    if (p?.kind === "clear")
      run(async () => {
        const { deleted } = await api<{ deleted: number }>("POST", "/snapshots/clear");
        return `Đã xóa ${deleted} bản sao lưu.`;
      });
  };

  return (
    <SubScreen narrow>
      <div className="px-frame flex items-center gap-3 bg-panel p-3">
        <CharacterIcon character={me.id} zoom={2} />
        <p className="m-0 min-w-0 flex-1 truncate text-2xl leading-tight text-gold">
          {player?.name}
          <span className="block text-lg leading-tight text-muted">
            {REALMS[player ? highestRealm(player) : 0]?.name}
          </span>
        </p>
        <Link
          to="/huong-dan"
          className="px-btn flex h-12 shrink-0 items-center bg-panel-2 px-3 pb-1 text-lg leading-none text-text no-underline"
        >
          Hướng dẫn
        </Link>
      </div>
      {msg ? (
        <p role="status" className="px-frame m-0 bg-on px-3 py-2 text-lg leading-tight text-gold">
          {msg}
        </p>
      ) : null}

      <Section title="Âm thanh" />
      <AudioToggles />

      <section aria-label="Sao lưu" className="flex flex-col gap-2">
        <Section title="Sao lưu" />
        <p className="m-0 text-base leading-tight text-muted">
          Mỗi ngày tự lưu một bản, giữ 14 bản gần nhất trên máy chủ. Thỉnh thoảng hãy tải file save
          về máy cho chắc.
        </p>
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="primary"
            className="min-h-13 px-1! text-lg! leading-none"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("POST", "/snapshots");
                return "Đã sao lưu.";
              })
            }
          >
            Lưu ngay
          </Button>
          <Button
            className="min-h-13 px-1! text-lg! leading-none"
            disabled={busy}
            onClick={exportFile}
          >
            Tải file
          </Button>
          <Button
            className="min-h-13 px-1! text-lg! leading-none"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            Nhập file
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="Chọn file save"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPending({ kind: "import", file: f });
            e.target.value = "";
          }}
        />
        <Button disabled={!list?.length} onClick={() => setShowList(true)}>
          {list === null
            ? "Đang tải bản sao lưu…"
            : list.length === 0
              ? "Chưa có bản sao lưu nào"
              : `Xem ${list.length} bản sao lưu ›`}
        </Button>
      </section>

      <InstallCard />

      <AccountSection />

      <ResetSection />

      <Modal
        open={showList}
        title="Bản sao lưu"
        onClose={() => setShowList(false)}
        footer={
          <Button
            variant="danger"
            disabled={busy || !list?.length}
            onClick={() => setPending({ kind: "clear" })}
          >
            Xóa hết save cũ
          </Button>
        }
      >
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {(list ?? []).map((s) => (
            <li
              key={s.id}
              className="px-frame flex items-center gap-3 bg-panel-2 px-3 py-1.5 text-lg leading-tight"
            >
              <span className="min-w-0 flex-1">
                {when(s.createdAt)}
                <span className="block text-base leading-tight text-muted">
                  {REASON[s.reason]} · {fmtBytes(s.bytes)}
                </span>
              </span>
              <Button disabled={busy} onClick={() => setPending({ kind: "restore", snap: s })}>
                Khôi phục
              </Button>
            </li>
          ))}
        </ul>
      </Modal>

      <Confirm
        open={pending?.kind === "clear"}
        title="Xóa hết save cũ?"
        yes="Xóa hết"
        onYes={confirm}
        onNo={() => setPending(null)}
      >
        <p className="m-0">
          Xóa {list?.length ?? 0} bản sao lưu của tài khoản này, không lấy lại được. Tiến trình đang
          chơi giữ nguyên, và game tự lưu ngay một bản mới của nó.
        </p>
      </Confirm>

      <Modal
        open={pending !== null && pending.kind !== "clear"}
        center
        title={pending?.kind === "import" ? "Nhập file save?" : "Khôi phục bản này?"}
        onClose={() => setPending(null)}
        footer={
          <div className="grid grid-cols-[1fr_1.3fr] gap-2">
            <Button className="min-h-13" onClick={() => setPending(null)}>
              Thôi
            </Button>
            <Button variant="primary" className="min-h-13" onClick={confirm}>
              Đồng ý
            </Button>
          </div>
        }
      >
        <p className="m-0 text-center text-lg leading-snug">
          {pending?.kind === "import"
            ? `Dữ liệu hiện tại sẽ bị thay bằng file ${pending.file.name}.`
            : pending?.kind === "restore"
              ? `Dữ liệu hiện tại sẽ quay về lúc ${when(pending.snap.createdAt)}.`
              : ""}{" "}
          Bản hiện tại được tự sao lưu trước, nên vẫn quay lại được. Lịch sử trận và nhật ký không
          bị xóa.
        </p>
      </Modal>
    </SubScreen>
  );
}

/** Chơi lại từ đầu: xóa tiến trình, nhập đạo lại. Server tự sao lưu trước. */
function ResetSection() {
  const { setState } = useGame();
  const player = usePlayer();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = async () => {
    setBusy(true);
    setError(null);
    try {
      const state = await api<GameState>("POST", "/reset", { name: name.trim() });
      await clearRunLog();
      forgetCharacter();
      setState(state);
      void navigate("/");
    } catch (e) {
      setError(errText(e));
      setBusy(false);
    }
  };

  return (
    <section aria-label="Chơi lại từ đầu" className="flex flex-col gap-2">
      <Section title="Chơi lại từ đầu" />
      <Button
        variant="danger"
        className="min-h-13"
        sub="xóa hết tiến trình, game tự sao lưu trước"
        onClick={() => {
          setName(player?.name ?? "");
          setError(null);
          setOpen(true);
        }}
      >
        Chơi lại từ đầu…
      </Button>
      <Modal open={open} title="Chơi lại từ đầu?" onClose={() => setOpen(false)}>
        <form
          className="flex flex-col gap-3 text-lg"
          onSubmit={(e) => {
            e.preventDefault();
            void reset();
          }}
        >
          <p className="m-0">
            Cảnh giới, linh thạch, trang bị, công pháp, tu sĩ, Linh mạch, thành tựu, kỷ lục và nhật
            ký đều về số không.
            {player?.activeRun ? " Trận đang chơi dở cũng bị bỏ." : ""}
          </p>
          <p className="m-0 text-muted">
            Đổi ý thì vào Cài đặt, khôi phục bản “{REASON["before-reset"]}”.
          </p>
          <label className="flex flex-col gap-1">
            Đạo hiệu mới
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              required
              className="px-frame min-h-11 bg-panel-2 px-3 text-xl text-text"
            />
          </label>
          {error ? (
            <p role="alert" className="m-0 text-[#ff8f85]">
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="danger" disabled={busy || !name.trim()}>
            {busy ? "Đang xóa…" : "Xóa hết và chơi lại"}
          </Button>
          <Button disabled={busy} onClick={() => setOpen(false)}>
            Thôi, chơi tiếp
          </Button>
        </form>
      </Modal>
    </section>
  );
}

/** Cài game lên màn hình chính: Android/Chrome có nút, iPhone thì hướng dẫn. */
function InstallCard() {
  const canInstall = useSyncExternalStore(pwa.subscribe, pwa.canInstall);
  if (isStandalone()) return null;
  return (
    <section aria-label="Cài lên màn hình chính" className="flex flex-col gap-2">
      <Section title="Cài lên màn hình chính" />
      {canInstall ? (
        <Button variant="primary" onClick={() => void pwa.install()}>
          Cài Tu Tiên
        </Button>
      ) : (
        <p className="m-0 text-base leading-tight text-muted">
          {isIos()
            ? "Trên iPhone: bấm nút Chia sẻ của Safari rồi chọn “Thêm vào MH chính”."
            : "Mở menu trình duyệt rồi chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”."}{" "}
          Game sẽ mở toàn màn hình, khóa dọc như một app.
        </p>
      )}
    </section>
  );
}
