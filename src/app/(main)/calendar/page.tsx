import { redirect } from "next/navigation";

// Keep old bookmarks useful. Mobile /stocks routes through the Plan hub.
export default function LegacyCalendarPage() {
  redirect("/stocks");
}
