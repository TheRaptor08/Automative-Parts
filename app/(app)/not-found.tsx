import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-slate-500">This entry does not exist, or your role cannot see it.</p>
      <div className="mt-6"><LinkButton href="/">Back to dashboard</LinkButton></div>
    </div>
  );
}
