import Link from "next/link";
import { signOut } from "@/app/login/actions";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-soft">
      <header className="sticky top-0 z-30 bg-navy text-white print:hidden">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-3">
          <Link href="/admin" className="flex min-h-11 items-center gap-2 px-1 font-extrabold tracking-wide">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/scs-mark.webp" alt="SCS" width={131} height={128} className="h-10 w-10 rounded-lg bg-white object-contain p-0.5" />
            <span className="text-[15px] font-semibold">SCS Trials</span>
          </Link>
          <div className="ml-auto flex items-center">
            <Link href="/admin/settings" className="flex min-h-11 items-center px-3 text-[15px] font-semibold">
              Settings
            </Link>
            <form action={signOut}>
              <button className="flex min-h-11 items-center px-3 text-[15px] font-semibold opacity-80">Log out</button>
            </form>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
