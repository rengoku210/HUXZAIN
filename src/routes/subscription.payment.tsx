import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/subscription/payment")({
  beforeLoad: () => {
    throw redirect({ to: "/seller/subscription/payment" });
  },
});
