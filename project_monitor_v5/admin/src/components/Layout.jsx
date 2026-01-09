import { NavLink, useNavigate } from 'react-router-dom'
import { useState } from 'react'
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
  Network,
  Activity,
  Key,
  ChevronLeft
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
  { path: '/admin-logs', icon: Activity, label: 'Activity Logs' },
  { path: '/permission-requests', icon: Key, label: 'Permissions', platformAdminOnly: true },
  { path: '/settings', icon: Settings, label: 'Settings' },
]

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [isCollapsed, setIsCollapsed] = useState(false)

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
    // Only show Permissions to platform_admin and superadmin
    if (item.platformAdminOnly) {
      return user?.role === 'superadmin' || user?.role === 'platform_admin'
    }
    return true
  })

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar - Fixed position with modern design */}
      <aside 
        className={cn(
          'bg-white border-r border-gray-200 flex flex-col fixed h-screen transition-all duration-300 ease-in-out shadow-sm',
          isCollapsed ? 'w-16' : 'w-64'
        )}
      >
        <style>{`
          .custom-scrollbar::-webkit-scrollbar {
            width: 6px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: transparent;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #d1d5db;
            border-radius: 3px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: #9ca3af;
          }
        `}</style>
        {/* Header - Fixed at top */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-200 flex-shrink-0">
          {!isCollapsed ? (
            <>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white">
                  <Monitor className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-semibold text-gray-900 text-sm">Exam Monitor</h1>
                  <p className="text-xs text-gray-500">Admin Panel</p>
                </div>
              </div>
              <button
                onClick={() => setIsCollapsed(true)}
                className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-600 transition-colors"
                title="Collapse sidebar"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsCollapsed(false)}
              className="flex h-10 w-10 items-center justify-center mx-auto cursor-pointer focus:outline-none text-gray-600 hover:text-primary transition-colors"
              title="Expand sidebar"
            >
              <Monitor className="h-6 w-6" />
            </button>
          )}
        </div>

        {/* Navigation - Scrollable middle section with custom scrollbar */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 custom-scrollbar">
          {filteredNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                  isActive
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-gray-700 hover:bg-gray-100',
                  isCollapsed && 'justify-center'
                )
              }
              title={isCollapsed ? item.label : ''}
            >
              <item.icon className="h-5 w-5 flex-shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Footer - Fixed at bottom */}
        <div className="flex-shrink-0 border-t border-gray-200 bg-gray-50">
          {!isCollapsed && (
            <div className="px-4 py-3">
              <p className="text-xs text-gray-500 mb-1">Logged in as</p>
              <div className="flex items-center gap-2 mb-2">
                <p className="font-medium text-gray-900 text-sm truncate">{user?.username}</p>
                {user?.role === 'superadmin' && (
                  <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-md font-medium whitespace-nowrap">
                    Super
                  </span>
                )}
                {user?.role === 'platform_admin' && (
                  <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-md font-medium whitespace-nowrap">
                    Platform
                  </span>
                )}
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className={cn(
              'flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors',
              isCollapsed && 'justify-center'
            )}
            title={isCollapsed ? 'Sign Out' : ''}
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            {!isCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content - Dynamic margin based on sidebar state */}
      <main 
        className={cn(
          'flex-1 p-8 overflow-auto transition-all duration-300',
          isCollapsed ? 'ml-16' : 'ml-64'
        )}
      >
        {children}
      </main>
    </div>
  )
}
