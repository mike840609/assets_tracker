import { Skeleton } from "@/components/ui/skeleton";

// Nested routes supply their own loading UI. Keep the shared shell small.
export default function MainLoading() {
  return <Skeleton aria-hidden className="h-10 w-36 rounded-lg md:h-9" />;
}
