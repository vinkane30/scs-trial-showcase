import type { Lang } from "@/lib/fields";
import { makeT } from "@/lib/i18n";

/** Plain HTML form: works even before JavaScript loads on a slow connection. */
export default function PinForm({ slug, lang, error }: { slug: string; lang: Lang; error?: "wrong" | "locked" }) {
  const T = makeT(lang);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <span className="mb-6 self-start rounded-lg bg-navy px-3 py-1 text-xl font-extrabold tracking-wide text-white">SCS</span>
      <h1 className="text-2xl font-bold text-navy">{T("pinTitle")}</h1>
      <p className="mb-5 mt-1 text-muted">{T("pinHelp")}</p>
      <form method="post" action={`/api/t/${slug}/unlock`} className="space-y-4">
        <input
          name="pin"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{4,6}"
          maxLength={6}
          required
          autoFocus
          aria-label={T("pinTitle")}
          className="field-input text-center text-3xl tracking-[0.5em]"
        />
        {error && (
          <p role="alert" className="font-semibold text-red-700">
            {error === "locked" ? T("pinLocked") : T("pinWrong")}
          </p>
        )}
        <button className="btn btn-primary w-full text-lg">{T("open")}</button>
      </form>
    </main>
  );
}
