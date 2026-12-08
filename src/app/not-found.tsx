import EmptyState from "@/components/EmptyState";

export default function NotFound() {
  return (
    <EmptyState
      title="Page not found"
      detail="The page you’re looking for doesn’t exist."
      icon="?"
      action={{ href: "/", label: "Back to the dashboard" }}
    />
  );
}
