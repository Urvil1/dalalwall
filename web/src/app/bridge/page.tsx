import type { Metadata } from "next";
import { BridgeDashboardClient } from "@/components/BridgeDashboardClient";

export const metadata: Metadata = {
  title: "Bridge Dashboard",
  description:
    "See how last night's US moves connect to Indian stocks today, spot out-of-sync global twins, and compare monthly sector winners in INR or USD.",
};

export default function BridgePage() {
  return <BridgeDashboardClient />;
}
