import { LOGO_OPTIONS, Logo, LogoMark, ACTIVE_LOGO } from "@/components/brand/logo";

export const metadata = { title: "EduPulse logo options" };

export default function BrandPage() {
  return (
    <main className="min-h-screen bg-background px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <p className="text-sm font-medium uppercase tracking-wider text-brand">Brand</p>
        <h1 className="mt-1 text-3xl font-bold">EduPulse logo options</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Each option is shown on light and dark backgrounds and at the small
          sizes used for the browser tab and sidebar. The one marked
          &ldquo;In use&rdquo; is what the app currently shows.
        </p>

        <div className="ep-stagger mt-10 grid gap-6 md:grid-cols-3">
          {LOGO_OPTIONS.map((option, index) => (
            <section key={option.id} className="ep-card overflow-hidden">
              <div className="flex items-center justify-between px-5 pt-5">
                <h2 className="font-semibold">
                  {index + 1}. {option.name}
                </h2>
                {option.id === ACTIVE_LOGO && (
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand-strong">
                    In use
                  </span>
                )}
              </div>

              <div className="flex justify-center py-8">
                <LogoMark option={option.id} className="h-28 w-28" animated />
              </div>

              <div className="space-y-3 px-5 pb-5">
                <div className="rounded-lg border bg-white p-4">
                  <Logo option={option.id} />
                </div>
                <div className="rounded-lg bg-ink p-4">
                  <Logo option={option.id} tone="dark" />
                </div>
                <div className="flex items-end gap-4 rounded-lg border p-4">
                  <LogoMark option={option.id} className="h-4 w-4" />
                  <LogoMark option={option.id} className="h-6 w-6" />
                  <LogoMark option={option.id} className="h-10 w-10" />
                  <span className="text-xs text-muted-foreground">tab · menu · app</span>
                </div>
                <p className="text-sm text-muted-foreground">{option.idea}</p>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
