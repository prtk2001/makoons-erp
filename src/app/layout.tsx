import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Makoons School Management",
  description: "Fee & Admission Management System for Makoons School",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-gray-50`}>
        <Sidebar />
        <main className="md:ml-64 min-h-screen">
          {/* pt-14 on mobile for the fixed top bar, normal padding on desktop */}
          <div className="p-4 pt-18 md:p-6 md:pt-6 lg:p-8">{children}</div>
        </main>
      </body>
    </html>
  );
}
