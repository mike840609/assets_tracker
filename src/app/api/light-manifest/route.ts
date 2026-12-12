import manifest from "@/app/manifest";
export function GET() {
  return Response.json(
    { ...manifest(), background_color: "#f9fafb", theme_color: "#f9fafb" },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
