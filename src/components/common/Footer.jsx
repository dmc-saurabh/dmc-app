import CopyrightFooter from './CopyrightFooter'

export default function Footer() {
  return (
    <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-6 py-4 text-xs text-muted-foreground">
      <CopyrightFooter className="m-0" />

      <img className="h-7 w-auto" src="/dmc-logo-mark.png" alt="DMC logo" />
    </footer>
  )
}