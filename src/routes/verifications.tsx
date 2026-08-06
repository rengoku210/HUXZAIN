import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/verifications")({
  beforeLoad: () => {
    throw redirect({ to: "/seller/verification" });
  },
});
