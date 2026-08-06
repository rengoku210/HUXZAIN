import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/listings")({
  beforeLoad: () => {
    throw redirect({ to: "/seller/listings" });
  },
});
