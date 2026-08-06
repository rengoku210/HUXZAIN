import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/trust-center")({
  beforeLoad: () => {
    throw redirect({ to: "/how-it-works" });
  },
});
