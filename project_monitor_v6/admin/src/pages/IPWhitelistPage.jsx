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
  Eye,
  Ban,
  ShieldX,
  ChevronDown
} from 'lucide-react'
import { ipWhitelistAPI, ipBlacklistAPI, settingsAPI, permissionRequestsAPI } from '../lib/api'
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

export default function IPWhitelistPage() {
  const { user } = useAuth()
  // Whitelist state
  const [entries, setEntries] = useState([])
  // Blacklist state
  const [blacklistEntries, setBlacklistEntries] = useState([])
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
    ipBlacklistingEnabled: false,
    allowAllIPs: true
  })
  const [settingsCanWrite, setSettingsCanWrite] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [editingEntry, setEditingEntry] = useState(null) // For editing existing entries
  const [canWrite, setCanWrite] = useState(false)
  const [requestingPermission, setRequestingPermission] = useState(false)
  const fileInputRef = useRef(null)
  const blacklistFileInputRef = useRef(null)
  const { addToast } = useToast()

  // Blacklist specific state
  const [blacklistSearchQuery, setBlacklistSearchQuery] = useState('')
  const [blacklistSortBy, setBlacklistSortBy] = useState('createdAt')
  const [blacklistFilter, setBlacklistFilter] = useState('all')
  const [showBlacklistAddForm, setShowBlacklistAddForm] = useState(false)
  const [blacklistAddType, setBlacklistAddType] = useState('single')
  const [blacklistFormData, setBlacklistFormData] = useState({ 
    ip: '', 
    startIP: '', 
    endIP: '', 
    description: ''
  })
  const [editingBlacklistEntry, setEditingBlacklistEntry] = useState(null)
  
  // Delete confirmation dialog state
  const [deleteConfirmation, setDeleteConfirmation] = useState({
    isOpen: false,
    type: null, // 'whitelist', 'blacklist', 'all-whitelist', 'all-blacklist'
    entryId: null,
    entryInfo: null
  })
  
  // CSV Import format dropdown state
  const [showCSVFormat, setShowCSVFormat] = useState(false)

  useEffect(() => {
    loadData()
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.getSettings()
      setSettings({
        ipWhitelistingEnabled: response.data.ipWhitelistingEnabled || false,
        ipBlacklistingEnabled: response.data.ipBlacklistingEnabled || false,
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
      const [whitelistResponse, blacklistResponse] = await Promise.all([
        ipWhitelistAPI.getEntries(),
        ipBlacklistAPI.getEntries()
      ])
      setEntries(whitelistResponse.data.entries || [])
      setBlacklistEntries(blacklistResponse.data.entries || [])
      setCanWrite(whitelistResponse.data.canWrite || false)
    } catch (error) {
      addToast('Failed to load IP lists', 'error')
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
      
      const response = await ipWhitelistAPI.addEntry(data)
      const newEntry = response.data.entry || { ...data, _id: Date.now().toString(), enabled: true }
      
      // Add to state instead of reloading
      setEntries(prev => [...prev, newEntry])
      
      addToast('IP whitelist entry added', 'success')
      setFormData({ ip: '', startIP: '', endIP: '', description: '', allowAllRange: false })
      setShowAddForm(false)
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add entry', 'error')
    }
  }

  const handleToggleEntry = async (id, currentEnabled) => {
    // Optimistic update
    setEntries(prev => prev.map(entry => 
      entry._id === id ? { ...entry, enabled: !currentEnabled } : entry
    ))
    
    try {
      await ipWhitelistAPI.updateEntry(id, { enabled: !currentEnabled })
      addToast('Entry updated', 'success')
    } catch (error) {
      // Rollback on error
      setEntries(prev => prev.map(entry => 
        entry._id === id ? { ...entry, enabled: currentEnabled } : entry
      ))
      addToast('Failed to update entry', 'error')
    }
  }

  const handleDeleteEntry = async (id) => {
    const entry = entries.find(e => e._id === id)
    setDeleteConfirmation({
      isOpen: true,
      type: 'whitelist',
      entryId: id,
      entryInfo: entry ? `${entry.type === 'single' ? entry.ip : entry.startIP + ' to ' + entry.endIP}` : ''
    })
  }

  const executeDeleteEntry = async (id) => {
    try {
      await ipWhitelistAPI.deleteEntry(id)
      
      // Remove from state instead of reloading
      setEntries(prev => prev.filter(entry => entry._id !== id))
      
      addToast('Entry deleted', 'success')
    } catch (error) {
      addToast('Failed to delete entry', 'error')
    }
    setDeleteConfirmation({ isOpen: false, type: null, entryId: null, entryInfo: null })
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
      
      const response = await ipWhitelistAPI.updateEntry(editingEntry._id, data)
      const updatedEntry = response.data.entry || { ...editingEntry, ...data }
      
      // Update in state instead of reloading
      setEntries(prev => prev.map(entry => 
        entry._id === editingEntry._id ? updatedEntry : entry
      ))
      
      addToast('IP whitelist entry updated', 'success')
      setFormData({ ip: '', startIP: '', endIP: '', description: '', allowAllRange: false })
      setShowAddForm(false)
      setEditingEntry(null)
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to update entry', 'error')
    }
  }

  const handleClearAll = async () => {
    setDeleteConfirmation({
      isOpen: true,
      type: 'all-whitelist',
      entryId: null,
      entryInfo: `${entries.length} entries`
    })
  }

  const executeClearAll = async () => {
    try {
      await ipWhitelistAPI.clearAll()
      
      // Clear state instead of reloading
      setEntries([])
      
      addToast('All entries cleared', 'success')
    } catch (error) {
      addToast('Failed to clear entries', 'error')
    }
    setDeleteConfirmation({ isOpen: false, type: null, entryId: null, entryInfo: null })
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
          const addedEntries = result.data.entries || entriesToAdd.map((entry, index) => ({
            ...entry,
            _id: `imported_${Date.now()}_${index}`,
            enabled: true
          }))
          
          // Add imported entries to state instead of reloading
          setEntries(prev => [...prev, ...addedEntries])
          
          addToast(`Added ${result.data.added.length} entries, skipped ${result.data.skipped.length}`, 'success')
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

  // ============ BLACKLIST HANDLERS ============
  
  const handleAddBlacklistEntry = async (e) => {
    e.preventDefault()
    try {
      let data = {
        description: blacklistFormData.description
      }
      
      if (blacklistAddType === 'single') {
        data.type = 'single'
        data.ip = blacklistFormData.ip
      } else {
        data.type = 'range'
        data.startIP = blacklistFormData.startIP
        data.endIP = blacklistFormData.endIP
      }
      
      const response = await ipBlacklistAPI.addEntry(data)
      const newEntry = response.data.entry || { ...data, _id: Date.now().toString(), enabled: true }
      
      // Add to state instead of reloading
      setBlacklistEntries(prev => [...prev, newEntry])
      
      addToast('IP blacklist entry added', 'success')
      setBlacklistFormData({ ip: '', startIP: '', endIP: '', description: '' })
      setShowBlacklistAddForm(false)
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add blacklist entry', 'error')
    }
  }

  const handleToggleBlacklistEntry = async (id, currentEnabled) => {
    // Optimistic update
    setBlacklistEntries(prev => prev.map(entry => 
      entry._id === id ? { ...entry, enabled: !currentEnabled } : entry
    ))
    
    try {
      await ipBlacklistAPI.updateEntry(id, { enabled: !currentEnabled })
      addToast('Blacklist entry updated', 'success')
    } catch (error) {
      // Rollback on error
      setBlacklistEntries(prev => prev.map(entry => 
        entry._id === id ? { ...entry, enabled: currentEnabled } : entry
      ))
      addToast('Failed to update entry', 'error')
    }
  }

  const handleDeleteBlacklistEntry = async (id) => {
    const entry = blacklistEntries.find(e => e._id === id)
    setDeleteConfirmation({
      isOpen: true,
      type: 'blacklist',
      entryId: id,
      entryInfo: entry ? `${entry.type === 'single' ? entry.ip : entry.startIP + ' to ' + entry.endIP}` : ''
    })
  }

  const executeDeleteBlacklistEntry = async (id) => {
    try {
      await ipBlacklistAPI.deleteEntry(id)
      
      // Remove from state instead of reloading
      setBlacklistEntries(prev => prev.filter(entry => entry._id !== id))
      
      addToast('Entry deleted', 'success')
    } catch (error) {
      addToast('Failed to delete entry', 'error')
    }
    setDeleteConfirmation({ isOpen: false, type: null, entryId: null, entryInfo: null })
  }

  const handleEditBlacklistEntry = (entry) => {
    setEditingBlacklistEntry(entry)
    setBlacklistAddType(entry.type)
    setBlacklistFormData({
      ip: entry.ip || '',
      startIP: entry.startIP || '',
      endIP: entry.endIP || '',
      description: entry.description || ''
    })
    setShowBlacklistAddForm(true)
  }

  const handleUpdateBlacklistEntry = async (e) => {
    e.preventDefault()
    try {
      let data = {
        description: blacklistFormData.description
      }
      
      if (blacklistAddType === 'single') {
        data.type = 'single'
        data.ip = blacklistFormData.ip
      } else {
        data.type = 'range'
        data.startIP = blacklistFormData.startIP
        data.endIP = blacklistFormData.endIP
      }
      
      const response = await ipBlacklistAPI.updateEntry(editingBlacklistEntry._id, data)
      const updatedEntry = response.data.entry || { ...editingBlacklistEntry, ...data }
      
      // Update in state instead of reloading
      setBlacklistEntries(prev => prev.map(entry => 
        entry._id === editingBlacklistEntry._id ? updatedEntry : entry
      ))
      
      addToast('IP blacklist entry updated', 'success')
      setBlacklistFormData({ ip: '', startIP: '', endIP: '', description: '' })
      setShowBlacklistAddForm(false)
      setEditingBlacklistEntry(null)
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to update entry', 'error')
    }
  }

  const handleClearAllBlacklist = async () => {
    setDeleteConfirmation({
      isOpen: true,
      type: 'all-blacklist',
      entryId: null,
      entryInfo: `${blacklistEntries.length} entries`
    })
  }

  const executeClearAllBlacklist = async () => {
    try {
      await ipBlacklistAPI.clearAll()
      
      // Clear state instead of reloading
      setBlacklistEntries([])
      
      addToast('All blacklist entries cleared', 'success')
    } catch (error) {
      addToast('Failed to clear blacklist entries', 'error')
    }
    setDeleteConfirmation({ isOpen: false, type: null, entryId: null, entryInfo: null })
  }

  const handleImportBlacklistCSV = (e) => {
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
            const ipPart = parts[0]
            const platform = parts[1] || 'both'
            const description = parts[2] || ''
            
            if (ipPart.includes('-')) {
              const [startIP, endIP] = ipPart.split('-').map(p => p.trim())
              entriesToAdd.push({ type: 'range', startIP, endIP, platform, description })
            } else {
              entriesToAdd.push({ type: 'single', ip: ipPart, platform, description })
            }
          }
        }

        if (entriesToAdd.length > 0) {
          const result = await ipBlacklistAPI.bulkAddEntries(entriesToAdd)
          const addedEntries = result.data.entries || entriesToAdd.map((entry, index) => ({
            ...entry,
            _id: `imported_${Date.now()}_${index}`,
            enabled: true
          }))
          
          // Add imported entries to state instead of reloading
          setBlacklistEntries(prev => [...prev, ...addedEntries])
          
          addToast(`Added ${result.data.added.length} entries, skipped ${result.data.skipped.length}`, 'success')
        }
      } catch (error) {
        addToast('Failed to import CSV', 'error')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleExportBlacklistCSV = () => {
    const headers = ['IP/Range', 'Platform', 'Description', 'Enabled']
    const rows = blacklistEntries.map(entry => [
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
    a.download = `ip_blacklist_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ============ IP CHECK HELPERS ============
  
  // Check if IP is in blacklist
  const isIPBlacklisted = (ip) => {
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
    if (!ipRegex.test(ip)) return false
    
    const ipParts = ip.split('.').map(Number)
    
    for (const entry of blacklistEntries) {
      if (!entry.enabled) continue
      
      if (entry.type === 'single' && entry.ip === ip) {
        return true
      }
      
      if (entry.type === 'range') {
        const startParts = entry.startIP.split('.').map(Number)
        const endParts = entry.endIP.split('.').map(Number)
        
        const ipNum = ipParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        const startNum = startParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        const endNum = endParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        
        if (ipNum >= startNum && ipNum <= endNum) {
          return true
        }
      }
    }
    
    return false
  }

  // Check if IP is in whitelist
  const isIPWhitelisted = (ip) => {
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
    if (!ipRegex.test(ip)) return false
    
    const ipParts = ip.split('.').map(Number)
    
    for (const entry of entries) {
      if (!entry.enabled) continue
      
      if (entry.type === 'single' && entry.ip === ip) {
        return true
      }
      
      if (entry.type === 'range') {
        const startParts = entry.startIP.split('.').map(Number)
        const endParts = entry.endIP.split('.').map(Number)
        
        const ipNum = ipParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        const startNum = startParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        const endNum = endParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        
        if (ipNum >= startNum && ipNum <= endNum) {
          return true
        }
      }
    }
    
    return false
  }

  // Check if an IP is allowed based on current settings (blacklist takes priority)
  const isIPAllowed = (ip) => {
    // Validate IP format
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
    if (!ipRegex.test(ip)) return null // Not a valid IP
    
    // BLACKLIST CHECK FIRST - Blacklist always takes priority
    if (isIPBlacklisted(ip)) return false
    
    // If IP whitelisting is disabled, all IPs are allowed (if not blacklisted)
    if (!settings.ipWhitelistingEnabled) return true
    
    // If allowAllIPs is enabled, all IPs are allowed (if not blacklisted)
    if (settings.allowAllIPs) return true
    
    // Check if IP is in whitelist
    return isIPWhitelisted(ip)
  }

  // Get IP status for display - returns 'blacklisted', 'whitelisted', 'allowed', 'not_listed', or null
  const getIPStatus = (ip) => {
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
    if (!ipRegex.test(ip)) return null
    
    // Only check blacklist if blacklisting is enabled
    const blacklisted = settings.ipBlacklistingEnabled ? isIPBlacklisted(ip) : false
    const whitelisted = isIPWhitelisted(ip)
    
    if (blacklisted) return 'blacklisted'
    if (whitelisted) return 'whitelisted'
    if (!settings.ipWhitelistingEnabled || settings.allowAllIPs) return 'allowed'
    return 'not_listed'
  }
  
  // Get validation status for search queries
  const searchIPValidation = isIPAllowed(searchQuery)
  const searchIPStatus = getIPStatus(searchQuery)
  const blacklistSearchIPStatus = getIPStatus(blacklistSearchQuery)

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

  // Filtered blacklist entries
  const filteredBlacklistEntries = blacklistEntries.filter(entry => {
    // Apply filters first
    if (blacklistFilter === 'single' && entry.type !== 'single') return false
    if (blacklistFilter === 'range' && entry.type !== 'range') return false
    if (blacklistFilter === 'enabled' && !entry.enabled) return false
    if (blacklistFilter === 'disabled' && entry.enabled) return false
    
    if (!blacklistSearchQuery) return true
    const search = blacklistSearchQuery.toLowerCase()
    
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
    if (ipRegex.test(blacklistSearchQuery)) {
      if (entry.type === 'single' && entry.ip === blacklistSearchQuery) {
        return true
      }
      
      if (entry.type === 'range') {
        const ipParts = blacklistSearchQuery.split('.').map(Number)
        const startParts = entry.startIP.split('.').map(Number)
        const endParts = entry.endIP.split('.').map(Number)
        
        const ipNum = ipParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        const startNum = startParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        const endNum = endParts.reduce((acc, part) => (acc << 8) + part, 0) >>> 0
        
        if (ipNum >= startNum && ipNum <= endNum) return true
      }
    }
    
    return false
  }).sort((a, b) => {
    if (blacklistSortBy === 'createdAt') {
      return new Date(b.createdAt) - new Date(a.createdAt)
    }
    if (blacklistSortBy === 'ip') {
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
    if (blacklistSortBy === 'type') {
      return a.type.localeCompare(b.type)
    }
    if (blacklistSortBy === 'description') {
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

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-50">
                <Shield className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Whitelisted IPs/Ranges</p>
                <p className="text-2xl font-bold">{entries.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-red-50">
                <Ban className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Blacklisted IPs/Ranges</p>
                <p className="text-2xl font-bold">{settings.ipBlacklistingEnabled ? blacklistEntries.length : 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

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
                {searchIPStatus === 'blacklisted' ? (
                  <Ban className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-red-600" />
                ) : searchIPStatus === 'whitelisted' || searchIPStatus === 'allowed' ? (
                  <Check className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-green-600" />
                ) : searchIPStatus === 'not_listed' ? (
                  <AlertCircle className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-500" />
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

      {/* Divider */}
      <div className="border-t border-gray-200 my-12" />

      {/* Spacer */}
      <div className="my-8" />

      {/* IP Blacklist Section */}
      <div className="space-y-6">
        {/* Blacklist Header with Toggle - Always visible */}
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-center gap-3">
            {settings.ipBlacklistingEnabled ? (
              <Ban className="h-5 w-5 text-red-600" />
            ) : (
              <AlertCircle className="h-5 w-5 text-gray-400" />
            )}
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                IP Blacklist
              </h2>
              <p className="text-sm text-gray-500">
                {settings.ipBlacklistingEnabled 
                  ? 'Blacklisted IPs are blocked from submitting (takes priority over whitelist)' 
                  : 'Blacklisting is disabled - all entries are inactive'}
              </p>
            </div>
          </div>
          <ToggleSwitch
            enabled={settings.ipBlacklistingEnabled}
            onChange={() => handleToggleSetting('ipBlacklistingEnabled', !settings.ipBlacklistingEnabled)}
            disabled={savingSettings || !settingsCanWrite}
            colorClass="bg-red-600"
          />
        </div>

        {/* Blacklist Content - Only visible when enabled */}
        {settings.ipBlacklistingEnabled && (
          <>
        {/* Blacklist Actions Row */}
        <div className="flex items-center gap-2 flex-wrap">
          {canWrite ? (
            <>
              <Button onClick={() => setShowBlacklistAddForm(true)} variant="destructive">
                <Plus className="h-4 w-4" />
                Add to Blacklist
              </Button>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleImportBlacklistCSV}
                ref={blacklistFileInputRef}
                className="hidden"
              />
              <Button variant="outline" onClick={() => blacklistFileInputRef.current?.click()} className="hidden md:flex">
                <Upload className="h-4 w-4" />
                Import CSV
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2 bg-yellow-50 text-yellow-800 rounded-lg border border-yellow-200">
              <Lock className="h-4 w-4" />
              <span className="text-sm">Read-only access</span>
            </div>
          )}
          <Button variant="outline" onClick={handleExportBlacklistCSV} disabled={blacklistEntries.length === 0} className="hidden md:flex">
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Blacklist Add/Edit Form */}
        {showBlacklistAddForm && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Ban className="h-5 w-5 text-red-500" />
                  {editingBlacklistEntry ? 'Edit Blacklist Entry' : 'Add to Blacklist'}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={editingBlacklistEntry ? handleUpdateBlacklistEntry : handleAddBlacklistEntry} className="space-y-4">
                {/* Type Selection */}
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="blacklistAddType"
                      value="single"
                      checked={blacklistAddType === 'single'}
                      onChange={() => setBlacklistAddType('single')}
                      className="text-red-600"
                    />
                    <span>Single IP</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="blacklistAddType"
                      value="range"
                      checked={blacklistAddType === 'range'}
                      onChange={() => setBlacklistAddType('range')}
                      className="text-red-600"
                    />
                    <span>IP Range</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {blacklistAddType === 'single' ? (
                    <Input
                      placeholder="IP Address (e.g., 192.168.1.100)"
                      value={blacklistFormData.ip}
                      onChange={(e) => setBlacklistFormData({ ...blacklistFormData, ip: e.target.value })}
                      required
                    />
                  ) : (
                    <>
                      <Input
                        placeholder="Start IP (e.g., 192.168.1.1)"
                        value={blacklistFormData.startIP}
                        onChange={(e) => setBlacklistFormData({ ...blacklistFormData, startIP: e.target.value })}
                        required
                      />
                      <Input
                        placeholder="End IP (e.g., 192.168.1.255)"
                        value={blacklistFormData.endIP}
                        onChange={(e) => setBlacklistFormData({ ...blacklistFormData, endIP: e.target.value })}
                        required
                      />
                    </>
                  )}
                  
                  <Input
                    placeholder="Description (optional)"
                    value={blacklistFormData.description}
                    onChange={(e) => setBlacklistFormData({ ...blacklistFormData, description: e.target.value })}
                  />
                </div>
                
                <div className="flex gap-2">
                  <Button type="submit" variant="destructive">
                    {editingBlacklistEntry ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {editingBlacklistEntry ? 'Update Entry' : 'Add to Blacklist'}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => {
                    setShowBlacklistAddForm(false)
                    setEditingBlacklistEntry(null)
                    setBlacklistFormData({ ip: '', startIP: '', endIP: '', description: '' })
                  }}>
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* IP Blacklist Table */}
        <Card>
          <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <CardTitle className="text-lg">Blacklisted IPs</CardTitle>
                <CardDescription>{blacklistEntries.length} entries total</CardDescription>
              </div>
              <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto">
                <div className="relative flex-1 md:w-64">
                  {blacklistSearchIPStatus === 'blacklisted' ? (
                    <Ban className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-red-600" />
                  ) : blacklistSearchIPStatus === 'whitelisted' || blacklistSearchIPStatus === 'allowed' ? (
                    <Check className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-green-600" />
                  ) : blacklistSearchIPStatus === 'not_listed' ? (
                    <AlertCircle className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-500" />
                  ) : (
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  )}
                  <Input
                    placeholder="Search or check IP..."
                    value={blacklistSearchQuery}
                    onChange={(e) => setBlacklistSearchQuery(e.target.value)}
                    className="pl-9 pr-10 w-full"
                  />
                  {blacklistSearchQuery && (
                    <button
                      onClick={() => setBlacklistSearchQuery('')}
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
                    value={blacklistFilter}
                    onChange={setBlacklistFilter}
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
                    value={blacklistSortBy}
                    onChange={setBlacklistSortBy}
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
            ) : filteredBlacklistEntries.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                {blacklistEntries.length === 0 ? (
                  <div>
                    <Ban className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                    <p>No IP blacklist entries yet</p>
                    <p className="text-sm">Add IPs or IP ranges to block specific addresses</p>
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
                  {filteredBlacklistEntries.map((entry) => (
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
                          onClick={() => canWrite && handleToggleBlacklistEntry(entry._id, entry.enabled)}
                          className={`focus:outline-none ${!canWrite ? 'cursor-not-allowed' : ''}`}
                          disabled={!canWrite}
                        >
                          {entry.enabled ? (
                            <Badge className="bg-red-100 text-red-700 border-red-200">
                              <Ban className="h-3 w-3 mr-1" /> Blocking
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
                              onClick={() => handleEditBlacklistEntry(entry)}
                              className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteBlacklistEntry(entry._id)}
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
          </>
        )}
      </div>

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
            Click to view the CSV format for importing IP entries
          </CardDescription>
        </CardHeader>
        
        {showCSVFormat && (
          <CardContent className="space-y-4 border-t border-gray-200 pt-4">
            {/* Single IP Example */}
            <div>
              <p className="font-medium text-sm text-gray-900 mb-2">Single IP Format:</p>
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 overflow-x-auto">
                <pre className="text-xs text-gray-700 font-mono whitespace-pre-wrap break-words">{`ip,description
192.168.1.100,Office Network
10.0.0.50,Manager IP`}</pre>
              </div>
            </div>
            
            {/* IP Range Example */}
            <div>
              <p className="font-medium text-sm text-gray-900 mb-2">IP Range Format:</p>
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 overflow-x-auto">
                <pre className="text-xs text-gray-700 font-mono whitespace-pre-wrap break-words">{`startIP,endIP,description
192.168.1.1,192.168.1.254,Lab Network
10.0.0.1,10.0.0.255,Department A`}</pre>
              </div>
            </div>
            
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-800">
                <strong>Note:</strong> Use either single IP format or IP range format. Both formats can be mixed in the same CSV file. 
                The system will automatically detect whether each row is a single IP or a range based on the columns present.
              </p>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmation.isOpen} onClose={() => setDeleteConfirmation({ isOpen: false, type: null, entryId: null, entryInfo: null })}>
        <DialogHeader>
          <DialogTitle className={deleteConfirmation.type?.includes('blacklist') ? 'text-red-600' : 'text-orange-600'}>
            {deleteConfirmation.type === 'whitelist' && 'Delete IP Whitelist Entry?'}
            {deleteConfirmation.type === 'blacklist' && 'Delete IP Blacklist Entry?'}
            {deleteConfirmation.type === 'all-whitelist' && 'Delete All Whitelist Entries?'}
            {deleteConfirmation.type === 'all-blacklist' && 'Delete All Blacklist Entries?'}
          </DialogTitle>
          <DialogDescription className="mt-2">
            {deleteConfirmation.type === 'whitelist' && `Are you sure you want to delete this IP whitelist entry (${deleteConfirmation.entryInfo})? This action cannot be undone.`}
            {deleteConfirmation.type === 'blacklist' && `Are you sure you want to delete this IP blacklist entry (${deleteConfirmation.entryInfo})? This action cannot be undone.`}
            {deleteConfirmation.type === 'all-whitelist' && `Are you sure you want to delete all ${deleteConfirmation.entryInfo} in the whitelist? This action cannot be undone.`}
            {deleteConfirmation.type === 'all-blacklist' && `Are you sure you want to delete all ${deleteConfirmation.entryInfo} in the blacklist? This action cannot be undone.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-6 flex gap-3 justify-end">
          <Button
            variant="ghost"
            onClick={() => setDeleteConfirmation({ isOpen: false, type: null, entryId: null, entryInfo: null })}
          >
            Cancel
          </Button>
          <Button
            variant={deleteConfirmation.type?.includes('blacklist') ? 'destructive' : 'default'}
            className={!deleteConfirmation.type?.includes('blacklist') ? 'bg-orange-600 hover:bg-orange-700' : ''}
            onClick={() => {
              if (deleteConfirmation.type === 'whitelist') {
                executeDeleteEntry(deleteConfirmation.entryId)
              } else if (deleteConfirmation.type === 'blacklist') {
                executeDeleteBlacklistEntry(deleteConfirmation.entryId)
              } else if (deleteConfirmation.type === 'all-whitelist') {
                executeClearAll()
              } else if (deleteConfirmation.type === 'all-blacklist') {
                executeClearAllBlacklist()
              }
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  )
}
