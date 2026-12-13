/** Polite full-page message, shown in both languages (we don't know the reader's choice yet). */
export default function Notice({ id, en, children }: { id: string; en: string; children?: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="mb-6 rounded-lg bg-navy px-3 py-1 text-xl font-extrabold tracking-wide text-white">SCS</span>
      <h1 className="text-2xl font-bold text-navy">{id}</h1>
      <p className="mt-2 text-lg text-muted">{en}</p>
      {children}
    </main>
  );
}
