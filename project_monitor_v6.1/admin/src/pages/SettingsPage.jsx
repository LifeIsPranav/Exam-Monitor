import { useState, useEffect } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { AlertDialog } from '../components/ui/Dialog'
import { adminAPI, settingsAPI, adminLogsAPI, registrationsAPI, ipWhitelistAPI, ipBlacklistAPI, bssidPoolAPI } from '../lib/api'
import { X, Trash2, AlertTriangle, Eye, Lock, Activity, Users, Download, Database, Package, Wifi } from 'lucide-react'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'

export default function SettingsPage() {
  const [toast, setToast] = useState(null)
  const [clearDialogOpen, setClearDialogOpen] = useState(false)
  const [clearConfirmDialogOpen, setClearConfirmDialogOpen] = useState(false)
  const [clearLogsDialogOpen, setClearLogsDialogOpen] = useState(false)
  const [clearLogsConfirmDialogOpen, setClearLogsConfirmDialogOpen] = useState(false)
  const [clearRegistrationsDialogOpen, setClearRegistrationsDialogOpen] = useState(false)
  const [clearRegistrationsConfirmDialogOpen, setClearRegistrationsConfirmDialogOpen] = useState(false)
  const [clearIPWhitelistDialogOpen, setClearIPWhitelistDialogOpen] = useState(false)
  const [clearIPWhitelistConfirmDialogOpen, setClearIPWhitelistConfirmDialogOpen] = useState(false)
  const [clearIPBlacklistDialogOpen, setClearIPBlacklistDialogOpen] = useState(false)
  const [clearIPBlacklistConfirmDialogOpen, setClearIPBlacklistConfirmDialogOpen] = useState(false)
  const [clearBSSIDPoolsDialogOpen, setClearBSSIDPoolsDialogOpen] = useState(false)
  const [clearBSSIDPoolsConfirmDialogOpen, setClearBSSIDPoolsConfirmDialogOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearingLogs, setClearingLogs] = useState(false)
  const [clearingRegistrations, setClearingRegistrations] = useState(false)
  const [clearingIPWhitelist, setClearingIPWhitelist] = useState(false)
  const [clearingIPBlacklist, setClearingIPBlacklist] = useState(false)
  const [clearingBSSIDPools, setClearingBSSIDPools] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [downloadingAll, setDownloadingAll] = useState(false)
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
      setClearConfirmDialogOpen(false)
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
      setClearLogsConfirmDialogOpen(false)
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
      setClearRegistrationsConfirmDialogOpen(false)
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
      setClearIPWhitelistConfirmDialogOpen(false)
    }
  }

  const handleClearIPBlacklist = async () => {
    try {
      setClearingIPBlacklist(true)
      await ipBlacklistAPI.clearAll()
      showToast('success', 'All IP blacklist entries cleared successfully')
    } catch (error) {
      console.error('Failed to clear IP blacklist:', error)
      showToast('error', error.response?.data?.error || 'Failed to clear IP blacklist')
    } finally {
      setClearingIPBlacklist(false)
      setClearIPBlacklistConfirmDialogOpen(false)
    }
  }

  const handleClearBSSIDPools = async () => {
    try {
      setClearingBSSIDPools(true)
      await bssidPoolAPI.clearAllPools()
      showToast('success', 'All BSSID pools cleared successfully')
    } catch (error) {
      console.error('Failed to clear BSSID pools:', error)
      showToast('error', error.response?.data?.error || 'Failed to clear BSSID pools')
    } finally {
      setClearingBSSIDPools(false)
      setClearBSSIDPoolsConfirmDialogOpen(false)
    }
  }

  const handleDownloadSnapshot = async () => {
    try {
      setDownloading(true)
      const response = await settingsAPI.downloadSnapshot()
      
      // Create blob from binary response
      const blob = new Blob([response.data], { 
        type: 'application/gzip' 
      })
      
      // Create download link
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      
      // Generate filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      link.download = `db-snapshot-${timestamp}.gz`
      
      // Trigger download
      document.body.appendChild(link)
      link.click()
      
      // Cleanup
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      
      showToast('success', 'Database snapshot downloaded successfully')
    } catch (error) {
      console.error('Failed to download snapshot:', error)
      showToast('error', error.response?.data?.error || 'Failed to download database snapshot')
    } finally {
      setDownloading(false)
    }
  }

  const handleDownloadAllData = async () => {
    try {
      setDownloadingAll(true)
      const response = await settingsAPI.downloadAllData()
      
      // Create blob from binary response
      const blob = new Blob([response.data], { 
        type: 'application/zip' 
      })
      
      // Create download link
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      
      // Generate filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      link.download = `exam-monitor-export-${timestamp}.zip`
      
      // Trigger download
      document.body.appendChild(link)
      link.click()
      
      // Cleanup
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      
      showToast('success', 'All data exported successfully')
    } catch (error) {
      console.error('Failed to download all data:', error)
      showToast('error', error.response?.data?.error || 'Failed to export all data')
    } finally {
      setDownloadingAll(false)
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
                {clearing ? 'Deleting...' : 'Delete Data'}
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
                {clearingLogs ? 'Deleting...' : 'Delete Data'}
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
                {clearingRegistrations ? 'Deleting...' : 'Delete Data'}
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
                {clearingIPWhitelist ? 'Deleting...' : 'Delete Data'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200 text-xs md:text-sm">
                <Lock className="h-4 w-4" />
                <span className="text-xs md:text-sm">Restricted</span>
              </div>
            )}
          </div>

          {/* Clear All IP Blacklist */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 md:p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-red-900 flex items-center gap-2 text-sm md:text-base">
                <AlertTriangle className="h-4 w-4" />
                Clear All IP Blacklist
              </h3>
              <p className="text-xs md:text-sm text-red-700">
                Permanently delete all IP blacklist entries. Cannot be undone.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="destructive" 
                onClick={() => setClearIPBlacklistDialogOpen(true)}
                disabled={clearingIPBlacklist}
                className="w-full md:w-auto text-sm"
              >
                <Trash2 className="h-4 w-4" />
                {clearingIPBlacklist ? 'Deleting...' : 'Delete Data'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200 text-xs md:text-sm">
                <Lock className="h-4 w-4" />
                <span className="text-xs md:text-sm">Restricted</span>
              </div>
            )}
          </div>

          {/* Clear All BSSID Pools */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 md:p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-red-900 flex items-center gap-2 text-sm md:text-base">
                <Wifi className="h-4 w-4" />
                Clear All BSSID Pools
              </h3>
              <p className="text-xs md:text-sm text-red-700">
                Permanently delete all BSSID pools and their entries. Cannot be undone.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="destructive" 
                onClick={() => setClearBSSIDPoolsDialogOpen(true)}
                disabled={clearingBSSIDPools}
                className="w-full md:w-auto text-sm"
              >
                <Trash2 className="h-4 w-4" />
                {clearingBSSIDPools ? 'Deleting...' : 'Delete Data'}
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

      {/* Database Snapshot */}
      <Card className={!canWrite ? 'opacity-75' : ''}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <Database className="w-4 h-4 md:w-5 md:h-5" />
            Database Snapshot
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 md:p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-blue-900 text-sm md:text-base">Download DB Snapshot</h3>
              <p className="text-xs md:text-sm text-blue-700">
                Download a MongoDB dump of the database (gzip compressed).
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="default" 
                onClick={handleDownloadSnapshot}
                disabled={downloading || downloadingAll}
                className="w-full md:w-auto text-sm"
              >
                <Download className="h-4 w-4" />
                {downloading ? 'Downloading...' : 'Download Snapshot'}
              </Button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-500 rounded border border-gray-200 text-xs md:text-sm">
                <Lock className="h-4 w-4" />
                <span className="text-xs md:text-sm">Restricted</span>
              </div>
            )}
          </div>

          {/* Download All Data */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 md:p-4 bg-green-50 rounded-lg border border-green-200 mt-4">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-green-900 text-sm md:text-base">Download All Data</h3>
              <p className="text-xs md:text-sm text-green-700">
                Export complete data as ZIP: students, IPs, settings, admins, permissions, flaglists, dashboard, logs & DB backup.
              </p>
            </div>
            {canWrite ? (
              <Button 
                variant="default" 
                onClick={handleDownloadAllData}
                disabled={downloading || downloadingAll}
                className="w-full md:w-auto text-sm bg-green-600 hover:bg-green-700"
              >
                <Package className="h-4 w-4" />
                {downloadingAll ? 'Exporting...' : 'Download All'}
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

      {/* Clear All Dialog - Step 1 */}
      <AlertDialog
        open={clearDialogOpen}
        onClose={() => setClearDialogOpen(false)}
        onConfirm={() => {
          setClearDialogOpen(false)
          setClearConfirmDialogOpen(true)
        }}
        title="Clear All Submissions?"
        description="This will permanently delete all client submissions from the database. This action cannot be undone."
        confirmText="Continue"
      />

      {/* Clear All Dialog - Step 2: Text Verification */}
      <AlertDialog
        open={clearConfirmDialogOpen}
        onClose={() => setClearConfirmDialogOpen(false)}
        onConfirm={handleClearAll}
        title="Final Confirmation"
        description="Please confirm this destructive action by typing the exact phrase below."
        confirmText="Clear All"
        requireConfirmation={true}
        confirmationPhrase="sudo delete submissions"
      />

      {/* Clear Logs Dialog - Step 1 */}
      <AlertDialog
        open={clearLogsDialogOpen}
        onClose={() => setClearLogsDialogOpen(false)}
        onConfirm={() => {
          setClearLogsDialogOpen(false)
          setClearLogsConfirmDialogOpen(true)
        }}
        title="Clear All Activity Logs?"
        description="This will permanently delete all admin activity logs from the database. This action cannot be undone."
        confirmText="Continue"
      />

      {/* Clear Logs Dialog - Step 2: Text Verification */}
      <AlertDialog
        open={clearLogsConfirmDialogOpen}
        onClose={() => setClearLogsConfirmDialogOpen(false)}
        onConfirm={handleClearLogs}
        title="Final Confirmation"
        description="Please confirm this destructive action by typing the exact phrase below."
        confirmText="Clear Logs"
        requireConfirmation={true}
        confirmationPhrase="sudo delete logs"
      />

      {/* Clear Registrations Dialog - Step 1 */}
      <AlertDialog
        open={clearRegistrationsDialogOpen}
        onClose={() => setClearRegistrationsDialogOpen(false)}
        onConfirm={() => {
          setClearRegistrationsDialogOpen(false)
          setClearRegistrationsConfirmDialogOpen(true)
        }}
        title="Clear All Registrations?"
        description="This will permanently delete all student registrations from the database. This action cannot be undone."
        confirmText="Continue"
      />

      {/* Clear Registrations Dialog - Step 2: Text Verification */}
      <AlertDialog
        open={clearRegistrationsConfirmDialogOpen}
        onClose={() => setClearRegistrationsConfirmDialogOpen(false)}
        onConfirm={handleClearRegistrations}
        title="Final Confirmation"
        description="Please confirm this destructive action by typing the exact phrase below."
        confirmText="Clear All Registrations"
        requireConfirmation={true}
        confirmationPhrase="sudo delete registrations"
      />

      {/* Clear IP Whitelist Dialog - Step 1 */}
      <AlertDialog
        open={clearIPWhitelistDialogOpen}
        onClose={() => setClearIPWhitelistDialogOpen(false)}
        onConfirm={() => {
          setClearIPWhitelistDialogOpen(false)
          setClearIPWhitelistConfirmDialogOpen(true)
        }}
        title="Clear All IP Whitelist Entries?"
        description="This will permanently delete all IP whitelist entries from the database. This action cannot be undone."
        confirmText="Continue"
      />

      {/* Clear IP Whitelist Dialog - Step 2: Text Verification */}
      <AlertDialog
        open={clearIPWhitelistConfirmDialogOpen}
        onClose={() => setClearIPWhitelistConfirmDialogOpen(false)}
        onConfirm={handleClearIPWhitelist}
        title="Final Confirmation"
        description="Please confirm this destructive action by typing the exact phrase below."
        confirmText="Clear All Entries"
        requireConfirmation={true}
        confirmationPhrase="sudo delete ip whitelist"
      />

      {/* Clear IP Blacklist Dialog - Step 1 */}
      <AlertDialog
        open={clearIPBlacklistDialogOpen}
        onClose={() => setClearIPBlacklistDialogOpen(false)}
        onConfirm={() => {
          setClearIPBlacklistDialogOpen(false)
          setClearIPBlacklistConfirmDialogOpen(true)
        }}
        title="Clear All IP Blacklist Entries?"
        description="This will permanently delete all IP blacklist entries from the database. This action cannot be undone."
        confirmText="Continue"
      />

      {/* Clear IP Blacklist Dialog - Step 2: Text Verification */}
      <AlertDialog
        open={clearIPBlacklistConfirmDialogOpen}
        onClose={() => setClearIPBlacklistConfirmDialogOpen(false)}
        onConfirm={handleClearIPBlacklist}
        title="Final Confirmation"
        description="Please confirm this destructive action by typing the exact phrase below."
        confirmText="Clear All Entries"
        requireConfirmation={true}
        confirmationPhrase="sudo delete ip blacklist"
      />

      {/* Clear BSSID Pools Dialog - Step 1 */}
      <AlertDialog
        open={clearBSSIDPoolsDialogOpen}
        onClose={() => setClearBSSIDPoolsDialogOpen(false)}
        onConfirm={() => {
          setClearBSSIDPoolsDialogOpen(false)
          setClearBSSIDPoolsConfirmDialogOpen(true)
        }}
        title="Clear All BSSID Pools?"
        description="This will permanently delete all BSSID pools and their entries from the database. This action cannot be undone."
        confirmText="Continue"
      />

      {/* Clear BSSID Pools Dialog - Step 2: Text Verification */}
      <AlertDialog
        open={clearBSSIDPoolsConfirmDialogOpen}
        onClose={() => setClearBSSIDPoolsConfirmDialogOpen(false)}
        onConfirm={handleClearBSSIDPools}
        title="Final Confirmation"
        description="Please confirm this destructive action by typing the exact phrase below."
        confirmText="Clear All Pools"
        requireConfirmation={true}
        confirmationPhrase="sudo delete bssid pools"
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
