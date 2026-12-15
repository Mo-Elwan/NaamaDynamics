"use client";

import React from "react";
import { useParams } from "next/navigation";
import { DynamicServiceApplyWizard } from "@/components/DynamicServiceApplyWizard";

export default function DynamicServiceApplyPage() {
  const params = useParams<{ id: string }>();
  return <DynamicServiceApplyWizard serviceId={params.id} />;
}
