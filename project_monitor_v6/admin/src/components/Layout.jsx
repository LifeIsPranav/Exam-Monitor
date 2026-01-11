import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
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
  ChevronLeft,
  Menu,
  X,
  Wifi
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { cn } from '../lib/utils'

const navItems = [
  { path: '/overview', icon: Users, label: 'Overview' },
  { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/flaglist', icon: ListFilter, label: 'Flaglist' },
  { path: '/registrations', icon: ClipboardList, label: 'Registrations' },
  { path: '/ip-whitelist', icon: Network, label: 'IP Whitelist' },
  { path: '/bssid-pools', icon: Wifi, label: 'BSSID Pools' },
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
  const location = useLocation()
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  // Check if mobile on mount and window resize
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
      if (!mobile) {
        setIsMobileMenuOpen(false)
      }
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [location.pathname])

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isMobileMenuOpen])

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

  // Get current page title for mobile header
  const getCurrentPageTitle = () => {
    const currentItem = navItems.find(item => item.path === location.pathname)
    return currentItem?.label || 'Exam Monitor'
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Mobile Header - Fixed at top */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-white border-b border-gray-200 z-40 flex items-center justify-between px-4 shadow-sm">
        <button
          onClick={() => setIsMobileMenuOpen(true)}
          className="p-2 -ml-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Open menu"
        >
          <Menu className="h-6 w-6" />
        </button>
        
        <div className="flex items-center gap-2">
          <Monitor className="h-5 w-5 text-primary" />
          <span className="font-semibold text-gray-900">{getCurrentPageTitle()}</span>
        </div>

        <div className="w-10" /> {/* Spacer for centering */}
      </header>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/50 z-40 transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Slide-out Menu */}
      <aside 
        className={cn(
          'md:hidden fixed top-0 left-0 h-full w-72 bg-white z-50 transform transition-transform duration-300 ease-in-out shadow-xl flex flex-col',
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Mobile Menu Header */}
        <div className="flex items-center justify-between h-14 px-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <Monitor className="h-6 w-6 text-primary" />
            <span className="text-lg font-bold text-gray-900">Exam Monitor</span>
          </div>
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="p-2 -mr-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mobile User Info */}
        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/50">
          <p className="text-xs text-gray-500 mb-1">Logged in as</p>
          <div className="flex items-center gap-2">
            <p className="font-medium text-gray-900 text-sm">{user?.username}</p>
            {user?.role === 'superadmin' && (
              <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-md font-medium">
                Super
              </span>
            )}
            {user?.role === 'platform_admin' && (
              <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-md font-medium">
                Platform
              </span>
            )}
          </div>
        </div>

        {/* Mobile Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {filteredNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-all duration-200',
                  isActive
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-gray-700 hover:bg-gray-100 active:bg-gray-200'
                )
              }
            >
              <item.icon className="h-5 w-5 flex-shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Mobile Menu Footer */}
        <div className="flex-shrink-0 border-t border-gray-200 bg-gray-50 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-3 py-3 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Desktop Sidebar - Fixed position with modern design */}
      <aside 
        className={cn(
          'hidden md:flex bg-white border-r border-gray-200 flex-col fixed h-screen transition-all duration-300 ease-in-out shadow-sm',
          isCollapsed ? 'w-16' : 'w-64'
        )}
      >
        <style>{`
          .custom-scrollbar::-webkit-scrollbar {
            width: 4px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: transparent;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #d1d5db;
            border-radius: 2px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: #9ca3af;
          }
        `}</style>

        {/* Header - Fixed at top */}
        <div className="flex-shrink-0 h-16 flex items-center justify-between px-4 border-b border-gray-200">
          {!isCollapsed ? (
            <>
              <div className="flex items-center gap-2">
                <Monitor className="h-6 w-6 text-primary" />
                <span className="text-lg font-bold text-gray-900">Exam Monitor</span>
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
          'flex-1 overflow-auto transition-all duration-300',
          // Desktop margins
          'md:p-8',
          isCollapsed ? 'md:ml-16' : 'md:ml-64',
          // Mobile: full width with top padding for header
          'p-4 pt-18 mt-14 md:mt-0'
        )}
      >
        {children}
      </main>
    </div>
  )
}
