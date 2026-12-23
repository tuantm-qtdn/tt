import { AudioToggles } from "../components/ui/AudioToggles.tsx";

export function ThemPage() {
  return (
    <div className="flex flex-col gap-3 p-5">
      <h1 className="m-0 text-3xl text-gold">Thêm</h1>
      <h2 className="m-0 text-2xl">Âm thanh</h2>
      <AudioToggles />
      <p className="m-0 text-muted">Các mục khác sẽ có ở những bản sau.</p>
    </div>
  );
}
