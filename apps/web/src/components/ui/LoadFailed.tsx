import { useNavigate } from "react-router";
import { Button } from "./Button.tsx";

/** Không tải được một phần của game: nói rõ và luôn có đường ra. */
export function LoadFailed({ note }: { note?: string }) {
  const navigate = useNavigate();
  return (
    <div
      role="alert"
      className="flex h-full flex-col items-center justify-center gap-4 bg-ink p-6 text-center"
    >
      <p className="m-0 text-3xl leading-none text-gold">Chưa tải được</p>
      <p className="m-0 max-w-xs text-lg leading-tight text-muted">
        Mạng yếu, hoặc game vừa có bản mới. {note}
      </p>
      <Button
        variant="primary"
        className="min-h-14 w-full max-w-xs text-2xl!"
        onClick={() => location.reload()}
      >
        Tải lại
      </Button>
      <Button className="w-full max-w-xs" onClick={() => void navigate("/")}>
        Về Động phủ
      </Button>
    </div>
  );
}
