"use client";
import { Button } from "@/components/ui/button";
export default function Error({ reset }: { reset: () => void }) {
  return <div role="alert" className="space-y-3 p-6"><p>Unable to load the task catalog. Check your access or try again.</p><Button onClick={reset}>Try again</Button></div>;
}
