export function PageStub({ title }: { title: string }) {
  return (
    <div className="p-5">
      <h1 className="m-0 text-3xl text-gold">{title}</h1>
      <p className="text-muted">Màn này sẽ được làm ở các task sau.</p>
    </div>
  );
}
