import { useState, useEffect } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { AlertDialog } from '../components/ui/Dialog'
import { settingsAPI, adminAPI } from '../lib/api'
import { X, Trash2, AlertTriangle } from 'lucide-react'

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    autoReportEnabled: true,
    autoReportInterval: 30,
    autoReportFrequency: 3,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [clearDialogOpen, setClearDialogOpen] = useState(false)
  const [clearing, setClearing] = useState(false)

  const showToast = (type, message) => {
    setToast({ type, message })
    // Auto-dismiss after 4 seconds
    setTimeout(() => setToast(null), 4000)
  }

  const loadSettings = async () => {
    try {
      setLoading(true)
      const response = await settingsAPI.getSettings()
      setSettings(response.data)
    } catch (error) {
      console.error('Failed to load settings:', error)
      showToast('error', 'Failed to load settings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleSave = async () => {
    try {
      setSaving(true)
      await settingsAPI.updateSettings({
        autoReportEnabled: settings.autoReportEnabled,
        autoReportInterval: parseInt(settings.autoReportInterval),
        autoReportFrequency: parseInt(settings.autoReportFrequency),
      })
      showToast('success', 'Settings saved successfully')
    } catch (error) {
      console.error('Failed to save settings:', error)
      showToast('error', error.response?.data?.error || 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const handleChange = (field, value) => {
    setSettings(prev => ({ ...prev, [field]: value }))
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 mt-1">Configure auto-report timer and other settings</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Auto-Report Timer
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Enable/Disable Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <h3 className="font-medium text-gray-900">Enable Auto-Report</h3>
              <p className="text-sm text-gray-500">
                Automatically send reports from client at specified intervals
              </p>
            </div>
            <button
              onClick={() => handleChange('autoReportEnabled', !settings.autoReportEnabled)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.autoReportEnabled ? 'bg-indigo-600' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.autoReportEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {settings.autoReportEnabled && (
            <>
              {/* Interval Setting */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Report Interval (minutes)
                </label>
                <p className="text-sm text-gray-500">
                  How often the client should automatically send a report after opening
                </p>
                <div className="flex items-center gap-4">
                  <Input
                    type="number"
                    min="1"
                    max="1440"
                    value={settings.autoReportInterval}
                    onChange={(e) => handleChange('autoReportInterval', e.target.value)}
                    className="w-32"
                  />
                  <span className="text-gray-500">minutes</span>
                  <span className="text-sm text-gray-400">
                    ({Math.floor(settings.autoReportInterval / 60)}h {settings.autoReportInterval % 60}m)
                  </span>
                </div>
                <div className="flex gap-2 mt-2">
                  {[15, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      onClick={() => handleChange('autoReportInterval', mins)}
                      className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                        settings.autoReportInterval === mins
                          ? 'bg-indigo-100 border-indigo-300 text-indigo-700'
                          : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>

              {/* Frequency Setting */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Maximum Reports
                </label>
                <p className="text-sm text-gray-500">
                  Number of automatic reports to send before stopping (per session)
                </p>
                <div className="flex items-center gap-4">
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={settings.autoReportFrequency}
                    onChange={(e) => handleChange('autoReportFrequency', e.target.value)}
                    className="w-32"
                  />
                  <span className="text-gray-500">times</span>
                </div>
                <div className="flex gap-2 mt-2">
                  {[1, 2, 3, 5, 10].map((count) => (
                    <button
                      key={count}
                      onClick={() => handleChange('autoReportFrequency', count)}
                      className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                        settings.autoReportFrequency === count
                          ? 'bg-indigo-100 border-indigo-300 text-indigo-700'
                          : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {count}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <h4 className="font-medium text-blue-900 mb-1">Summary</h4>
                <p className="text-sm text-blue-700">
                  The client will automatically send <strong>{settings.autoReportFrequency}</strong> report(s),
                  every <strong>{settings.autoReportInterval}</strong> minutes after opening.
                  <br />
                  <span className="text-blue-600">
                    Total monitoring duration: ~{settings.autoReportInterval * settings.autoReportFrequency} minutes
                  </span>
                </p>
              </div>
            </>
          )}

          {/* Save Button */}
          <div className="flex justify-end pt-4 border-t">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-red-200">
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
            <Button 
              variant="destructive" 
              onClick={() => setClearDialogOpen(true)}
              disabled={clearing}
            >
              <Trash2 className="h-4 w-4" />
              {clearing ? 'Clearing...' : 'Clear All Data'}
            </Button>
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
