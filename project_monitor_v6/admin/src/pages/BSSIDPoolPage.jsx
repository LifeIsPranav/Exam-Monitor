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
  ChevronDown,
  ChevronUp,
  Wifi,
  MapPin,
  Router,
  FolderPlus,
  Settings,
  Ban
} from 'lucide-react'
import { bssidPoolAPI, settingsAPI, permissionRequestsAPI } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'
import { Select } from '../components/ui/Select'
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../components/ui/Dialog'

export default function BSSIDPoolPage() {
  const { user } = useAuth()
  const [pools, setPools] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [canWrite, setCanWrite] = useState(false)
  const [requestingPermission, setRequestingPermission] = useState(false)
  const { addToast } = useToast()
  
  // All pool entries for global search
  const [allPoolEntries, setAllPoolEntries] = useState({})
  
  // Settings
  const [settings, setSettings] = useState({
    bssidWhitelistingEnabled: false,
    allowAllBSSIDs: true
  })
  const [settingsCanWrite, setSettingsCanWrite] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  
  // Pool form state
  const [showPoolForm, setShowPoolForm] = useState(false)
  const [editingPool, setEditingPool] = useState(null)
  const [poolFormData, setPoolFormData] = useState({
    name: '',
    description: '',
    enabled: true
  })
  const [poolFormError, setPoolFormError] = useState('')
  
  // Entry form state
  const [selectedPool, setSelectedPool] = useState(null)
  const [selectedEntry, setSelectedEntry] = useState(null)
  const [poolEntries, setPoolEntries] = useState([])
  const [showEntryForm, setShowEntryForm] = useState(false)
  const [editingEntry, setEditingEntry] = useState(null)
  const [entryFormData, setEntryFormData] = useState({
    bssid: '',
    name: '',
    description: '',
    enabled: true
  })
  const [entryFormError, setEntryFormError] = useState('')
  const [loadingEntries, setLoadingEntries] = useState(false)
  
  // Delete confirmation
  const [deleteConfirmation, setDeleteConfirmation] = useState({
    isOpen: false,
    type: null,
    id: null,
    name: ''
  })

  // Context menu
  const [contextMenu, setContextMenu] = useState({
    isOpen: false,
    x: 0,
    y: 0,
    type: null, // 'pool' or 'entry'
    item: null
  })
  const contextMenuRef = useRef(null)
  
  // Import
  const fileInputRef = useRef(null)
  const [showCSVFormat, setShowCSVFormat] = useState(false)

  // Sorting state
  const [poolSortBy, setPoolSortBy] = useState('name') // 'name' or 'date'
  const [entrySortBy, setEntrySortBy] = useState('name') // 'name' or 'date'

  useEffect(() => {
    loadPools()
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.getSettings()
      setSettings({
        bssidWhitelistingEnabled: response.data.bssidWhitelistingEnabled || false,
        allowAllBSSIDs: response.data.allowAllBSSIDs ?? true
      })
      setSettingsCanWrite(response.data.canWrite || false)
    } catch (error) {
      console.error('Failed to load settings:', error)
    }
  }

  const loadPools = async () => {
    setLoading(true)
    try {
      const response = await bssidPoolAPI.getPools()
      const poolsData = response.data.pools || []
      setPools(poolsData)
      setCanWrite(response.data.canWrite || false)
      
      // Load all entries for search functionality
      const allEntriesPromises = poolsData.map(async (pool) => {
        try {
          const entriesResponse = await bssidPoolAPI.getPool(pool._id)
          return { poolId: pool._id, entries: entriesResponse.data.entries || [] }
        } catch {
          return { poolId: pool._id, entries: [] }
        }
      })
      
      const allEntriesData = await Promise.all(allEntriesPromises)
      const entriesMap = {}
      allEntriesData.forEach(({ poolId, entries }) => {
        entriesMap[poolId] = entries
      })
      setAllPoolEntries(entriesMap)
    } catch (error) {
      addToast('Failed to load BSSID pools', 'error')
    } finally {
      setLoading(false)
    }
  }

  const loadPoolEntries = async (poolId) => {
    setLoadingEntries(true)
    try {
      const response = await bssidPoolAPI.getPool(poolId)
      setPoolEntries(response.data.entries || [])
    } catch (error) {
      addToast('Failed to load pool entries', 'error')
    } finally {
      setLoadingEntries(false)
    }
  }

  const handleToggleSetting = async (setting, value) => {
    setSavingSettings(true)
    try {
      const updates = { [setting]: value }
      await settingsAPI.updateSettings(updates)
      setSettings(prev => ({ ...prev, ...updates }))
      addToast('Settings updated successfully', 'success')
    } catch (error) {
      addToast('Failed to update settings', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleRequestPermission = async () => {
    setRequestingPermission(true)
    try {
      await permissionRequestsAPI.createRequest({
        permissionType: 'bssid_pool',
        requestType: 'full_access',
        reason: 'Need access to manage BSSID pools'
      })
      addToast('Permission request submitted. A platform administrator will review your request.', 'success')
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to submit request', 'error')
    } finally {
      setRequestingPermission(false)
    }
  }

  // Pool CRUD
  const handleCreatePool = async (e) => {
    e.preventDefault()
    setPoolFormError('')
    try {
      const response = await bssidPoolAPI.createPool(poolFormData)
      const newPool = response.data.pool || { ...poolFormData, _id: Date.now().toString(), entryCount: 0, enabled: poolFormData.enabled }
      
      // Add pool to state instead of full refresh
      setPools(prev => [...prev, newPool])
      
      addToast(response.data.message || 'Pool created successfully', 'success')
      setShowPoolForm(false)
      setPoolFormData({ name: '', description: '', enabled: true })
    } catch (error) {
      setPoolFormError(error.response?.data?.error || 'Failed to create pool')
    }
  }

  const handleUpdatePool = async (e) => {
    e.preventDefault()
    setPoolFormError('')
    try {
      await bssidPoolAPI.updatePool(editingPool._id, poolFormData)
      
      // Update pool in state instead of full refresh
      setPools(prev => prev.map(p => 
        p._id === editingPool._id ? { ...p, ...poolFormData } : p
      ))
      
      addToast('Pool updated successfully', 'success')
      setShowPoolForm(false)
      setEditingPool(null)
      setPoolFormData({ name: '', description: '', enabled: true })
    } catch (error) {
      setPoolFormError(error.response?.data?.error || 'Failed to update pool')
    }
  }

  const handleEditPool = (pool) => {
    setEditingPool(pool)
    setPoolFormData({
      name: pool.name,
      description: pool.description || '',
      enabled: pool.enabled
    })
    setPoolFormError('')
    setShowPoolForm(true)
  }

  const handleTogglePool = async (pool) => {
    const newEnabledState = !pool.enabled
    
    // Optimistic update - update UI immediately
    setPools(prev => prev.map(p => 
      p._id === pool._id ? { ...p, enabled: newEnabledState } : p
    ))
    
    try {
      await bssidPoolAPI.updatePool(pool._id, { enabled: newEnabledState })
      addToast(`Pool ${newEnabledState ? 'enabled' : 'disabled'} successfully`, 'success')
    } catch (error) {
      // Rollback on error
      setPools(prev => prev.map(p => 
        p._id === pool._id ? { ...p, enabled: pool.enabled } : p
      ))
      addToast('Failed to update pool', 'error')
    }
  }

  const handleDeletePool = (pool) => {
    setDeleteConfirmation({
      isOpen: true,
      type: 'pool',
      id: pool._id,
      name: pool.name
    })
  }

  const executeDeletePool = async () => {
    try {
      await bssidPoolAPI.deletePool(deleteConfirmation.id)
      
      // Remove pool from state instead of full refresh
      setPools(prev => prev.filter(pool => pool._id !== deleteConfirmation.id))
      
      // Clear selected pool if it was the deleted one
      if (selectedPool?._id === deleteConfirmation.id) {
        setSelectedPool(null)
        setPoolEntries([])
      }
      
      // Remove from allPoolEntries
      setAllPoolEntries(prev => {
        const updated = { ...prev }
        delete updated[deleteConfirmation.id]
        return updated
      })
      
      addToast('Pool deleted successfully', 'success')
    } catch (error) {
      addToast('Failed to delete pool', 'error')
    }
    setDeleteConfirmation({ isOpen: false, type: null, id: null, name: '' })
  }

  const handleClearAllPools = () => {
    setDeleteConfirmation({
      isOpen: true,
      type: 'all-pools',
      id: null,
      name: `${pools.length} pools`
    })
  }

  const executeClearAllPools = async () => {
    try {
      await bssidPoolAPI.clearAllPools()
      
      // Clear all state instead of full refresh
      setPools([])
      setAllPoolEntries({})
      setSelectedPool(null)
      setPoolEntries([])
      
      addToast('All pools cleared successfully', 'success')
    } catch (error) {
      addToast('Failed to clear pools', 'error')
    }
    setDeleteConfirmation({ isOpen: false, type: null, id: null, name: '' })
  }

  // Entry CRUD
  const handleSelectPool = async (pool) => {
    setSelectedPool(pool)
    
    // Check if we already have the entries for this pool
    if (allPoolEntries[pool._id]) {
      setPoolEntries(allPoolEntries[pool._id])
    } else {
      await loadPoolEntries(pool._id)
    }
  }

  const handleAddEntry = async (e) => {
    e.preventDefault()
    setEntryFormError('')
    try {
      const response = await bssidPoolAPI.addEntry(selectedPool._id, entryFormData)
      const newEntry = response.data.entry || { ...entryFormData, _id: Date.now().toString() }
      
      // Add entry to state instead of full refresh
      setPoolEntries(prev => [...prev, newEntry])
      
      // Update allPoolEntries for search functionality
      setAllPoolEntries(prev => ({
        ...prev,
        [selectedPool._id]: [...(prev[selectedPool._id] || []), newEntry]
      }))
      
      // Update pool entry count
      setPools(prev => prev.map(p => 
        p._id === selectedPool._id 
          ? { ...p, entryCount: (p.entryCount || 0) + 1 }
          : p
      ))
      
      addToast('Entry added successfully', 'success')
      setShowEntryForm(false)
      setEntryFormData({ bssid: '', name: '', description: '', enabled: true })
    } catch (error) {
      setEntryFormError(error.response?.data?.error || 'Failed to add entry')
    }
  }

  const handleUpdateEntry = async (e) => {
    e.preventDefault()
    setEntryFormError('')
    try {
      await bssidPoolAPI.updateEntry(editingEntry._id, entryFormData)
      
      // Update entry in state instead of full refresh
      setPoolEntries(prev => prev.map(e => 
        e._id === editingEntry._id ? { ...e, ...entryFormData } : e
      ))
      
      // Also update allPoolEntries for search functionality
      setAllPoolEntries(prev => ({
        ...prev,
        [selectedPool._id]: prev[selectedPool._id]?.map(e => 
          e._id === editingEntry._id ? { ...e, ...entryFormData } : e
        ) || []
      }))
      
      addToast('Entry updated successfully', 'success')
      setShowEntryForm(false)
      setEditingEntry(null)
      setEntryFormData({ bssid: '', name: '', description: '', enabled: true })
    } catch (error) {
      setEntryFormError(error.response?.data?.error || 'Failed to update entry')
    }
  }

  const handleEditEntry = (entry) => {
    setEditingEntry(entry)
    setEntryFormData({
      bssid: entry.bssid,
      name: entry.name || '',
      description: entry.description || '',
      enabled: entry.enabled
    })
    setEntryFormError('')
    setShowEntryForm(true)
  }

  const handleToggleEntry = async (entry) => {
    const newEnabledState = !entry.enabled
    
    // Optimistic update - update UI immediately
    setPoolEntries(prev => prev.map(e => 
      e._id === entry._id ? { ...e, enabled: newEnabledState } : e
    ))
    
    // Also update allPoolEntries for search functionality
    setAllPoolEntries(prev => ({
      ...prev,
      [selectedPool._id]: prev[selectedPool._id]?.map(e => 
        e._id === entry._id ? { ...e, enabled: newEnabledState } : e
      ) || []
    }))
    
    try {
      await bssidPoolAPI.updateEntry(entry._id, { enabled: newEnabledState })
      addToast(`Entry ${newEnabledState ? 'enabled' : 'disabled'} successfully`, 'success')
    } catch (error) {
      // Rollback on error
      setPoolEntries(prev => prev.map(e => 
        e._id === entry._id ? { ...e, enabled: entry.enabled } : e
      ))
      setAllPoolEntries(prev => ({
        ...prev,
        [selectedPool._id]: prev[selectedPool._id]?.map(e => 
          e._id === entry._id ? { ...e, enabled: entry.enabled } : e
        ) || []
      }))
      addToast('Failed to update entry', 'error')
    }
  }

  const handleDeleteEntry = (entry) => {
    setDeleteConfirmation({
      isOpen: true,
      type: 'entry',
      id: entry._id,
      name: entry.name || entry.bssid
    })
  }

  const executeDeleteEntry = async () => {
    const entryToDelete = deleteConfirmation.id
    
    try {
      await bssidPoolAPI.deleteEntry(entryToDelete)
      
      // Remove entry from state instead of full refresh
      setPoolEntries(prev => prev.filter(e => e._id !== entryToDelete))
      
      // Update allPoolEntries for search functionality
      setAllPoolEntries(prev => ({
        ...prev,
        [selectedPool._id]: prev[selectedPool._id]?.filter(e => e._id !== entryToDelete) || []
      }))
      
      // Update pool entry count
      setPools(prev => prev.map(p => 
        p._id === selectedPool._id 
          ? { ...p, entryCount: (p.entryCount || 0) - 1 }
          : p
      ))
      
      addToast('Entry deleted successfully', 'success')
    } catch (error) {
      addToast('Failed to delete entry', 'error')
    }
    setDeleteConfirmation({ isOpen: false, type: null, id: null, name: '' })
  }

  const handleClearPoolEntries = () => {
    setDeleteConfirmation({
      isOpen: true,
      type: 'all-entries',
      id: selectedPool._id,
      name: `${poolEntries.length} entries from ${selectedPool.name}`
    })
  }

  const executeClearPoolEntries = async () => {
    try {
      await bssidPoolAPI.clearPoolEntries(deleteConfirmation.id)
      
      // Clear entries in state instead of full refresh
      setPoolEntries([])
      
      // Update allPoolEntries
      setAllPoolEntries(prev => ({
        ...prev,
        [deleteConfirmation.id]: []
      }))
      
      // Update pool entry count
      setPools(prev => prev.map(pool =>
        pool._id === deleteConfirmation.id
          ? { ...pool, entryCount: 0 }
          : pool
      ))
      
      addToast('All entries cleared successfully', 'success')
    } catch (error) {
      addToast('Failed to clear entries', 'error')
    }
    setDeleteConfirmation({ isOpen: false, type: null, id: null, name: '' })
  }

  // Import/Export
  const handleImportCSV = (e) => {
    const file = e.target.files?.[0]
    if (!file || !selectedPool) return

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
          
          if (parts.length >= 1 && parts[0]) {
            entriesToAdd.push({
              bssid: parts[0].toUpperCase(),
              name: parts[1] || '',
              description: parts[2] || '',
              enabled: parts[3]?.toLowerCase() !== 'false'
            })
          }
        }

        if (entriesToAdd.length > 0) {
          const result = await bssidPoolAPI.importEntries(selectedPool._id, entriesToAdd)
          const addedCount = result.data.added || entriesToAdd.length
          
          // Add entries to state instead of full refresh
          const newEntries = result.data.entries || entriesToAdd.map((entry, index) => ({
            ...entry,
            _id: `imported_${Date.now()}_${index}`
          }))
          
          setPoolEntries(prev => [...prev, ...newEntries])
          
          // Update allPoolEntries for search functionality
          setAllPoolEntries(prev => ({
            ...prev,
            [selectedPool._id]: [...(prev[selectedPool._id] || []), ...newEntries]
          }))
          
          // Update pool entry count
          setPools(prev => prev.map(pool =>
            pool._id === selectedPool._id
              ? { ...pool, entryCount: (pool.entryCount || 0) + addedCount }
              : pool
          ))
          
          addToast(`Added ${addedCount} entries`, 'success')
        }
      } catch (error) {
        addToast('Failed to import CSV', 'error')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleExportCSV = async () => {
    try {
      const response = await bssidPoolAPI.exportPools()
      const data = response.data
      
      // Create CSV content
      const headers = ['Pool Name', 'BSSID', 'Entry Name', 'Description', 'Enabled']
      const rows = []
      
      data.pools?.forEach(pool => {
        pool.entries?.forEach(entry => {
          rows.push([
            pool.name,
            entry.bssid,
            entry.name || '',
            entry.description || '',
            entry.enabled ? 'Yes' : 'No'
          ])
        })
      })
      
      const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\n')
      const blob = new Blob([csv], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `bssid_pools_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      addToast('Failed to export', 'error')
    }
  }

  // Filter pools - also search by BSSIDs in the pool
  const filteredPools = pools.filter(pool => {
    if (!searchQuery) return true
    const search = searchQuery.toLowerCase()
    
    // Check pool name and description
    if (pool.name?.toLowerCase().includes(search) ||
        pool.description?.toLowerCase().includes(search)) {
      return true
    }
    
    // Check if any BSSID in this pool matches the search
    const poolEntries = allPoolEntries[pool._id] || []
    return poolEntries.some(entry => 
      entry.bssid?.toLowerCase().includes(search) ||
      entry.name?.toLowerCase().includes(search) ||
      entry.description?.toLowerCase().includes(search)
    )
  })

  // Filter entries
  const filteredEntries = poolEntries.filter(entry => {
    if (!searchQuery) return true
    const search = searchQuery.toLowerCase()
    return (
      entry.bssid?.toLowerCase().includes(search) ||
      entry.name?.toLowerCase().includes(search) ||
      entry.description?.toLowerCase().includes(search)
    )
  })

  // Check BSSID status for search indicator
  const getBSSIDStatus = (bssid) => {
    // BSSID format validation (AA:BB:CC:DD:EE:FF or AA-BB-CC-DD-EE-FF)
    const bssidRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/
    if (!bssidRegex.test(bssid)) return null
    
    // Normalize BSSID to check (convert to uppercase with colons)
    const normalizedBSSID = bssid.toUpperCase().replace(/-/g, ':')
    
    // Check if BSSID exists in any pool
    for (const poolId in allPoolEntries) {
      const entries = allPoolEntries[poolId] || []
      const found = entries.some(entry => 
        entry.bssid?.toUpperCase().replace(/-/g, ':') === normalizedBSSID
      )
      if (found) {
        // Find the pool to check if it's enabled
        const pool = pools.find(p => p._id === poolId)
        const poolEntry = entries.find(entry => 
          entry.bssid?.toUpperCase().replace(/-/g, ':') === normalizedBSSID
        )
        
        // Return status based on pool and entry enabled state
        if (pool?.enabled && poolEntry?.enabled) {
          return 'whitelisted'
        } else {
          return 'disabled'
        }
      }
    }
    
    // Not found in any pool
    return 'not_listed'
  }

  const searchBSSIDStatus = getBSSIDStatus(searchQuery)

  // Sort filtered pools
  const sortedPools = [...filteredPools].sort((a, b) => {
    if (poolSortBy === 'date') {
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    }
    if (poolSortBy === 'enabled') {
      // Enabled first (true = 1, false = 0), then by name
      if (a.enabled !== b.enabled) {
        return b.enabled - a.enabled
      }
      return a.name.localeCompare(b.name)
    }
    // Default: sort by name
    return a.name.localeCompare(b.name)
  })

  // Sort filtered entries
  const sortedEntries = [...filteredEntries].sort((a, b) => {
    if (entrySortBy === 'date') {
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    }
    if (entrySortBy === 'enabled') {
      // Enabled first (true = 1, false = 0), then by name
      if (a.enabled !== b.enabled) {
        return b.enabled - a.enabled
      }
      return (a.name || a.bssid).localeCompare(b.name || b.bssid)
    }
    // Default: sort by name
    return (a.name || a.bssid).localeCompare(b.name || b.bssid)
  })

  // Toggle switch component
  const ToggleSwitch = ({ enabled, onChange, disabled = false, colorClass = 'bg-blue-600' }) => (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
        enabled ? colorClass : 'bg-gray-300'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-4 w-4 flex-shrink-0 transform rounded-full bg-white transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )

  // Count totals
  const totalEntries = pools.reduce((sum, pool) => sum + (pool.entryCount || 0), 0)
  const enabledPools = pools.filter(p => p.enabled).length

  return (
    <div className="space-y-6">
      {/* Read-Only Banner */}
      {!canWrite && !loading && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
          <Lock className="h-5 w-5 text-amber-600 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-medium">View Only Mode</p>
            <p className="text-sm text-amber-700 hidden md:block">You can view BSSID pools, but need permission to make changes.</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRequestPermission}
            disabled={requestingPermission}
          >
            {requestingPermission ? <LoadingSpinner className="h-3 w-3 mr-1" color="text-current" /> : <Lock className="h-3 w-3 mr-1" />}
            Request Access
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">BSSID Pool Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage WiFi access point pools for location-based validation
          </p>
        </div>
        <Button variant="outline" onClick={loadPools} disabled={loading} className="hidden md:flex gap-2">
          {loading && <LoadingSpinner className="h-4 w-4" color="text-gray-500" />}
          Refresh
        </Button>
      </div>

      {/* Settings Card */}
      <Card className={!settingsCanWrite ? 'opacity-90' : ''}>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings className="h-5 w-5" />
            BSSID Validation Settings
          </CardTitle>
          <CardDescription>
            Configure how WiFi access points are validated during submissions
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Main Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-3">
              {settings.bssidWhitelistingEnabled ? (
                <Check className="h-5 w-5 text-green-600" />
              ) : (
                <AlertCircle className="h-5 w-5 text-gray-400" />
              )}
              <div>
                <p className="font-medium">BSSID Whitelisting</p>
                <p className="text-sm text-gray-500">
                  {settings.bssidWhitelistingEnabled 
                    ? 'Submissions are validated against BSSID pools' 
                    : 'All WiFi access points are accepted without validation'}
                </p>
              </div>
            </div>
            <ToggleSwitch
              enabled={settings.bssidWhitelistingEnabled}
              onChange={() => handleToggleSetting('bssidWhitelistingEnabled', !settings.bssidWhitelistingEnabled)}
              disabled={savingSettings || !settingsCanWrite}
            />
          </div>

          {/* Sub Toggle - Only visible when BSSID whitelisting is enabled */}
          {settings.bssidWhitelistingEnabled && (
            <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-100">
              <div className="flex items-center gap-3">
                <Network className="h-5 w-5 text-green-600" />
                <div>
                  <p className="font-medium">Allow All BSSIDs</p>
                  <p className="text-sm text-gray-500">
                    {settings.allowAllBSSIDs 
                      ? 'All access points are allowed. Tracking only, no blocking' 
                      : 'Only BSSIDs in enabled pools can submit'}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                enabled={settings.allowAllBSSIDs}
                onChange={() => handleToggleSetting('allowAllBSSIDs', !settings.allowAllBSSIDs)}
                disabled={savingSettings || !settingsCanWrite}
                colorClass="bg-green-600"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50">
                <MapPin className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Total Pools</p>
                <p className="text-xl font-bold">{pools.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50">
                <Check className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Enabled Pools</p>
                <p className="text-xl font-bold">{enabledPools}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                <Router className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Total BSSIDs</p>
                <p className="text-xl font-bold">{totalEntries}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
                <Wifi className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Status</p>
                <p className="text-sm font-medium">
                  {settings.bssidWhitelistingEnabled 
                    ? (settings.allowAllBSSIDs ? 'Tracking' : 'Enforcing')
                    : 'Disabled'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions Row */}
      <div className="flex items-center gap-2 flex-wrap">
        {canWrite ? (
          <>
            <Button onClick={() => { setEditingPool(null); setPoolFormData({ name: '', description: '', enabled: true }); setPoolFormError(''); setShowPoolForm(true); }}>
              <FolderPlus className="h-4 w-4" />
              Create Pool
            </Button>
            <Button variant="outline" onClick={handleExportCSV} disabled={pools.length === 0} className="hidden md:flex">
              <Download className="h-4 w-4" />
              Export All
            </Button>
          </>
        ) : (
          <div className="flex items-center gap-2 px-4 py-2 bg-yellow-50 text-yellow-800 rounded-lg border border-yellow-200">
            <Lock className="h-4 w-4" />
            <span className="text-sm">Read-only access</span>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="relative">
        {searchBSSIDStatus === 'whitelisted' ? (
          <Check className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-green-600" />
        ) : searchBSSIDStatus === 'disabled' ? (
          <X className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-red-600" />
        ) : searchBSSIDStatus === 'not_listed' ? (
          <X className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-red-600" />
        ) : (
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        )}
        <Input
          placeholder="Search pools or BSSIDs..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Main Content - Two Column Layout */}
      <div 
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        onClick={(e) => {
          // Deselect pool/entry when clicking on empty space
          if (e.target === e.currentTarget) {
            setSelectedPool(null)
            setPoolEntries([])
            setSelectedEntry(null)
          }
        }}
      >
        {/* Pools List */}
        <Card>
          <CardHeader className="pb-3 border-b">
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1">
                <CardTitle className="text-lg">WiFi Pools</CardTitle>
                <CardDescription>
                  Select a pool to manage its BSSID entries
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <LoadingSpinner />
              </div>
            ) : filteredPools.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <MapPin className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p className="font-medium">{searchQuery ? 'No pools match your search' : 'No pools created yet'}</p>
                {canWrite && !searchQuery && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-4"
                    onClick={() => { setEditingPool(null); setPoolFormData({ name: '', description: '', enabled: true }); setPoolFormError(''); setShowPoolForm(true); }}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Create First Pool
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2">
                {filteredPools.map(pool => (
                  <div
                    key={pool._id}
                    className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all duration-200 group ${
                      selectedPool?._id === pool._id
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleSelectPool(pool)
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setContextMenu({
                        isOpen: true,
                        x: e.clientX,
                        y: e.clientY,
                        type: 'pool',
                        item: pool
                      })
                    }}
                  >
                    <div className={`flex-shrink-0 w-11 h-11 rounded-lg flex items-center justify-center font-bold text-sm transition-all ${
                      selectedPool?._id === pool._id
                        ? 'bg-indigo-500 text-white'
                        : pool.enabled 
                          ? 'bg-gradient-to-br from-green-100 to-emerald-100 text-green-700' 
                          : 'bg-gray-200 text-gray-600'
                    }`}>
                      {pool.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className={`font-semibold truncate ${
                        selectedPool?._id === pool._id ? 'text-indigo-900' : 'text-gray-900'
                      }`}>{pool.name}</h4>
                      {pool.description && (
                        <p className={`text-sm mt-1 truncate ${
                          selectedPool?._id === pool._id ? 'text-indigo-700' : 'text-gray-600'
                        }`}>{pool.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {canWrite ? (
                        <ToggleSwitch
                          enabled={pool.enabled}
                          onChange={() => handleTogglePool(pool)}
                          colorClass="bg-green-600"
                        />
                      ) : (
                        <Badge variant={pool.enabled ? 'success' : 'default'}>
                          {pool.enabled ? 'Enabled' : 'Disabled'}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pool Entries */}
        <Card>
          <CardHeader className="pb-3 border-b">
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1">
                <CardTitle className="text-lg">{selectedPool ? selectedPool.name : 'BSSID Entries'}</CardTitle>
                <CardDescription>
                  {selectedPool ? `${sortedEntries.length} access point${sortedEntries.length !== 1 ? 's' : ''}` : 'Select a pool to view entries'}
                </CardDescription>
              </div>
              {selectedPool && canWrite && (
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleImportCSV}
                    ref={fileInputRef}
                    className="hidden"
                  />
                  <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-4 w-4" />
                  </Button>
                  <Button size="sm" onClick={() => { setEditingEntry(null); setEntryFormData({ bssid: '', name: '', description: '', enabled: true }); setEntryFormError(''); setShowEntryForm(true); }}>
                    <Plus className="h-4 w-4" />
                    Add BSSID
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent onClick={(e) => { if (!selectedPool && e.target === e.currentTarget) setSelectedPool(null); }}>
            {!selectedPool ? (
              <div className="text-center py-12 text-gray-500">
                <Wifi className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p className="font-medium">Select a pool to view its entries</p>
              </div>
            ) : loadingEntries ? (
              <div className="flex justify-center py-8">
                <LoadingSpinner />
              </div>
            ) : sortedEntries.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Wifi className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p className="font-medium">{searchQuery ? 'No entries match your search' : 'No BSSIDs in this pool'}</p>
                {canWrite && !searchQuery && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-4"
                    onClick={() => { setEditingEntry(null); setEntryFormData({ bssid: '', name: '', description: '', enabled: true }); setEntryFormError(''); setShowEntryForm(true); }}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add First BSSID
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2">
                {filteredEntries.map(entry => (
                  <div
                    key={entry._id}
                    className={`flex items-center justify-between gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all duration-200 group ${
                      selectedEntry?._id === entry._id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedEntry(entry)
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setContextMenu({
                        isOpen: true,
                        x: e.clientX,
                        y: e.clientY,
                        type: 'entry',
                        item: entry
                      })
                    }}
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className={`flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center font-semibold transition-all ${
                        entry.enabled 
                          ? 'bg-indigo-100 text-indigo-700' 
                          : 'bg-gray-100 text-gray-400'
                      }`}>
                        <Router className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <code className="text-sm font-bold font-mono block truncate text-gray-900">
                          {entry.bssid}
                        </code>
                        <div className="mt-1 flex items-center gap-2 min-w-0 text-sm">
                          {entry.name && (
                            <span className="font-medium truncate text-gray-700">{entry.name}</span>
                          )}
                          {entry.description && (
                            <>
                              {entry.name && <span className="text-gray-300">•</span>}
                              <span className="truncate text-gray-500">{entry.description}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
                      {canWrite ? (
                        <ToggleSwitch
                          enabled={entry.enabled}
                          onChange={() => handleToggleEntry(entry)}
                          colorClass="bg-green-600"
                        />
                      ) : (
                        <Badge variant={entry.enabled ? 'success' : 'default'}>
                          {entry.enabled ? 'Enabled' : 'Disabled'}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Context Menu */}
      {contextMenu.isOpen && (
        <div
          className="fixed z-50 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[180px]"
          style={{
            top: `${contextMenu.y}px`,
            left: `${contextMenu.x}px`
          }}
          onClick={() => setContextMenu({ ...contextMenu, isOpen: false })}
        >
          <button
            className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
            onClick={() => {
              if (contextMenu.type === 'pool') {
                handleEditPool(contextMenu.item)
              } else {
                handleEditEntry(contextMenu.item)
              }
              setContextMenu({ ...contextMenu, isOpen: false })
            }}
          >
            <Pencil className="h-4 w-4" />
            Edit
          </button>
          
          {/* Sort submenu */}
          <div className="border-t border-gray-200 py-1">
            <div className="px-4 py-2 text-xs font-medium text-gray-500 uppercase">Sort by</div>
            <button
              className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 flex items-center gap-2 ${
                (contextMenu.type === 'pool' ? poolSortBy : entrySortBy) === 'name' ? 'text-indigo-600 bg-indigo-50' : 'text-gray-700'
              }`}
              onClick={() => {
                if (contextMenu.type === 'pool') {
                  setPoolSortBy('name')
                } else {
                  setEntrySortBy('name')
                }
                setContextMenu({ ...contextMenu, isOpen: false })
              }}
            >
              <Check className="h-4 w-4" />
              Name
            </button>
            <button
              className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 flex items-center gap-2 ${
                (contextMenu.type === 'pool' ? poolSortBy : entrySortBy) === 'date' ? 'text-indigo-600 bg-indigo-50' : 'text-gray-700'
              }`}
              onClick={() => {
                if (contextMenu.type === 'pool') {
                  setPoolSortBy('date')
                } else {
                  setEntrySortBy('date')
                }
                setContextMenu({ ...contextMenu, isOpen: false })
              }}
            >
              <Check className="h-4 w-4" />
              Date
            </button>
            <button
              className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 flex items-center gap-2 ${
                (contextMenu.type === 'pool' ? poolSortBy : entrySortBy) === 'enabled' ? 'text-indigo-600 bg-indigo-50' : 'text-gray-700'
              }`}
              onClick={() => {
                if (contextMenu.type === 'pool') {
                  setPoolSortBy('enabled')
                } else {
                  setEntrySortBy('enabled')
                }
                setContextMenu({ ...contextMenu, isOpen: false })
              }}
            >
              <Check className="h-4 w-4" />
              Enabled First
            </button>
          </div>
          
          <button
            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 border-t border-gray-200"
            onClick={() => {
              if (contextMenu.type === 'pool') {
                handleDeletePool(contextMenu.item)
              } else {
                handleDeleteEntry(contextMenu.item)
              }
              setContextMenu({ ...contextMenu, isOpen: false })
            }}
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      )}

      {/* Close context menu on click outside */}
      {contextMenu.isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setContextMenu({ ...contextMenu, isOpen: false })}
        />
      )}

      {/* Pool Form Dialog */}
      <Dialog open={showPoolForm} onClose={() => { setShowPoolForm(false); setEditingPool(null); setPoolFormError(''); }}>
        <DialogHeader>
          <DialogTitle>{editingPool ? 'Edit Pool' : 'Create New Pool'}</DialogTitle>
          <DialogDescription>
            {editingPool ? 'Update the pool details' : 'Create a new location pool for BSSID management'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={editingPool ? handleUpdatePool : handleCreatePool}>
          <div className="space-y-4 py-4">
            {/* Error Message */}
            {poolFormError && (
              <div className="flex items-center gap-2 p-3 bg-red-50 text-red-800 rounded-lg border border-red-200">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <p className="text-sm">{poolFormError}</p>
              </div>
            )}
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Pool Name *</label>
              <Input
                value={poolFormData.name}
                onChange={(e) => setPoolFormData({ ...poolFormData, name: e.target.value })}
                placeholder="e.g., Main Building, Lab 1, Exam Hall A"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <Input
                value={poolFormData.description}
                onChange={(e) => setPoolFormData({ ...poolFormData, description: e.target.value })}
                placeholder="Optional description for this pool"
              />
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div>
                <p className="font-medium text-sm">Enabled</p>
                <p className="text-xs text-gray-500">Allow submissions from this pool's BSSIDs</p>
              </div>
              <ToggleSwitch
                enabled={poolFormData.enabled}
                onChange={() => setPoolFormData({ ...poolFormData, enabled: !poolFormData.enabled })}
                colorClass="bg-green-600"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setShowPoolForm(false); setEditingPool(null); setPoolFormError(''); }}>
              Cancel
            </Button>
            <Button type="submit">
              {editingPool ? 'Update Pool' : 'Create Pool'}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Entry Form Dialog */}
      <Dialog open={showEntryForm} onClose={() => { setShowEntryForm(false); setEditingEntry(null); setEntryFormError(''); }}>
        <DialogHeader>
          <DialogTitle>{editingEntry ? 'Edit BSSID Entry' : 'Add BSSID Entry'}</DialogTitle>
          <DialogDescription>
            {editingEntry ? 'Update the BSSID entry details' : `Add a new access point to ${selectedPool?.name}`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={editingEntry ? handleUpdateEntry : handleAddEntry}>
          <div className="space-y-4 py-4">
            {/* Error Message */}
            {entryFormError && (
              <div className="flex items-center gap-2 p-3 bg-red-50 text-red-800 rounded-lg border border-red-200">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <p className="text-sm">{entryFormError}</p>
              </div>
            )}
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">BSSID (MAC Address) *</label>
              <Input
                value={entryFormData.bssid}
                onChange={(e) => setEntryFormData({ ...entryFormData, bssid: e.target.value.toUpperCase() })}
                placeholder="e.g., AA:BB:CC:DD:EE:FF"
                pattern="^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$"
                required
              />
              <p className="text-xs text-gray-500 mt-1">Format: AA:BB:CC:DD:EE:FF or AA-BB-CC-DD-EE-FF</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <Input
                value={entryFormData.name}
                onChange={(e) => setEntryFormData({ ...entryFormData, name: e.target.value })}
                placeholder="e.g., Router 1, AP Floor 2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <Input
                value={entryFormData.description}
                onChange={(e) => setEntryFormData({ ...entryFormData, description: e.target.value })}
                placeholder="Optional description"
              />
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div>
                <p className="font-medium text-sm">Enabled</p>
                <p className="text-xs text-gray-500">Allow submissions from this access point</p>
              </div>
              <ToggleSwitch
                enabled={entryFormData.enabled}
                onChange={() => setEntryFormData({ ...entryFormData, enabled: !entryFormData.enabled })}
                colorClass="bg-green-600"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setShowEntryForm(false); setEditingEntry(null); setEntryFormError(''); }}>
              Cancel
            </Button>
            <Button type="submit">
              {editingEntry ? 'Update Entry' : 'Add Entry'}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog 
        open={deleteConfirmation.isOpen} 
        onClose={() => setDeleteConfirmation({ isOpen: false, type: null, id: null, name: '' })}
      >
        <DialogHeader>
          <DialogTitle className="text-red-600">Confirm Delete</DialogTitle>
          <DialogDescription>
            {deleteConfirmation.type === 'pool' && (
              <>Are you sure you want to delete the pool "{deleteConfirmation.name}"? All entries in this pool will also be deleted.</>
            )}
            {deleteConfirmation.type === 'entry' && (
              <>Are you sure you want to delete "{deleteConfirmation.name}"?</>
            )}
            {deleteConfirmation.type === 'all-pools' && (
              <>Are you sure you want to delete all {deleteConfirmation.name}? This action cannot be undone.</>
            )}
            {deleteConfirmation.type === 'all-entries' && (
              <>Are you sure you want to clear {deleteConfirmation.name}? This action cannot be undone.</>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button 
            variant="outline" 
            onClick={() => setDeleteConfirmation({ isOpen: false, type: null, id: null, name: '' })}
          >
            Cancel
          </Button>
          <Button 
            variant="destructive"
            onClick={() => {
              if (deleteConfirmation.type === 'pool') executeDeletePool()
              else if (deleteConfirmation.type === 'entry') executeDeleteEntry()
              else if (deleteConfirmation.type === 'all-pools') executeClearAllPools()
              else if (deleteConfirmation.type === 'all-entries') executeClearPoolEntries()
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </Dialog>

      {/* CSV Import Format Guide - Collapsible */}
      <Card>
        <CardHeader>
          <button 
            onClick={() => setShowCSVFormat(!showCSVFormat)}
            className="flex items-center justify-between w-full hover:opacity-80 transition-opacity"
          >
            <CardTitle className="text-lg flex items-center gap-2">
              <Upload className="h-5 w-5 text-blue-600" />
              CSV Import Format
            </CardTitle>
            <ChevronDown className={`h-5 w-5 text-gray-600 transition-transform ${showCSVFormat ? 'rotate-180' : ''}`} />
          </button>
          <CardDescription>
            Click to view the CSV format for importing BSSID entries to a pool
          </CardDescription>
        </CardHeader>
        
        {showCSVFormat && (
          <CardContent className="space-y-4 border-t border-gray-200 pt-4">
            {/* Format Example */}
            <div>
              <p className="font-medium text-sm text-gray-900 mb-2">CSV Format:</p>
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 overflow-x-auto">
                <pre className="text-xs text-gray-700 font-mono whitespace-pre-wrap break-words">{`bssid,name,description,enabled
AA:BB:CC:DD:EE:FF,Router 1,Ground floor entrance,true
AA:BB:CC:DD:EE:00,Router 2,First floor,true
11:22:33:44:55:66,Lab Router,Lab floor A,true`}</pre>
              </div>
            </div>

            {/* Minimal Example */}
            <div>
              <p className="font-medium text-sm text-gray-900 mb-2">Minimal Example (BSSID only):</p>
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 overflow-x-auto">
                <pre className="text-xs text-gray-700 font-mono whitespace-pre-wrap break-words">{`bssid,name,description,enabled
AA:BB:CC:DD:EE:FF
11:22:33:44:55:66
CC:DD:EE:FF:00:11`}</pre>
              </div>
            </div>
            
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-800">
                <strong>Format Notes:</strong>
              </p>
              <ul className="text-sm text-blue-800 list-disc list-inside mt-2 space-y-1">
                <li>Header row must be: bssid,name,description,enabled</li>
                <li>BSSID format: AA:BB:CC:DD:EE:FF or AA-BB-CC-DD-EE-FF</li>
                <li>BSSID is required; name, description, and enabled are optional</li>
                <li>For enabled field: true/false (defaults to true if empty)</li>
                <li>Duplicate BSSIDs within the same pool will be ignored</li>
                <li>Note: You must select a pool first before uploading</li>
              </ul>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  )
}
