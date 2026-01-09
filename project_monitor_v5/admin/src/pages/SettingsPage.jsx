import { useState, useEffect } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { AlertDialog } from '../components/ui/Dialog'
import { adminAPI, settingsAPI, adminLogsAPI, registrationsAPI, ipWhitelistAPI } from '../lib/api'
import { X, Trash2, AlertTriangle, Eye, Lock, Activity, Users } from 'lucide-react'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'

export default function SettingsPage() {
  const [toast, setToast] = useState(null)
  const [clearDialogOpen, setClearDialogOpen] = useState(false)
  const [clearLogsDialogOpen, setClearLogsDialogOpen] = useState(false)
  const [clearRegistrationsDialogOpen, setClearRegistrationsDialogOpen] = useState(false)
  const [clearIPWhitelistDialogOpen, setClearIPWhitelistDialogOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearingLogs, setClearingLogs] = useState(false)
  const [clearingRegistrations, setClearingRegistrations] = useState(false)
  const [clearingIPWhitelist, setClearingIPWhitelist] = useState(false)
  const [loading, setLoading] = useState(true)
  const [canWrite, setCanWrite] = useState(false)

  useEffect(() => {
    loadPermissions()
  }, [])

  const loadPermissions = async () => {
    setLoading(true)
    try {
      const response = await settingsAPI.getSettings()
      setCanWrite(response.data.canWrite || false)
    } catch (error) {
      console.error('Failed to load permissions:', error)
    } finally {
      setLoading(false)
    }
  }

  const showToast = (type, message) => {
    setToast({ type, message })
    // Auto-dismiss after 4 seconds
    setTimeout(() => setToast(null), 4000)
  }

  const handleClearAll = async () => {
    try {
      setClearing(true)
      await adminAPI.clearAllSubmissions()
      showToast('success', 'All submissions cleared successfully')
    } catch (error) {
      console.error('Failed to clear submissions:', error)
      showToast('error', 'Failed to clear submissions')
    } finally {
      setClearing(false)
      setClearDialogOpen(false)
    }
  }

  const handleClearLogs = async () => {
    try {
      setClearingLogs(true)
      await adminLogsAPI.clearAll()
      showToast('success', 'All activity logs cleared successfully')
    } catch (error) {
      console.error('Failed to clear activity logs:', error)
      showToast('error', error.response?.data?.error || 'Failed to clear activity logs')
    } finally {
      setClearingLogs(false)
      setClearLogsDialogOpen(false)
    }
  }

  const handleClearRegistrations = async () => {
    try {
      setClearingRegistrations(true)
      await registrationsAPI.clearAllRegistrations()
      showToast('success', 'All registrations cleared successfully')
    } catch (error) {
      console.error('Failed to clear registrations:', error)
      showToast('error', error.response?.data?.error || 'Failed to clear registrations')
    } finally {
      setClearingRegistrations(false)
      setClearRegistrationsDialogOpen(false)
    }
  }

  const handleClearIPWhitelist = async () => {
    try {
      setClearingIPWhitelist(true)
      await ipWhitelistAPI.clearAll()
      showToast('success', 'All IP whitelist entries cleared successfully')
    } catch (error) {
      console.error('Failed to clear IP whitelist:', error)
      showToast('error', error.response?.data?.error || 'Failed to clear IP whitelist')
    } finally {
      setClearingIPWhitelist(false)
      setClearIPWhitelistDialogOpen(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner className="h-8 w-8" color="text-gray-400" />
      </div>
    )
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Read-Only Banner */}
      {!canWrite && (
        <div className="flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm md:text-base">View Only Mode</p>
            <p className="text-xs md:text-sm text-amber-700 md:hidden">Only admin can make changes</p>
            <p className="text-xs md:text-sm text-amber-700 hidden md:block">You can view these settings, but only Platform Administrators can perform these operations.</p>
          </div>
          <Lock className="h-4 w-4 text-amber-600 hidden md:block" />
        </div>
      )}

      <div>
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-xs md:text-sm text-gray-500 mt-1">Manage dangerous operations and data</p>
      </div>

      {/* Danger Zone */}
      <Card className={`border-red-200 ${!canWrite ? 'opacity-75' : ''}`}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-600 text-base md:text-lg">
            <AlertTriangle className="w-4 h-4 md:w-5 md:h-5" />
            Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 md:p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-red-900 text-sm md:text-base">Clear All Submissions</h3>
              <p className="text-xs md:text-sm text-red-700">
                Permanently delete all client submissions. Cannot be undone.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="destructive" 
                onClick={() => setClearDialogOpen(true)}
                disabled={clearing}
                className="w-full md:w-auto text-sm"
              >
                <Trash2 className="h-4 w-4" />
                {clearing ? 'Clearing...' : 'Clear Data'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200 text-xs md:text-sm">
                <Lock className="h-4 w-4" />
                <span className="text-xs md:text-sm">Restricted</span>
              </div>
            )}
          </div>

          {/* Clear Activity Logs */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 md:p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-red-900 flex items-center gap-2 text-sm md:text-base">
                <Activity className="h-4 w-4" />
                Clear Activity Logs
              </h3>
              <p className="text-xs md:text-sm text-red-700">
                Permanently delete all admin activity logs. Cannot be undone.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="destructive" 
                onClick={() => setClearLogsDialogOpen(true)}
                disabled={clearingLogs}
                className="w-full md:w-auto text-sm"
              >
                <Trash2 className="h-4 w-4" />
                {clearingLogs ? 'Clearing...' : 'Clear Logs'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200 text-xs md:text-sm">
                <Lock className="h-4 w-4" />
                <span className="text-xs md:text-sm">Restricted</span>
              </div>
            )}
          </div>

          {/* Clear All Registrations */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 md:p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-red-900 flex items-center gap-2 text-sm md:text-base">
                <Users className="h-4 w-4" />
                Clear All Registrations
              </h3>
              <p className="text-xs md:text-sm text-red-700">
                Permanently delete all student registrations. Cannot be undone.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="destructive" 
                onClick={() => setClearRegistrationsDialogOpen(true)}
                disabled={clearingRegistrations}
                className="w-full md:w-auto text-sm"
              >
                <Trash2 className="h-4 w-4" />
                {clearingRegistrations ? 'Clearing...' : 'Clear Registrations'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200 text-xs md:text-sm">
                <Lock className="h-4 w-4" />
                <span className="text-xs md:text-sm">Restricted</span>
              </div>
            )}
          </div>

          {/* Clear All IP Whitelist */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 md:p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-red-900 flex items-center gap-2 text-sm md:text-base">
                <AlertTriangle className="h-4 w-4" />
                Clear All IP Whitelist
              </h3>
              <p className="text-xs md:text-sm text-red-700">
                Permanently delete all IP whitelist entries. Cannot be undone.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="destructive" 
                onClick={() => setClearIPWhitelistDialogOpen(true)}
                disabled={clearingIPWhitelist}
                className="w-full md:w-auto text-sm"
              >
                <Trash2 className="h-4 w-4" />
                {clearingIPWhitelist ? 'Clearing...' : 'Clear IP Whitelist'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200 text-xs md:text-sm">
                <Lock className="h-4 w-4" />
                <span className="text-xs md:text-sm">Restricted</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Clear All Dialog */}
      <AlertDialog
        open={clearDialogOpen}
        onClose={() => setClearDialogOpen(false)}
        onConfirm={handleClearAll}
        title="Clear All Submissions?"
        description="This will permanently delete all client submissions from the database. This action cannot be undone."
        confirmText="Clear All"
      />

      {/* Clear Logs Dialog */}
      <AlertDialog
        open={clearLogsDialogOpen}
        onClose={() => setClearLogsDialogOpen(false)}
        onConfirm={handleClearLogs}
        title="Clear All Activity Logs?"
        description="This will permanently delete all admin activity logs from the database. This action cannot be undone."
        confirmText="Clear Logs"
      />

      {/* Clear Registrations Dialog */}
      <AlertDialog
        open={clearRegistrationsDialogOpen}
        onClose={() => setClearRegistrationsDialogOpen(false)}
        onConfirm={handleClearRegistrations}
        title="Clear All Registrations?"
        description="This will permanently delete all student registrations from the database. This action cannot be undone."
        confirmText="Clear All Registrations"
      />

      {/* Clear IP Whitelist Dialog */}
      <AlertDialog
        open={clearIPWhitelistDialogOpen}
        onClose={() => setClearIPWhitelistDialogOpen(false)}
        onConfirm={handleClearIPWhitelist}
        title="Clear All IP Whitelist Entries?"
        description="This will permanently delete all IP whitelist entries from the database. This action cannot be undone."
        confirmText="Clear All Entries"
      />

      {toast && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 z-50">
          <div
            className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium shadow-lg ${
              toast.type === 'success'
                ? 'bg-green-50 text-green-800 border border-green-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            <span className="flex-1">{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              className="ml-2 rounded-md p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
