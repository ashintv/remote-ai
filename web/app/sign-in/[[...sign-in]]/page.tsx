import { SignIn } from "@clerk/nextjs";
import { Terminal } from "lucide-react";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 bg-[#0d0d0e]">
      <div className="w-full max-w-sm">
        {/* App branding */}
        <div className="text-center mb-8">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] text-white mb-3">
            <Terminal size={20} />
          </div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Sign in to RemoteAI
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Access and orchestrate your remote agent streams
          </p>
        </div>

        <SignIn
          appearance={{
            variables: {
              colorBackground: "#141417",
              colorNeutral: "#f4f4f5",
              colorPrimary: "#ffffff",
              colorDanger: "#ef4444",
              borderRadius: "12px",
              fontFamily: "var(--font-geist-sans)",
            },
            elements: {
              card: "shadow-none border border-white/[0.08] bg-[#141417]",
              rootBox: "w-full",
              headerTitle: "hidden",
              headerSubtitle: "hidden",
              socialButtonsBlockButton: "border-white/[0.08] hover:bg-white/[0.04] text-zinc-200 text-xs",
              formButtonPrimary: "bg-white text-black hover:bg-zinc-200 text-xs font-medium py-2.5",
              formFieldInput: "bg-[#0d0d0e] border-white/[0.08] text-zinc-100 text-xs focus:border-white/20",
              footerActionLink: "text-zinc-300 hover:text-white text-xs",
            },
          }}
        />
      </div>
    </div>
  );
}
