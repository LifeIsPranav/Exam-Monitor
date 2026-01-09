import { useState, useEffect } from 'react'
import { Save, Copy, Lock, Eye } from 'lucide-react'
import { settingsAPI } from '../lib/api'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { useToast } from '../components/ui/Toast'

export default function ThresholdPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [canWrite, setCanWrite] = useState(false)
  const [thresholdEnabled, setThresholdEnabled] = useState(false)
  const [thresholdWindows, setThresholdWindows] = useState(1)
  const [thresholdMac, setThresholdMac] = useState(1)
  const [syncWithWindows, setSyncWithWindows] = useState(false)
  const { addToast } = useToast()

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    setLoading(true)
    try {
      const response = await settingsAPI.getSettings()
      const settings = response.data
      setThresholdEnabled(settings.thresholdEnabled || false)
      setThresholdWindows(settings.thresholdWindows || 1)
      setThresholdMac(settings.thresholdMac || 1)
      setCanWrite(settings.canWrite || false)
    } catch (error) {
      addToast('Failed to load threshold settings', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (thresholdWindows < 0 || thresholdMac < 0) {
      addToast('Threshold cannot be negative', 'error')
      return
    }

    setSaving(true)
    try {
      await settingsAPI.updateSettings({
        thresholdEnabled,
        thresholdWindows: parseInt(thresholdWindows),
        thresholdMac: parseInt(thresholdMac)
      })
      addToast('Threshold settings updated successfully', 'success')
    } catch (error) {
      addToast('Failed to update threshold settings', 'error')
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
            <p className="text-sm text-amber-700 hidden md:block">You can view threshold settings, but only Platform Administrators can make changes.</p>
          </div>
          <Lock className="h-4 w-4 text-amber-600" />
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Submission Threshold</h1>
        <p className="text-sm text-gray-500 mt-1">
          Set minimum submission count thresholds for Windows and Mac clients. 
          Counts below threshold will appear in red, at or above in green.
        </p>
      </div>

      {/* Threshold Settings Card */}
      <Card className={!canWrite ? 'opacity-90' : ''}>
        <CardHeader>
          <CardTitle>Platform Thresholds</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Enable Threshold Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <label className="text-sm font-medium text-gray-700">
                Enable Threshold Feature
              </label>
              <p className="text-sm text-gray-500 mt-1">
                When disabled, Overview will show all submission counts in blue
              </p>
            </div>
            <button
              onClick={() => canWrite && setThresholdEnabled(!thresholdEnabled)}
              disabled={!canWrite}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
                thresholdEnabled ? 'bg-blue-600' : 'bg-gray-300'
              } ${!canWrite ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <span
                className={`inline-block h-4 w-4 flex-shrink-0 transform rounded-full bg-white transition-transform ${
                  thresholdEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Windows Threshold */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Windows Threshold
            </label>
            <Input
              type="number"
              min="0"
              value={thresholdWindows}
              onChange={(e) => {
                const val = e.target.value
                const newVal = val === '' ? 0 : Math.max(0, parseInt(val) || 0)
                setThresholdWindows(newVal)
                if (syncWithWindows) {
                  setThresholdMac(newVal)
                }
              }}
              disabled={!thresholdEnabled || !canWrite}
              className="max-w-xs"
            />
            <p className="text-sm text-gray-500 mt-1">
              Minimum expected submissions from Windows clients
            </p>
          </div>

          {/* Mac Threshold */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mac OS Threshold
            </label>
            <div className="flex gap-2 items-center">
              <Input
                type="number"
                min="0"
                value={thresholdMac}
                onChange={(e) => {
                  const val = e.target.value
                  setThresholdMac(val === '' ? 0 : Math.max(0, parseInt(val) || 0))
                }}
                disabled={!thresholdEnabled || syncWithWindows || !canWrite}
                className="max-w-xs"
              />
              <label className={`flex items-center gap-2 whitespace-nowrap ${canWrite ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
                <input
                  type="checkbox"
                  checked={syncWithWindows}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setSyncWithWindows(checked)
                    if (checked) {
                      setThresholdMac(thresholdWindows)
                    }
                  }}
                  disabled={!thresholdEnabled || !canWrite}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">
                  Same as Windows
                </span>
              </label>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Minimum expected submissions from Mac clients
            </p>
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-medium text-blue-900 mb-1">How it works</h4>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li>
                <span className="text-red-600 font-semibold">Red:</span> Student has fewer submissions than threshold
              </li>
              <li>
                <span className="text-green-600 font-semibold">Green:</span> Student has met or exceeded threshold
              </li>
              <li>Platform is detected automatically (Windows vs Mac)</li>
            </ul>
          </div>

          {/* Save Button */}
          {canWrite && (
            <div className="flex justify-end pt-4">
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
