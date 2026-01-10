import { useState, useEffect, useRef } from 'react'
import { 
  Plus,
  Trash2,
  Search,
  X,
  Upload,
  Download,
  Shield,
  AlertCircle,
  Check,
  Network,
  Pencil,
  Lock,
  Eye
} from 'lucide-react'
import { ipWhitelistAPI, settingsAPI, permissionRequestsAPI } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'
import { Select } from '../components/ui/Select'

export default function IPWhitelistPage() {
  const { user } = useAuth()
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [filter, setFilter] = useState('all') // 'all', 'single', 'range', 'enabled', 'disabled'
  const [showAddForm, setShowAddForm] = useState(false)
  const [addType, setAddType] = useState('single') // 'single' or 'range'
  const [formData, setFormData] = useState({ 
    ip: '', 
    startIP: '', 
    endIP: '', 
    description: '',
    allowAllRange: false
  })
  const [settings, setSettings] = useState({
    ipWhitelistingEnabled: false,
    allowAllIPs: true
  })
  const [settingsCanWrite, setSettingsCanWrite] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [editingEntry, setEditingEntry] = useState(null) // For editing existing entries
  const [canWrite, setCanWrite] = useState(false)
  const [requestingPermission, setRequestingPermission] = useState(false)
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
        allowAllIPs: response.data.allowAllIPs ?? true
      })
      setSettingsCanWrite(response.data.canWrite || false)
    } catch (error) {
      console.error('Failed to load settings:', error)
    }
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const response = await ipWhitelistAPI.getEntries()
      setEntries(response.data.entries || [])
      setCanWrite(response.data.canWrite || false)
    } catch (error) {
      addToast('Failed to load IP whitelist', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleRequestPermission = async () => {
    setRequestingPermission(true)
    try {
      await permissionRequestsAPI.createRequest({
        permissionType: 'ip_whitelist',
        requestType: 'full_access',
        reason: 'Need access to manage IP whitelist entries'
      })
      addToast('Permission request submitted. A platform administrator will review your request.', 'success')
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to submit request', 'error')
    } finally {
      setRequestingPermission(false)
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
      let data = {
        description: formData.description
      }
      
      // If "Allow All IP Range" is checked, create a range from 0.0.0.0 to 255.255.255.255
      if (formData.allowAllRange) {
        data.type = 'range'
        data.startIP = '0.0.0.0'
        data.endIP = '255.255.255.255'
        data.description = formData.description || 'All IPs allowed'
      } else if (addType === 'single') {
        data.type = 'single'
        data.ip = formData.ip
      } else {
        data.type = 'range'
        data.startIP = formData.startIP
        data.endIP = formData.endIP
      }
      
      await ipWhitelistAPI.addEntry(data)
      addToast('IP whitelist entry added', 'success')
      setFormData({ ip: '', startIP: '', endIP: '', description: '', allowAllRange: false })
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

  const handleEditEntry = (entry) => {
    setEditingEntry(entry)
    setAddType(entry.type)
    // Check if this is an "all IPs" range
    const isAllRange = entry.type === 'range' && entry.startIP === '0.0.0.0' && entry.endIP === '255.255.255.255'
    setFormData({
      ip: entry.ip || '',
      startIP: entry.startIP || '',
      endIP: entry.endIP || '',
      description: entry.description || '',
      allowAllRange: isAllRange
    })
    setShowAddForm(true)
  }

  const handleUpdateEntry = async (e) => {
    e.preventDefault()
    try {
      let data = {
        description: formData.description
      }
      
      // If "Allow All IP Range" is checked, create a range from 0.0.0.0 to 255.255.255.255
      if (formData.allowAllRange) {
        data.type = 'range'
        data.startIP = '0.0.0.0'
        data.endIP = '255.255.255.255'
        data.description = formData.description || 'All IPs allowed'
      } else if (addType === 'single') {
        data.type = 'single'
        data.ip = formData.ip
      } else {
        data.type = 'range'
        data.startIP = formData.startIP
        data.endIP = formData.endIP
      }
      
      await ipWhitelistAPI.updateEntry(editingEntry._id, data)
      addToast('IP whitelist entry updated', 'success')
      setFormData({ ip: '', startIP: '', endIP: '', description: '', allowAllRange: false })
      setShowAddForm(false)
      setEditingEntry(null)
      loadData()
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to update entry', 'error')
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

  // Check if an IP is allowed based on current settings
  const isIPAllowed = (ip) => {
    // Validate IP format
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
    if (!ipRegex.test(ip)) return null // Not a valid IP
    
    // If IP whitelisting is disabled, all IPs are allowed
    if (!settings.ipWhitelistingEnabled) return true
    
    // If allowAllIPs is enabled, all IPs are allowed
    if (settings.allowAllIPs) return true
    
    // Check if IP is in whitelist
    const ipParts = ip.split('.').map(Number)
    
    for (const entry of entries) {
      if (!entry.enabled) continue
      
      if (entry.type === 'single' && entry.ip === ip) {
        return true
      }
      
      if (entry.type === 'range') {
        const startParts = entry.startIP.split('.').map(Number)
        const endParts = entry.endIP.split('.').map(Number)
        
        // Compare each octet
        let inRange = true
        for (let i = 0; i < 4; i++) {
          if (ipParts[i] < startParts[i] || ipParts[i] > endParts[i]) {
            inRange = false
            break
          }
          if (ipParts[i] > startParts[i] && ipParts[i] < endParts[i]) {
            break // IP is definitely in range
          }
        }
        
        if (inRange) return true
      }
    }
    
    return false
  }
  
  // Get validation status for search query
  const searchIPValidation = isIPAllowed(searchQuery)

  const filteredEntries = entries.filter(entry => {
    // Apply filters first
    if (filter === 'single' && entry.type !== 'single') return false
    if (filter === 'range' && entry.type !== 'range') return false
    if (filter === 'enabled' && !entry.enabled) return false
    if (filter === 'disabled' && entry.enabled) return false
    
    if (!searchQuery) return true
    const search = searchQuery.toLowerCase()
    
    // Check if search query matches IP/range/description as text
    const textMatch = (
      entry.ip?.toLowerCase().includes(search) ||
      entry.startIP?.toLowerCase().includes(search) ||
      entry.endIP?.toLowerCase().includes(search) ||
      entry.description?.toLowerCase().includes(search)
    )
    
    if (textMatch) return true
    
    // Check if search query is a valid IP and falls within this entry's range
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
    if (ipRegex.test(searchQuery)) {
      // For single IP entries
      if (entry.type === 'single' && entry.ip === searchQuery) {
        return true
      }
      
      // For range entries - check if searched IP falls within the range
      if (entry.type === 'range') {
        const ipParts = searchQuery.split('.').map(Number)
        const startParts = entry.startIP.split('.').map(Number)
        const endParts = entry.endIP.split('.').map(Number)
        
        let inRange = true
        for (let i = 0; i < 4; i++) {
          if (ipParts[i] < startParts[i] || ipParts[i] > endParts[i]) {
            inRange = false
            break
          }
          if (ipParts[i] > startParts[i] && ipParts[i] < endParts[i]) {
            break // IP is definitely in range
          }
        }
        
        if (inRange) return true
      }
    }
    
    return false
  }).sort((a, b) => {
    if (sortBy === 'createdAt') {
      return new Date(b.createdAt) - new Date(a.createdAt) // Newest first
    }
    if (sortBy === 'ip') {
      // Sort by IP for single entries, or startIP for ranges
      const aIP = a.ip || a.startIP || ''
      const bIP = b.ip || b.startIP || ''
      const aParts = aIP.split('.').map(Number)
      const bParts = bIP.split('.').map(Number)
      for (let i = 0; i < 4; i++) {
        if (aParts[i] !== bParts[i]) {
          return aParts[i] - bParts[i]
        }
      }
      return 0
    }
    if (sortBy === 'type') {
      return a.type.localeCompare(b.type)
    }
    if (sortBy === 'description') {
      return (a.description || '').localeCompare(b.description || '')
    }
    return 0
  })

  // Toggle switch component for consistent styling
  const ToggleSwitch = ({ enabled, onChange, disabled = false, colorClass = 'bg-blue-600' }) => (
    <button
      onClick={onChange}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
        enabled ? colorClass : 'bg-gray-300'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <span
        className={`inline-block h-4 w-4 flex-shrink-0 transform rounded-full bg-white transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )

  return (
    <div className="space-y-6">
      {/* Read-Only Banner */}
      {!canWrite && !loading && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
          <div className="flex-1">
            <p className="font-medium">View Only Mode</p>
            <p className="text-sm text-amber-700 md:hidden">Only admin can make changes</p>
            <p className="text-sm text-amber-700 hidden md:block">You can search and view IP whitelist entries, but need permission to make changes.</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRequestPermission}
            disabled={requestingPermission}
          >
            <Lock className="h-3 w-3 mr-1" />
            Request Access
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">IP Whitelisting</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage IP addresses and ranges allowed to submit data
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading} className="hidden md:flex gap-2">
          {loading && <LoadingSpinner className="h-4 w-4" color="text-gray-500" />}
          Refresh
        </Button>
      </div>

      {/* Settings Card */}
      <Card className={!canWrite && !settingsCanWrite ? 'opacity-90' : ''}>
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
                <Check className="h-5 w-5 text-green-600" />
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
              disabled={savingSettings || !settingsCanWrite}
            />
          </div>

          {/* Sub Toggles - Only visible when IP whitelisting is enabled */}
          {settings.ipWhitelistingEnabled && (
            /* Combined Allow All Setting */
            <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-100">
              <div className="flex items-center gap-3">
                <Network className="h-5 w-5 text-green-600" />
                <div>
                  <p className="font-medium">Allow All IPs</p>
                  <p className="text-sm text-gray-500">
                    {settings.allowAllIPs 
                      ? 'All IPs can submit. Non-whitelisted IPs are marked as blacklisted' 
                      : 'Only whitelisted IPs can submit'}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                enabled={settings.allowAllIPs}
                onChange={() => handleToggleSetting('allowAllIPs', !settings.allowAllIPs)}
                disabled={savingSettings || !settingsCanWrite}
                colorClass="bg-green-600"
              />
            </div>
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
        {canWrite ? (
          <>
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
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="hidden md:flex">
              <Upload className="h-4 w-4" />
              Import CSV
            </Button>
          </>
        ) : (
          <div className="flex items-center gap-2 px-4 py-2 bg-yellow-50 text-yellow-800 rounded-lg border border-yellow-200">
            <Lock className="h-4 w-4" />
            <span className="text-sm">Read-only access. </span>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRequestPermission}
              disabled={requestingPermission}
              className="ml-2"
            >
              Request Write Access
            </Button>
          </div>
        )}
        <Button variant="outline" onClick={handleExportCSV} disabled={entries.length === 0} className="hidden md:flex">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Add/Edit Form */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">
                {editingEntry ? 'Edit IP Whitelist Entry' : 'Add IP Whitelist Entry'}
              </CardTitle>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.allowAllRange}
                  onChange={(e) => setFormData({ ...formData, allowAllRange: e.target.checked })}
                  className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                />
                <span className="text-sm font-medium text-gray-700">Allow All IP Range</span>
              </label>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={editingEntry ? handleUpdateEntry : handleAddEntry} className="space-y-4">
              {/* Type Selection - hidden when allowAllRange is checked */}
              {!formData.allowAllRange && (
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
              )}

              {/* Show info message when allowAllRange is checked */}
              {formData.allowAllRange && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
                  <p>This will allow all IP addresses (0.0.0.0 - 255.255.255.255).</p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* IP inputs - hidden when allowAllRange is checked */}
                {!formData.allowAllRange && (
                  addType === 'single' ? (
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
                  )
                )}
                
                <Input
                  placeholder="Description (optional)"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              
              <div className="flex gap-2">
                <Button type="submit">
                  {editingEntry ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {editingEntry ? 'Update Entry' : 'Add Entry'}
                </Button>
                <Button type="button" variant="ghost" onClick={() => {
                  setShowAddForm(false)
                  setEditingEntry(null)
                  setFormData({ ip: '', startIP: '', endIP: '', description: '', allowAllRange: false })
                }}>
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
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <CardTitle className="text-lg">Whitelisted IPs</CardTitle>
              <CardDescription>{entries.length} entries total</CardDescription>
            </div>
            <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto">
              <div className="relative flex-1 md:w-64">
                {searchIPValidation === true ? (
                  <Check className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-green-600" />
                ) : (
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                )}
                <Input
                  placeholder="Search or check IP..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-10 w-full"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                  </button>
                )}
              </div>
              <div className="w-full md:w-48">
                <Select
                  options={[
                    { value: 'all', label: 'All Entries' },
                    { value: 'single', label: 'Single IPs' },
                    { value: 'range', label: 'IP Ranges' },
                    { value: 'enabled', label: 'Enabled Only' },
                    { value: 'disabled', label: 'Disabled Only' }
                  ]}
                  value={filter}
                  onChange={setFilter}
                  placeholder="Filter..."
                />
              </div>
              <div className="w-full md:w-48">
                <Select
                  options={[
                    { value: 'createdAt', label: 'Sort by Date Added' },
                    { value: 'ip', label: 'Sort by IP' },
                    { value: 'type', label: 'Sort by Type' },
                    { value: 'description', label: 'Sort by Description' }
                  ]}
                  value={sortBy}
                  onChange={setSortBy}
                  placeholder="Sort by..."
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center h-32">
              <LoadingSpinner className="h-6 w-6" color="text-gray-400" />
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
                    <TableCell className="text-gray-500">
                      {entry.description || '-'}
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => canWrite && handleToggleEntry(entry._id, entry.enabled)}
                        className={`focus:outline-none ${!canWrite ? 'cursor-not-allowed' : ''}`}
                        disabled={!canWrite}
                      >
                        {entry.enabled ? (
                          <Badge className="bg-green-100 text-green-700 border-green-200">
                            <Check className="h-3 w-3 mr-1" /> Enabled
                          </Badge>
                        ) : (
                          <Badge className="bg-gray-100 text-gray-600 border-gray-200">
                            Disabled
                          </Badge>
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      {canWrite ? (
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditEntry(entry)}
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteEntry(entry._id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-gray-400 text-sm">-</span>
                      )}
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
