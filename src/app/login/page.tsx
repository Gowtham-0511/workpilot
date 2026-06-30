import Image from "next/image";
import { ArrowRight, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { TimeHero, WorldClocks } from "@/components/login/time-hero";
import { signInAction } from "@/actions/auth-actions";

interface LoginPageProps {
  searchParams: Promise<{
    error?: string;
  }>;
}

const REGIONS = ["India", "USA", "Canada", "Singapore", "UAE"] as const;

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const error = params.error;

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-background text-foreground lg:h-dvh">
      {/* azure instrument accent at the very top edge */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />

      {/* ambient aurora */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            "radial-gradient(80% 55% at 15% -5%, color-mix(in oklch, var(--primary), transparent 82%), transparent 60%)",
        }}
      />
      {/* faint week grid, fading toward the edges */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in oklch, var(--foreground), transparent 94%) 1px, transparent 1px)",
          backgroundSize: "calc(100%/7) 100%",
          maskImage:
            "radial-gradient(120% 90% at 20% 30%, black 30%, transparent 80%)",
        }}
      />

      {/* top bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-8 py-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center rounded-lg bg-white p-1.5 shadow-sm ring-1 ring-black/5">
            <Image
              src="/systechlogo.png"
              alt="Systech"
              width={251}
              height={231}
              priority
              className="h-7 w-auto"
            />
          </span>
          <span className="text-base font-semibold tracking-tight">
            Workpilot
          </span>
        </div>
        <ThemeToggle />
      </header>

      {/* center: the instrument */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-8 px-8 py-4 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className="w-full min-w-0 max-w-2xl">
          <p className="font-clock text-[0.72rem] uppercase tracking-[0.32em] text-muted-foreground">
            Workforce Operating System
          </p>

          <div className="mt-5">
            <TimeHero />
          </div>

          <h1 className="mt-6 max-w-xl font-display text-4xl font-semibold leading-[1.05] tracking-tight xl:text-5xl">
            Your week starts here.
          </h1>
          <p className="mt-3 max-w-lg text-base leading-relaxed text-muted-foreground">
            Sign in with your Systech account to log hours, track allocation,
            and move approvals — across every region you work in.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-7 flex max-w-md items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <span className="font-semibold">Sign-in failed.</span>{" "}
                <span className="text-destructive/90">{error}</span>
              </div>
            </div>
          )}

          <div className="mt-5">
            <form action={signInAction}>
              <Button
                asChild
                variant="outline"
                className="group h-14 w-full max-w-sm justify-center gap-3 rounded-xl border-border bg-card px-6 text-[0.95rem] font-medium shadow-lg shadow-primary/5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card hover:shadow-xl hover:shadow-primary/15"
              >
                <button type="submit">
                  <svg
                    className="size-5"
                    viewBox="0 0 23 23"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    <path fill="#f35325" d="M1 1h10v10H1z" />
                    <path fill="#81bc06" d="M12 1h10v10H12z" />
                    <path fill="#05a6f0" d="M1 12h10v10H1z" />
                    <path fill="#ffba08" d="M12 12h10v10H12z" />
                  </svg>
                  Sign in with Microsoft
                  <ArrowRight className="size-4 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                </button>
              </Button>
            </form>

            <p className="mt-4 font-clock text-[0.72rem] uppercase tracking-[0.18em] text-muted-foreground/80">
              Single sign-on · Microsoft Entra ID · Audit-logged
            </p>
          </div>
        </div>

        {/* secondary instrument: regions on the clock */}
        <div className="hidden shrink-0 lg:block lg:border-l lg:border-border lg:pl-10">
          <WorldClocks />
        </div>
      </div>

      {/* footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-2 px-8 py-3 font-clock text-[0.72rem] tracking-[0.14em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {REGIONS.map((region, i) => (
            <span key={region} className="flex items-center gap-2">
              {i > 0 && <span className="opacity-30">·</span>}
              {region}
            </span>
          ))}
        </span>
        <span className="opacity-70">© {new Date().getFullYear()} Systech</span>
      </footer>
    </main>
  );
}
