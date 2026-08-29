import ExportClient from "@/components/export-client";
import { CLASSES } from "@/lib/utils";

export const metadata = {
  title: "Export Data | Makoons ERP",
  description: "Export reports to Excel",
};

export default function ExportPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Export Data</h1>
        <p className="text-muted-foreground">
          Download detailed reports and summaries in Excel format.
        </p>
      </div>
      <ExportClient classes={CLASSES} />
    </div>
  );
}
