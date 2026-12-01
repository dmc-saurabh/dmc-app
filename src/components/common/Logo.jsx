export default function Logo({ size = 40, withText = true, light = false }) {
  return (
    <div className={`inline-flex items-center ${light ? 'text-white' : 'text-foreground'}`}>
      {withText ? (
        <div className="flex flex-col items-start">
          <img
            src="/dmc-logo-full.png"
            alt="DMC — Dynamic Mavens Consultancy"
            style={{ height: size * 0.72 }}
            className={`block w-auto ${light ? 'brightness-0 invert' : ''}`}
          />
          <div className={`mt-1 text-[10px] font-medium uppercase tracking-[0.18em] ${light ? 'text-sidebar-foreground/70' : 'text-muted-foreground'}`}>
            Know Your Customer
          </div>
        </div>
      ) : (
        <img
          src="/dmc-logo-mark.png"
          alt="DMC logo"
          style={{ height: size }}
          className={`block w-auto ${light ? 'brightness-0 invert' : ''}`}
        />
      )}
    </div>
  )
}
