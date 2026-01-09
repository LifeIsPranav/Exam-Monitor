import { useState, useEffect } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { AlertDialog } from '../components/ui/Dialog'
import { adminAPI, settingsAPI, adminLogsAPI } from '../lib/api'
import { X, Trash2, AlertTriangle, Eye, Lock, RefreshCw, Activity } from 'lucide-react'

export default function SettingsPage() {
  const [toast, setToast] = useState(null)
  const [clearDialogOpen, setClearDialogOpen] = useState(false)
  const [clearLogsDialogOpen, setClearLogsDialogOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearingLogs, setClearingLogs] = useState(false)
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Read-Only Banner */}
      {!canWrite && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
          <Eye className="h-5 w-5 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-medium">View-Only Mode</p>
            <p className="text-sm text-amber-700">You can view settings, but only Platform Administrators can perform dangerous operations.</p>
          </div>
          <Lock className="h-4 w-4 text-amber-600" />
        </div>
      )}

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 mt-1">Manage dangerous operations and data</p>
      </div>

      {/* Danger Zone */}
      <Card className={`border-red-200 ${!canWrite ? 'opacity-75' : ''}`}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="w-5 h-5" />
            Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg border border-red-200">
            <div>
              <h3 className="font-medium text-red-900">Clear All Submissions</h3>
              <p className="text-sm text-red-700">
                Permanently delete all client submissions from the database. This action cannot be undone.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="destructive" 
                onClick={() => setClearDialogOpen(true)}
                disabled={clearing}
              >
                <Trash2 className="h-4 w-4" />
                {clearing ? 'Clearing...' : 'Clear All Data'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200">
                <Lock className="h-4 w-4" />
                <span className="text-sm">Restricted</span>
              </div>
            )}
          </div>

          {/* Clear Activity Logs */}
          <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg border border-red-200 mt-4">
            <div>
              <h3 className="font-medium text-red-900 flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Clear Activity Logs
              </h3>
              <p className="text-sm text-red-700">
                Permanently delete all admin activity logs. This action cannot be undone.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="destructive" 
                onClick={() => setClearLogsDialogOpen(true)}
                disabled={clearingLogs}
              >
                <Trash2 className="h-4 w-4" />
                {clearingLogs ? 'Clearing...' : 'Clear Logs'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200">
                <Lock className="h-4 w-4" />
                <span className="text-sm">Restricted</span>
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

      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <div
            className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium shadow-lg ${
              toast.type === 'success'
                ? 'bg-green-50 text-green-800 border border-green-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            <span>{toast.message}</span>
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
