export default function Loading() {
  return (
    <div className="min-h-screen bg-[#0d0d0e] flex items-center justify-center p-4">
      <div className="flex items-center gap-2 text-zinc-500 font-mono text-xs">
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
        <span>Loading...</span>
      </div>
    </div>
  );
}
