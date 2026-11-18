"use client";
import { Button } from "@/components/ui/button";
export default function Error({ reset }: { reset: () => void }) { return <div role="alert" className="space-y-3"><p>Finance master data could not be loaded.</p><Button onClick={reset}>Try again</Button></div>; }
