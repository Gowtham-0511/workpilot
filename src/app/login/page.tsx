import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowRight, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { TimeHero, WorldClocks } from "@/components/login/time-hero";
import { signInAction } from "@/actions/auth-actions";
import { getCurrentUser } from "@/lib/auth";

interface LoginPageProps {
  searchParams: Promise<{
    error?: string;
  }>;
}

const REGIONS = ["India", "USA", "Canada", "Singapore", "UAE"] as const;

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const error = params.error;

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-background text-foreground lg:h-dvh">
      {/* azure instrument accent at the very top edge */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_16px_2px] shadow-primary/60" />

      {/* ambient radiant atmosphere */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            "radial-gradient(75% 55% at 12% 0%, color-mix(in oklch, var(--primary), transparent 72%), transparent 65%), radial-gradient(60% 50% at 88% 95%, color-mix(in oklch, var(--primary), transparent 85%), transparent 60%)",
        }}
      />
      {/* faint week grid, fading toward the edges */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in oklch, var(--primary), transparent 90%) 1px, transparent 1px)",
          backgroundSize: "calc(100%/7) 100%",
          maskImage:
            "radial-gradient(110% 85% at 25% 35%, black 35%, transparent 85%)",
        }}
      />

      {/* top bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-8 py-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center rounded-xl bg-white p-2 shadow-sm ring-1 ring-black/10">
            <Image
              src="/systechlogo.png"
              alt="Systech"
              width={251}
              height={231}
              priority
              className="h-7 w-auto"
            />
          </span>
          <span className="text-base font-bold tracking-tight text-foreground">
            Workpilot
          </span>
        </div>
        <ThemeToggle />
      </header>

      {/* center: the instrument */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-8 px-8 py-4 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <div className="w-full min-w-0 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-3 py-1 font-clock text-[0.72rem] font-semibold uppercase tracking-[0.28em] text-primary shadow-sm shadow-primary/10 dark:border-primary/35 dark:bg-primary/15">
            <span className="size-1.5 rounded-full bg-primary animate-pulse shadow-[0_0_8px] shadow-primary" />
            Workforce Operating System
          </div>

          <div className="mt-5">
            <TimeHero />
          </div>

          <h1 className="mt-6 max-w-xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-foreground xl:text-5xl">
            Your week starts here.
          </h1>
          <p className="mt-3 max-w-lg text-base leading-relaxed text-muted-foreground font-normal">
            Sign in with your Systech account to log hours, track allocation,
            and move approvals — across every region you work in.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-6 flex max-w-md items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive shadow-sm"
            >
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <span className="font-semibold">Sign-in failed.</span>{" "}
                <span className="text-destructive/90">{error}</span>
              </div>
            </div>
          )}

          <div className="mt-6">
            <form action={signInAction}>
              <Button
                asChild
                variant="outline"
                className="group h-14 w-full max-w-sm justify-center gap-3.5 rounded-xl border-border/90 bg-card/90 px-6 text-[0.95rem] font-semibold text-foreground shadow-[0_4px_20px_-2px_rgba(0,128,255,0.12)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-card hover:text-foreground hover:shadow-[0_8px_30px_-4px_rgba(0,128,255,0.25)] dark:border-border/70 dark:bg-card/80 dark:shadow-[0_4px_24px_-2px_rgba(56,189,248,0.15)] dark:hover:border-primary dark:hover:shadow-[0_8px_32px_-2px_rgba(56,189,248,0.3)]"
              >
                <button type="submit">
                  <svg
                    className="size-5 shrink-0"
                    viewBox="0 0 23 23"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    <path fill="#f35325" d="M1 1h10v10H1z" />
                    <path fill="#81bc06" d="M12 1h10v10H12z" />
                    <path fill="#05a6f0" d="M1 12h10v10H1z" />
                    <path fill="#ffba08" d="M12 12h10v10H1z" />
                  </svg>
                  <span>Sign in with Microsoft</span>
                  <ArrowRight className="size-4 -translate-x-1 text-primary opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                </button>
              </Button>
            </form>

            <p className="mt-4 flex items-center gap-2 font-clock text-[0.72rem] uppercase tracking-[0.18em] text-muted-foreground font-medium">
              <span>Single sign-on</span>
              <span className="text-primary/60">·</span>
              <span>Microsoft Entra ID</span>
              <span className="text-primary/60">·</span>
              <span>Audit-logged</span>
            </p>
          </div>
        </div>

        {/* secondary instrument: regions on the clock */}
        <div className="hidden shrink-0 lg:block lg:border-l lg:border-border/80 lg:pl-10">
          <WorldClocks />
        </div>
      </div>

      {/* footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-2 px-8 py-4 font-clock text-[0.72rem] tracking-[0.14em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {REGIONS.map((region, i) => (
            <span key={region} className="flex items-center gap-2.5">
              {i > 0 && <span className="text-primary/40">·</span>}
              <span className="hover:text-foreground transition-colors">{region}</span>
            </span>
          ))}
        </span>
        <span className="text-muted-foreground/80 font-medium">© {new Date().getFullYear()} Systech</span>
      </footer>
    </main>
  );
}
