import { requirePermission } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ImportForm } from "./ImportForm";

export const metadata = { title: "Import products" };

export default async function ImportPage() {
  await requirePermission("manageProducts");
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Import products" subtitle="Add all your products and today's stock from one spreadsheet" />
      <ImportForm />
    </div>
  );
}
