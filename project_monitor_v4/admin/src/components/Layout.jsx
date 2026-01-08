import { NavLink, useNavigate } from 'react-router-dom'
import { 
  LayoutDashboard, 
  ListFilter, 
  LogOut,
  Monitor,
  Settings,
  Users,
  Shield,
  UserCog,
  TrendingUp,
  Timer,
  ClipboardList,
  Network
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { cn } from '../lib/utils'

const navItems = [
  { path: '/overview', icon: Users, label: 'Overview' },
  { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/flaglist', icon: ListFilter, label: 'Flaglist' },
  { path: '/registrations', icon: ClipboardList, label: 'Registrations' },
  { path: '/ip-whitelist', icon: Network, label: 'IP Whitelist' },
  { path: '/threshold', icon: TrendingUp, label: 'Threshold' },
  { path: '/auto-report', icon: Timer, label: 'Auto Report' },
  { path: '/builds', icon: Shield, label: 'Build Integrity', superadminOnly: true },
  { path: '/admins', icon: UserCog, label: 'Admins' },
  { path: '/settings', icon: Settings, label: 'Settings' },
]

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  // Filter nav items based on user role
  const filteredNavItems = navItems.filter(item => {
    // Only show Build Integrity to superadmins
    if (item.superadminOnly) {
      return user?.role === 'superadmin'
    }
    return true
  })

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar - Fixed position */}
      <aside className="w-64 bg-primary text-white flex flex-col fixed h-screen overflow-y-auto">
        {/* Logo */}
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10">
              <Monitor className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-bold">Exam Monitor</h1>
              <p className="text-xs text-white/60">Admin Panel</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1">
          {filteredNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-white/15 text-white'
                    : 'text-white/70 hover:bg-white/10 hover:text-white'
                )
              }
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User & Logout */}
        <div className="p-4 border-t border-white/10">
          <div className="mb-3 px-4">
            <p className="text-xs text-white/60">Logged in as</p>
            <div className="flex items-center gap-2">
              <p className="font-medium">{user?.username}</p>
              {user?.role === 'superadmin' && (
                <span className="text-xs bg-yellow-500 text-yellow-900 px-2 py-0.5 rounded-full font-medium">
                  Super
                </span>
              )}
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="h-5 w-5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content - Add left margin to account for fixed sidebar */}
      <main className="flex-1 p-8 overflow-auto ml-64">
        {children}
      </main>
    </div>
  )
}
