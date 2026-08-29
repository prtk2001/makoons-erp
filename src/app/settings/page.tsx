import { prisma } from "@/lib/db";
import SettingsClient from "@/components/settings-client";

export const metadata = {
  title: "Settings | Makoons ERP",
  description: "Manage application settings",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await prisma.settings.findFirst();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Configure school information and manage data.
        </p>
      </div>
      <SettingsClient initialSettings={settings} />
    </div>
  );
}
