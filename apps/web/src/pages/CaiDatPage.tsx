import type { GameState, SnapshotView } from "@tt/shared";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { forgetCharacter } from "../app/selected-character.ts";
import { AudioToggles } from "../components/ui/AudioToggles.tsx";
import { Button } from "../components/ui/Button.tsx";
import { PageHeader } from "../components/ui/PageHeader.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Modal } from "../components/ui/Modal.tsx";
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
    <div className="flex flex-col gap-3 p-4">
      <PageHeader title="Cài đặt" />
      <Link
        to="/huong-dan"
        className="px-btn flex min-h-11 items-center justify-center bg-panel pb-1 text-xl text-text no-underline"
      >
        Hướng dẫn chơi
      </Link>
      {msg ? <Card className="text-lg text-gold">{msg}</Card> : null}

      <AccountSection />

      <section aria-label="Sao lưu" className="flex flex-col gap-2">
        <h2 className="m-0 text-2xl">Sao lưu</h2>
        <p className="m-0 text-lg text-muted">
          Mỗi ngày tự sao lưu một bản, giữ 14 bản gần nhất. Bản sao lưu nằm cùng máy chủ, nên thỉnh
          thoảng hãy tải file save về máy cho chắc.
        </p>
        <div className="flex gap-2">
          <Button
            variant="primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("POST", "/snapshots");
                return "Đã sao lưu.";
              })
            }
          >
            Sao lưu ngay
          </Button>
          <Button disabled={busy} onClick={exportFile}>
            Tải file save
          </Button>
        </div>
        <Button disabled={busy} onClick={() => fileRef.current?.click()}>
          Nhập file save…
        </Button>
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
        {list === null ? (
          <p className="m-0 text-lg text-muted">Đang tải…</p>
        ) : list.length === 0 ? (
          <p className="m-0 text-lg text-muted">Chưa có bản nào.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {list.map((s) => (
              <li key={s.id}>
                <Card className="flex items-center gap-3 text-lg">
                  <div className="min-w-0 flex-1">
                    <div>{when(s.createdAt)}</div>
                    <div className="text-base text-muted">
                      {REASON[s.reason]} · {fmtBytes(s.bytes)}
                    </div>
                  </div>
                  <Button disabled={busy} onClick={() => setPending({ kind: "restore", snap: s })}>
                    Khôi phục
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        )}
        {list?.length ? (
          <Button variant="danger" disabled={busy} onClick={() => setPending({ kind: "clear" })}>
            Xóa hết save cũ…
          </Button>
        ) : null}
      </section>

      <InstallCard />

      <h2 className="m-0 text-2xl">Âm thanh</h2>
      <AudioToggles />

      <ResetSection />

      <Modal
        open={pending?.kind === "clear"}
        title="Xóa hết save cũ?"
        onClose={() => setPending(null)}
      >
        <p className="m-0 mb-3 text-lg">
          Xóa {list?.length ?? 0} bản sao lưu của tài khoản này, không lấy lại được. Tiến trình đang
          chơi giữ nguyên, và game tự lưu ngay một bản mới của nó.
        </p>
        <div className="flex flex-col gap-3">
          <Button variant="danger" onClick={confirm}>
            Xóa hết
          </Button>
          <Button onClick={() => setPending(null)}>Thôi</Button>
        </div>
      </Modal>

      <Modal
        open={pending !== null && pending.kind !== "clear"}
        title={pending?.kind === "import" ? "Nhập file save?" : "Khôi phục bản này?"}
        onClose={() => setPending(null)}
      >
        <p className="m-0 mb-3 text-lg">
          {pending?.kind === "import"
            ? `Dữ liệu hiện tại sẽ bị thay bằng file ${pending.file.name}.`
            : pending?.kind === "restore"
              ? `Dữ liệu hiện tại sẽ quay về lúc ${when(pending.snap.createdAt)}.`
              : ""}{" "}
          Bản hiện tại được tự sao lưu trước, nên vẫn quay lại được. Lịch sử trận và nhật ký không
          bị xóa.
        </p>
        <Button variant="primary" className="w-full" onClick={confirm}>
          Đồng ý
        </Button>
      </Modal>
    </div>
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
      <h2 className="m-0 text-2xl">Chơi lại từ đầu</h2>
      <p className="m-0 text-lg text-muted">
        Xóa hết tiến trình và nhập đạo lại như người mới. Game tự sao lưu trước khi xóa.
      </p>
      <Button
        variant="danger"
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
            <p role="alert" className="m-0 text-[#f87171]">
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
      <h2 className="m-0 text-2xl">Cài lên màn hình chính</h2>
      {canInstall ? (
        <Button variant="primary" onClick={() => void pwa.install()}>
          Cài Tu Tiên
        </Button>
      ) : (
        <p className="m-0 text-lg text-muted">
          {isIos()
            ? "Trên iPhone: bấm nút Chia sẻ của Safari rồi chọn “Thêm vào MH chính”."
            : "Mở menu trình duyệt rồi chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”."}{" "}
          Game sẽ mở toàn màn hình, khóa dọc như một app.
        </p>
      )}
    </section>
  );
}
