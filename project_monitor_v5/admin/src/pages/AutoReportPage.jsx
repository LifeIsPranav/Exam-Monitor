import { useState, useEffect } from 'react'
import { Clock, Save, Lock, Eye } from 'lucide-react'
import { settingsAPI } from '../lib/api'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { useToast } from '../components/ui/Toast'

export default function AutoReportPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [canWrite, setCanWrite] = useState(false)
  const [autoReportEnabled, setAutoReportEnabled] = useState(true)
  const [autoReportInterval, setAutoReportInterval] = useState(30)
  const [autoReportFrequency, setAutoReportFrequency] = useState(3)
  const { addToast } = useToast()

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    setLoading(true)
    try {
      const response = await settingsAPI.getSettings()
      setAutoReportEnabled(response.data.autoReportEnabled ?? true)
      setAutoReportInterval(response.data.autoReportInterval ?? 30)
      setAutoReportFrequency(response.data.autoReportFrequency ?? 3)
      setCanWrite(response.data.canWrite || false)
    } catch (error) {
      addToast('Failed to load auto-report settings', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await settingsAPI.updateSettings({
        autoReportEnabled,
        autoReportInterval: parseInt(autoReportInterval),
        autoReportFrequency: parseInt(autoReportFrequency)
      })
      addToast('Auto-report settings updated successfully', 'success')
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to update settings', 'error')
    } finally {
      setSaving(false)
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
    <div className="space-y-6">
      {/* Read-Only Banner */}
      {!canWrite && !loading && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
          <div className="flex-1">
            <p className="font-medium">View Only Mode</p>
            <p className="text-sm text-amber-700 md:hidden">Only admin can make changes</p>
            <p className="text-sm text-amber-700 hidden md:block">You can view auto-report settings, but only Platform Administrators can make changes.</p>
          </div>
          <Lock className="h-4 w-4 text-amber-600" />
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Auto-Report Timer</h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure automatic report submission intervals for client applications
        </p>
      </div>

      {/* Auto-Report Settings Card */}
      <Card className={!canWrite ? 'opacity-90' : ''}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600" />
            Auto-Report Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Enable/Disable Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <label className="text-sm font-medium text-gray-700">
                Enable Auto-Report
              </label>
              <p className="text-sm text-gray-500 mt-1">
                Automatically send reports from client at specified intervals
              </p>
            </div>
            <button
              onClick={() => canWrite && setAutoReportEnabled(!autoReportEnabled)}
              disabled={!canWrite}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
                autoReportEnabled ? 'bg-blue-600' : 'bg-gray-300'
              } ${!canWrite ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <span
                className={`inline-block h-4 w-4 flex-shrink-0 transform rounded-full bg-white transition-transform ${
                  autoReportEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {autoReportEnabled && (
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
                    value={autoReportInterval}
                    onChange={(e) => setAutoReportInterval(e.target.value)}
                    disabled={!autoReportEnabled || !canWrite}
                    className="w-32"
                  />
                  <span className="text-gray-500">minutes</span>
                  <span className="text-sm text-gray-400">
                    ({Math.floor(autoReportInterval / 60)}h {autoReportInterval % 60}m)
                  </span>
                </div>
                <div className="flex gap-2 mt-2">
                  {[15, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      onClick={() => canWrite && setAutoReportInterval(mins)}
                      disabled={!canWrite}
                      className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                        autoReportInterval === mins
                          ? 'bg-blue-100 border-blue-300 text-blue-700'
                          : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                      } ${!canWrite ? 'opacity-50 cursor-not-allowed' : ''}`}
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
                    value={autoReportFrequency}
                    onChange={(e) => setAutoReportFrequency(e.target.value)}
                    disabled={!autoReportEnabled || !canWrite}
                    className="w-32"
                  />
                  <span className="text-gray-500">times</span>
                </div>
                <div className="flex gap-2 mt-2">
                  {[1, 2, 3, 5, 10].map((count) => (
                    <button
                      key={count}
                      onClick={() => canWrite && setAutoReportFrequency(count)}
                      disabled={!canWrite}
                      className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                        autoReportFrequency === count
                          ? 'bg-blue-100 border-blue-300 text-blue-700'
                          : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                      } ${!canWrite ? 'opacity-50 cursor-not-allowed' : ''}`}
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
                  The client will automatically send <strong>{autoReportFrequency}</strong> report(s),
                  every <strong>{autoReportInterval}</strong> minutes after opening.
                  <br />
                  <span className="text-blue-600">
                    Total monitoring duration: ~{autoReportInterval * autoReportFrequency} minutes
                  </span>
                </p>
              </div>
            </>
          )}

          {/* Save Button */}
          {canWrite && (
            <div className="flex justify-end pt-4 border-t">
              <Button onClick={handleSave} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
