import { useState, useEffect, useRef } from 'react'
import { 
  RefreshCw,
  Plus,
  Trash2,
  Search,
  X,
  Upload,
  Download,
  Shield,
  AlertCircle,
  CheckCircle,
  Network,
  Monitor,
  Apple,
  Globe
} from 'lucide-react'
import { ipWhitelistAPI, settingsAPI } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'

export default function IPWhitelistPage() {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [addType, setAddType] = useState('single') // 'single' or 'range'
  const [formData, setFormData] = useState({ 
    ip: '', 
    startIP: '', 
    endIP: '', 
    platform: 'both', 
    description: '' 
  })
  const [settings, setSettings] = useState({
    ipWhitelistingEnabled: false,
    allowAllIPs: true,
    allowAllIPsWindows: true,
    allowAllIPsMac: true,
    useSeparateIPSettings: false
  })
  const [savingSettings, setSavingSettings] = useState(false)
  const fileInputRef = useRef(null)
  const { addToast } = useToast()

  useEffect(() => {
    loadData()
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.getSettings()
      setSettings({
        ipWhitelistingEnabled: response.data.ipWhitelistingEnabled || false,
        allowAllIPs: response.data.allowAllIPs ?? true,
        allowAllIPsWindows: response.data.allowAllIPsWindows ?? true,
        allowAllIPsMac: response.data.allowAllIPsMac ?? true,
        useSeparateIPSettings: response.data.useSeparateIPSettings || false
      })
    } catch (error) {
      console.error('Failed to load settings:', error)
    }
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const response = await ipWhitelistAPI.getEntries()
      setEntries(response.data.entries || [])
    } catch (error) {
      addToast('Failed to load IP whitelist', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleSetting = async (setting, value) => {
    setSavingSettings(true)
    try {
      const updates = { [setting]: value }
      await settingsAPI.updateSettings(updates)
      setSettings(prev => ({ ...prev, ...updates }))
      addToast('Settings updated', 'success')
    } catch (error) {
      addToast('Failed to update settings', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleAddEntry = async (e) => {
    e.preventDefault()
    try {
      const data = {
        type: addType,
        platform: formData.platform,
        description: formData.description
      }
      
      if (addType === 'single') {
        data.ip = formData.ip
      } else {
        data.startIP = formData.startIP
        data.endIP = formData.endIP
      }
      
      await ipWhitelistAPI.addEntry(data)
      addToast('IP whitelist entry added', 'success')
      setFormData({ ip: '', startIP: '', endIP: '', platform: 'both', description: '' })
      setShowAddForm(false)
      loadData()
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add entry', 'error')
    }
  }

  const handleToggleEntry = async (id, currentEnabled) => {
    try {
      await ipWhitelistAPI.updateEntry(id, { enabled: !currentEnabled })
      loadData()
    } catch (error) {
      addToast('Failed to update entry', 'error')
    }
  }

  const handleDeleteEntry = async (id) => {
    if (!confirm('Are you sure you want to delete this IP whitelist entry?')) return
    try {
      await ipWhitelistAPI.deleteEntry(id)
      addToast('Entry deleted', 'success')
      loadData()
    } catch (error) {
      addToast('Failed to delete entry', 'error')
    }
  }

  const handleClearAll = async () => {
    if (!confirm('Are you sure you want to delete ALL IP whitelist entries? This cannot be undone.')) return
    try {
      await ipWhitelistAPI.clearAll()
      addToast('All entries cleared', 'success')
      loadData()
    } catch (error) {
      addToast('Failed to clear entries', 'error')
    }
  }

  const handleImportCSV = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const text = event.target?.result
        const lines = text.split('\n').filter(line => line.trim())
        
        // Skip header
        const dataLines = lines.slice(1)
        
        const entriesToAdd = []
        for (const line of dataLines) {
          const parts = line.split(',').map(p => p.trim().replace(/"/g, ''))
          
          if (parts.length >= 1) {
            // Format: IP or StartIP-EndIP, Platform (optional), Description (optional)
            const ipPart = parts[0]
            const platform = parts[1] || 'both'
            const description = parts[2] || ''
            
            if (ipPart.includes('-')) {
              // Range
              const [startIP, endIP] = ipPart.split('-').map(p => p.trim())
              entriesToAdd.push({ type: 'range', startIP, endIP, platform, description })
            } else {
              // Single IP
              entriesToAdd.push({ type: 'single', ip: ipPart, platform, description })
            }
          }
        }

        if (entriesToAdd.length > 0) {
          const result = await ipWhitelistAPI.bulkAddEntries(entriesToAdd)
          addToast(`Added ${result.data.added.length} entries, skipped ${result.data.skipped.length}`, 'success')
          loadData()
        }
      } catch (error) {
        addToast('Failed to import CSV', 'error')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleExportCSV = () => {
    const headers = ['IP/Range', 'Platform', 'Description', 'Enabled']
    const rows = entries.map(entry => [
      entry.type === 'single' ? entry.ip : `${entry.startIP}-${entry.endIP}`,
      entry.platform,
      entry.description || '',
      entry.enabled ? 'Yes' : 'No'
    ])
    
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ip_whitelist_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const filteredEntries = entries.filter(entry => {
    if (!searchQuery) return true
    const search = searchQuery.toLowerCase()
    return (
      entry.ip?.toLowerCase().includes(search) ||
      entry.startIP?.toLowerCase().includes(search) ||
      entry.endIP?.toLowerCase().includes(search) ||
      entry.description?.toLowerCase().includes(search) ||
      entry.platform?.toLowerCase().includes(search)
    )
  })

  const getPlatformBadge = (platform) => {
    switch (platform) {
      case 'windows':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200"><Monitor className="h-3 w-3 mr-1" /> Windows</Badge>
      case 'mac':
        return <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200"><Apple className="h-3 w-3 mr-1" /> Mac</Badge>
      default:
        return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200"><Globe className="h-3 w-3 mr-1" /> Both</Badge>
    }
  }

  // Toggle switch component for consistent styling
  const ToggleSwitch = ({ enabled, onChange, disabled = false, colorClass = 'bg-blue-600' }) => (
    <button
      onClick={onChange}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        enabled ? colorClass : 'bg-gray-300'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">IP Whitelisting</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage IP addresses and ranges allowed to submit data
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Settings Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">IP Validation Settings</CardTitle>
          <CardDescription>
            Configure how IP addresses are validated during submissions
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Main Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-3">
              {settings.ipWhitelistingEnabled ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : (
                <AlertCircle className="h-5 w-5 text-gray-400" />
              )}
              <div>
                <p className="font-medium">IP Whitelisting</p>
                <p className="text-sm text-gray-500">
                  {settings.ipWhitelistingEnabled 
                    ? 'Submissions are checked against the IP whitelist' 
                    : 'All submissions are accepted without IP validation'}
                </p>
              </div>
            </div>
            <ToggleSwitch
              enabled={settings.ipWhitelistingEnabled}
              onChange={() => handleToggleSetting('ipWhitelistingEnabled', !settings.ipWhitelistingEnabled)}
              disabled={savingSettings}
            />
          </div>

          {/* Sub Toggles - Only visible when IP whitelisting is enabled */}
          {settings.ipWhitelistingEnabled && (
            <>
              {/* Separate Platform Settings Toggle */}
              <div className="flex items-center justify-between p-4 bg-indigo-50 rounded-lg border border-indigo-100">
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5 text-indigo-600" />
                  <div>
                    <p className="font-medium">Separate Platform Settings</p>
                    <p className="text-sm text-gray-500">
                      {settings.useSeparateIPSettings 
                        ? 'Windows and Mac have independent IP settings' 
                        : 'Same IP settings apply to both Windows and Mac'}
                    </p>
                  </div>
                </div>
                <ToggleSwitch
                  enabled={settings.useSeparateIPSettings}
                  onChange={() => handleToggleSetting('useSeparateIPSettings', !settings.useSeparateIPSettings)}
                  disabled={savingSettings}
                  colorClass="bg-indigo-600"
                />
              </div>

              {!settings.useSeparateIPSettings ? (
                /* Combined Allow All Setting */
                <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-100">
                  <div className="flex items-center gap-3">
                    <Network className="h-5 w-5 text-green-600" />
                    <div>
                      <p className="font-medium">Allow All IPs</p>
                      <p className="text-sm text-gray-500">
                        {settings.allowAllIPs 
                          ? 'All IPs can submit. Non-whitelisted IPs are marked in ORANGE' 
                          : 'Only whitelisted IPs can submit. Old submissions shown in BLUE'}
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    enabled={settings.allowAllIPs}
                    onChange={() => handleToggleSetting('allowAllIPs', !settings.allowAllIPs)}
                    disabled={savingSettings}
                    colorClass="bg-green-600"
                  />
                </div>
              ) : (
                /* Separate Platform Settings */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-100">
                    <div className="flex items-center gap-3">
                      <Monitor className="h-5 w-5 text-blue-600" />
                      <div>
                        <p className="font-medium">Windows - Allow All</p>
                        <p className="text-sm text-gray-500">
                          {settings.allowAllIPsWindows ? 'All IPs allowed' : 'Whitelist only'}
                        </p>
                      </div>
                    </div>
                    <ToggleSwitch
                      enabled={settings.allowAllIPsWindows}
                      onChange={() => handleToggleSetting('allowAllIPsWindows', !settings.allowAllIPsWindows)}
                      disabled={savingSettings}
                      colorClass="bg-blue-600"
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-gray-100 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-3">
                      <Apple className="h-5 w-5 text-gray-600" />
                      <div>
                        <p className="font-medium">Mac - Allow All</p>
                        <p className="text-sm text-gray-500">
                          {settings.allowAllIPsMac ? 'All IPs allowed' : 'Whitelist only'}
                        </p>
                      </div>
                    </div>
                    <ToggleSwitch
                      enabled={settings.allowAllIPsMac}
                      onChange={() => handleToggleSetting('allowAllIPsMac', !settings.allowAllIPsMac)}
                      disabled={savingSettings}
                      colorClass="bg-gray-600"
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Stats Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50">
              <Network className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Whitelisted IPs/Ranges</p>
              <p className="text-2xl font-bold">{entries.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions Row */}
      <div className="flex items-center gap-2 flex-wrap">
        <Button onClick={() => setShowAddForm(true)}>
          <Plus className="h-4 w-4" />
          Add IP Entry
        </Button>
        <input
          type="file"
          accept=".csv,.txt"
          onChange={handleImportCSV}
          ref={fileInputRef}
          className="hidden"
        />
        <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
          <Upload className="h-4 w-4" />
          Import CSV
        </Button>
        <Button variant="outline" onClick={handleExportCSV} disabled={entries.length === 0}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
        {entries.length > 0 && (
          <Button variant="destructive" onClick={handleClearAll}>
            <Trash2 className="h-4 w-4" />
            Clear All
          </Button>
        )}
      </div>

      {/* Add Form */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Add IP Whitelist Entry</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddEntry} className="space-y-4">
              {/* Type Selection */}
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="addType"
                    value="single"
                    checked={addType === 'single'}
                    onChange={() => setAddType('single')}
                    className="text-indigo-600"
                  />
                  <span>Single IP</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="addType"
                    value="range"
                    checked={addType === 'range'}
                    onChange={() => setAddType('range')}
                    className="text-indigo-600"
                  />
                  <span>IP Range</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {addType === 'single' ? (
                  <Input
                    placeholder="IP Address (e.g., 192.168.1.100)"
                    value={formData.ip}
                    onChange={(e) => setFormData({ ...formData, ip: e.target.value })}
                    required
                  />
                ) : (
                  <>
                    <Input
                      placeholder="Start IP (e.g., 192.168.1.1)"
                      value={formData.startIP}
                      onChange={(e) => setFormData({ ...formData, startIP: e.target.value })}
                      required
                    />
                    <Input
                      placeholder="End IP (e.g., 192.168.1.255)"
                      value={formData.endIP}
                      onChange={(e) => setFormData({ ...formData, endIP: e.target.value })}
                      required
                    />
                  </>
                )}
                
                <select
                  value={formData.platform}
                  onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                  className="h-10 px-3 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="both">Both Platforms</option>
                  <option value="windows">Windows Only</option>
                  <option value="mac">Mac Only</option>
                </select>
                
                <Input
                  placeholder="Description (optional)"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              
              <div className="flex gap-2">
                <Button type="submit">
                  <Plus className="h-4 w-4" />
                  Add Entry
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* IP Whitelist Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Whitelisted IPs</CardTitle>
              <CardDescription>{entries.length} entries total</CardDescription>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search IPs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-64"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <X className="h-4 w-4 text-gray-400" />
                </button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center h-32">
              <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {entries.length === 0 ? (
                <div>
                  <Network className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                  <p>No IP whitelist entries yet</p>
                  <p className="text-sm">Add individual IPs or IP ranges to whitelist</p>
                </div>
              ) : (
                <p>No entries match your search</p>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>IP / Range</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.map((entry) => (
                  <TableRow key={entry._id} className={!entry.enabled ? 'opacity-50' : ''}>
                    <TableCell>
                      <Badge variant="outline">
                        {entry.type === 'single' ? 'Single' : 'Range'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {entry.type === 'single' 
                        ? entry.ip 
                        : `${entry.startIP} - ${entry.endIP}`}
                    </TableCell>
                    <TableCell>{getPlatformBadge(entry.platform)}</TableCell>
                    <TableCell className="text-gray-500">
                      {entry.description || '-'}
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => handleToggleEntry(entry._id, entry.enabled)}
                        className="focus:outline-none"
                      >
                        {entry.enabled ? (
                          <Badge className="bg-green-100 text-green-700 border-green-200">
                            <CheckCircle className="h-3 w-3 mr-1" /> Enabled
                          </Badge>
                        ) : (
                          <Badge className="bg-gray-100 text-gray-600 border-gray-200">
                            Disabled
                          </Badge>
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteEntry(entry._id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
