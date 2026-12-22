"use client";

import type { ErrorInfo } from "next/error";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { adminError } from "@/content/admin";

export default function DashboardError({
  error,
  retry,
}: ErrorInfo) {
  useEffect(() => {
    console.error("[admin]", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 className="text-h2">{adminError.title}</h1>
      <p className="mt-4 text-muted-foreground">{adminError.body}</p>
      <Button
        variant="outline"
        className="mt-8"
        onClick={() => retry()}
      >
        {adminError.retry}
      </Button>
    </div>
  );
}
