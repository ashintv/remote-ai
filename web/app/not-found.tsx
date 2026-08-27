import Link from "next/link";
import { Terminal, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0d0d0e] text-zinc-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-4">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] border border-white/[0.08] text-zinc-300">
          <Terminal size={24} />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">404</h1>
        <p className="text-sm text-zinc-400">
          The page or session stream you are looking for could not be found.
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-medium text-black hover:bg-zinc-200 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
