import { Link, useLocation, Outlet } from 'react-router-dom'

const NAV = [
  { to: '/map', icon: '🗺', label: 'Map' },
  { to: '/bestiary', icon: '📖', label: 'Tome' },
  { to: '/stats', icon: '⚔', label: 'Stats' },
  { to: '/admin', icon: '⚙', label: 'Admin' },
]

export default function Layout({ children }) {
  const { pathname } = useLocation()

  return (
    <div className="flex flex-col min-h-dvh max-w-lg mx-auto relative">
      <main className="flex-1 pb-20">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-50">
        <div className="flex bg-[var(--color-dungeon)] border-t border-[var(--color-stone)]">
          {NAV.map(({ to, icon, label }) => {
            const active = pathname.startsWith(to)
            return (
              <Link
                key={to}
                to={to}
                className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs transition-colors ${
                  active
                    ? 'text-[var(--color-gold)]'
                    : 'text-[var(--color-parchment-dim)] hover:text-[var(--color-parchment)]'
                }`}
              >
                <span className="text-xl">{icon}</span>
                <span className="font-rpg text-[6px]">{label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
