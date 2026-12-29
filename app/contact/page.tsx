import type { Metadata } from "next";
import { ContactPage } from "@/components/contact/contact-page";

export const metadata: Metadata = {
  title: "Contact — Creative Cat",
  description:
    "Have an idea, a challenge or a bold vision? Tell Creative Cat what you are making and let's turn it into a meaningful experience together.",
};

export default function Page() {
  return <ContactPage />;
}
