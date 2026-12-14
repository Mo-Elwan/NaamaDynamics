import React from "react";
import { ServiceStudioEditor } from "@/components/ServiceStudioEditor";

export default async function EditServicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ServiceStudioEditor serviceId={id} />;
}
