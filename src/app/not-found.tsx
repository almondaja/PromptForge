import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid place-items-center min-h-[60vh] text-center p-10">
      <div className="text-5xl font-bold">404</div>
      <p className="text-zinc-400 mt-2">This page does not exist in PromptForge.</p>
      <Link href="/" className="btn-primary mt-6">
        Back to dashboard
      </Link>
    </div>
  );
}
