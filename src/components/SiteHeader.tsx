// VeezBot - veezbot.com
// Top bar of the viewer site, the same as veezbot.com's: the logo, its pages, the sources.

const SITE: string = import.meta.env.WEB_URL ?? 'https://veezbot.com'
const LINKS = [
  { label: 'Home', href: `${SITE}/?force=true` }, // even for an owner who skips the landing
  { label: 'Build', href: `${SITE}/build` },
  { label: 'Docs', href: `${SITE}/docs` },
]

// The robot icon of the logo (Lucide's `bot`), as on veezbot.com.
function BotIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 8V4H8" /><rect width="16" height="12" x="4" y="8" rx="2" /><path d="M15 13v2" /><path d="M9 13v2" />
    </svg>
  )
}

function GithubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 19c-4.3 1.4 -4.3 -2.5 -6 -3m12 5v-3.5c0 -1 .1 -1.4 -.5 -2c2.8 -.3 5.5 -1.4 5.5 -6a4.6 4.6 0 0 0 -1.3 -3.2a4.2 4.2 0 0 0 -.1 -3.2s-1.1 -.3 -3.5 1.3a12.3 12.3 0 0 0 -6.2 0c-2.4 -1.6 -3.5 -1.3 -3.5 -1.3a4.2 4.2 0 0 0 -.1 3.2a4.6 4.6 0 0 0 -1.3 3.2c0 4.6 2.7 5.7 5.5 6c-.6 .6 -.6 1.2 -.5 2v3.5" />
    </svg>
  )
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <a className="logo" href={SITE}>
        <span className="logo-icon"><BotIcon /></span>
        <span>Veez<span className="accent">Bot</span></span>
        <span className="logo-tag">3D</span>
      </a>
      <nav className="site-links">
        {LINKS.map((l) => <a key={l.label} href={l.href}>{l.label}</a>)}
      </nav>
      <div className="site-actions">
        <a className="icon-link" href="https://github.com/veezbot/3d" target="_blank" rel="noopener noreferrer" title="Sources and STL on GitHub">
          <GithubIcon />
        </a>
        <a className="cta" href={`${SITE}/drive`}>Launch →</a>
      </div>
    </header>
  )
}
