import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  Users, 
  FileText, 
  AlertTriangle, 
  Monitor,
  Download,
  Trash2,
  Clock,
  Eye,
  Search,
  Filter,
  X,
  ChevronDown,
  UserCheck,
  UserX,
  ShieldAlert,
  ShieldCheck,
  RotateCw,
  Router
} from 'lucide-react'
import { adminAPI, settingsAPI, registrationsAPI, ipWhitelistAPI } from '../lib/api'
import { formatDate, downloadCSV } from '../lib/utils'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/Button'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { AlertDialog } from '../components/ui/Dialog'
import { Input } from '../components/ui/Input'
import { useToast } from '../components/ui/Toast'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Select } from '../components/ui/Select'

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [clearDialogOpen, setClearDialogOpen] = useState(false)
  const [deleteId, setDeleteId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState('all') // 'all', 'any-flagged', 'no-flagged', 'flagged-processes', 'flagged-software', 'mac', 'windows', 'registered', 'unregistered', 'prior'
  const [displayLimit, setDisplayLimit] = useState(20)
  const { addToast } = useToast()
  
  // Registration validation state
  const [registrationValidationEnabled, setRegistrationValidationEnabled] = useState(false)
  const [allowUnregisteredCandidates, setAllowUnregisteredCandidates] = useState(true)
  const [registrationValidationEnabledAt, setRegistrationValidationEnabledAt] = useState(null)
  const [registeredStudents, setRegisteredStudents] = useState([])
  
  // IP whitelisting state
  const [ipWhitelistingEnabled, setIPWhitelistingEnabled] = useState(false)
  const [allowAllIPs, setAllowAllIPs] = useState(true)
  const [whitelistedIPs, setWhitelistedIPs] = useState([])
  
  // BSSID whitelisting state
  const [bssidWhitelistingEnabled, setBssidWhitelistingEnabled] = useState(false)
  const [allowAllBSSIDs, setAllowAllBSSIDs] = useState(true)
  
  // Settings cache to avoid repeated API calls
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [settingsLoading, setSettingsLoading] = useState(false)
  
  // Export loading states
  const [exportingProcesses, setExportingProcesses] = useState(false)
  const [exportingSoftware, setExportingSoftware] = useState(false)

  // Helper to check if a submission is registered (all 3 fields must match)
  const isSubmissionRegistered = (sub) => {
    const subName = (sub.name || '').toLowerCase().trim()
    const subRollNumber = (sub.rollNumber || '').toLowerCase().trim()
    const subEmail = (sub.email || '').toLowerCase().trim()
    
    return registeredStudents.some(student => 
      student.name?.toLowerCase().trim() === subName &&
      student.rollNumber?.toLowerCase().trim() === subRollNumber &&
      student.email?.toLowerCase().trim() === subEmail
    )
  }
  
  // Get registration status for a submission
  const getRegistrationStatus = (sub) => {
    if (!registrationValidationEnabled) return 'none'
    
    return isSubmissionRegistered(sub) ? 'registered' : 'unregistered'
  }
  
  // Helper to check if an IP is whitelisted
  const ipToNumber = (ip) => {
    if (!ip || ip === 'Unknown') return null
    const parts = ip.split('.')
    if (parts.length !== 4) return null
    return parts.reduce((acc, part) => (acc << 8) + parseInt(part, 10), 0) >>> 0
  }
  
  const isIPInWhitelist = (ipAddress) => {
    if (!ipAddress || ipAddress === 'Unknown') return false
    
    const ipNum = ipToNumber(ipAddress)
    if (ipNum === null) return false
    
    // Check exact match
    const exactMatch = whitelistedIPs.find(entry => 
      entry.type === 'single' && entry.ip === ipAddress && entry.enabled
    )
    if (exactMatch) return true
    
    // Check range match
    for (const entry of whitelistedIPs) {
      if (entry.type === 'range' && entry.enabled) {
        const startNum = ipToNumber(entry.startIP)
        const endNum = ipToNumber(entry.endIP)
        if (startNum !== null && endNum !== null) {
          if (ipNum >= startNum && ipNum <= endNum) {
            return true
          }
        }
      }
    }
    
    return false
  }
  
  // Get IP whitelist status for a submission
  const getIPWhitelistStatus = (sub) => {
    if (!ipWhitelistingEnabled) return 'none'
    
    if (isIPInWhitelist(sub.ipAddress)) {
      return 'whitelisted'
    }
    
    return 'blacklisted'
  }

  // Filter and search submissions
  const filteredSubmissions = submissions.filter(sub => {
    // Search by name, roll number, or email
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      const matchesName = sub.name && sub.name.toLowerCase().includes(query)
      const matchesRoll = sub.rollNumber && sub.rollNumber.toLowerCase().includes(query)
      const matchesEmail = sub.email && sub.email.toLowerCase().includes(query)
      
      if (!matchesName && !matchesRoll && !matchesEmail) {
        return false
      }
    }
    // Filter by platform - use actual platform field
    const subPlatform = (sub.platform || '').toLowerCase()
    const isMac = subPlatform.includes('darwin') || subPlatform.includes('mac')
    if (filter === 'mac' && !isMac) {
      return false
    }
    if (filter === 'windows' && isMac) {
      return false
    }
    // Filter by flagged status
    if (filter === 'no-flagged' && ((sub.flaggedProcessCount || 0) > 0 || (sub.flaggedSoftwareCount || 0) > 0)) {
      return false
    }
    if (filter === 'flagged-processes' && (sub.flaggedProcessCount || 0) === 0) {
      return false
    }
    if (filter === 'flagged-software' && (sub.flaggedSoftwareCount || 0) === 0) {
      return false
    }
    if (filter === 'any-flagged' && (sub.flaggedProcessCount || 0) === 0 && (sub.flaggedSoftwareCount || 0) === 0) {
      return false
    }
    // Filter by registration status
    if (filter === 'registered' && getRegistrationStatus(sub) !== 'registered') {
      return false
    }
    if (filter === 'unregistered' && getRegistrationStatus(sub) !== 'unregistered') {
      return false
    }
    // Filter by IP whitelist status
    if (filter === 'whitelisted' && getIPWhitelistStatus(sub) !== 'whitelisted') {
      return false
    }
    if (filter === 'blacklisted' && getIPWhitelistStatus(sub) !== 'blacklisted') {
      return false
    }
    return true
  })

  // Limit displayed submissions
  const displayedSubmissions = filteredSubmissions.slice(0, displayLimit)
  const hasMore = filteredSubmissions.length > displayLimit

  const loadMore = () => {
    setDisplayLimit(prev => prev + 20)
  }

  useEffect(() => {
    loadData()
    if (!settingsLoaded) {
      loadRegistrationSettings()
    }
  }, [])

  const loadRegistrationSettings = async () => {
    if (settingsLoading || settingsLoaded) return
    
    setSettingsLoading(true)
    try {
      const response = await settingsAPI.getSettings()
      setRegistrationValidationEnabled(response.data.registrationValidationEnabled || false)
      setAllowUnregisteredCandidates(response.data.allowUnregisteredCandidates ?? true)
      setRegistrationValidationEnabledAt(response.data.registrationValidationEnabledAt || null)
      
      // Load IP whitelisting settings
      setIPWhitelistingEnabled(response.data.ipWhitelistingEnabled || false)
      setAllowAllIPs(response.data.allowAllIPs ?? true)
      
      // Load BSSID whitelisting settings
      setBssidWhitelistingEnabled(response.data.bssidWhitelistingEnabled || false)
      setAllowAllBSSIDs(response.data.allowAllBSSIDs ?? true)
      
      // Load registered students if validation is enabled
      if (response.data.registrationValidationEnabled) {
        const regResponse = await registrationsAPI.getRegistrations({ limit: 100000 })
        setRegisteredStudents(regResponse.data.students || [])
      }
      
      // Load whitelisted IPs if IP whitelisting is enabled
      if (response.data.ipWhitelistingEnabled) {
        const ipResponse = await ipWhitelistAPI.getEntries()
        setWhitelistedIPs(ipResponse.data.entries || [])
      }
      
      setSettingsLoaded(true)
    } catch (error) {
      console.error('Failed to load registration settings:', error)
    } finally {
      setSettingsLoading(false)
    }
  }

  const loadData = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setDisplayLimit(20) // Reset display limit on refresh
    try {
      const [statsRes, submissionsRes] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getSubmissions({ limit: 10000 })
      ])
      setStats(statsRes.data)
      setSubmissions(submissionsRes.data.submissions)
    } catch (error) {
      addToast('Failed to load data', 'error')
    } finally {
      if (showLoading) setLoading(false)
    }
  }

  const handleRefresh = async () => {
    setLoading(true)
    try {
      // Only refresh data that might have changed
      const [statsRes, submissionsRes] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getSubmissions({ limit: 10000 })
      ])
      
      // Update state optimistically
      setStats(statsRes.data)
      setSubmissions(submissionsRes.data.submissions)
      setDisplayLimit(20) // Reset display limit
      
      addToast('Data refreshed', 'success')
    } catch (error) {
      addToast('Failed to refresh data', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleExportProcesses = async () => {
    setExportingProcesses(true)
    try {
      const response = await adminAPI.exportProcesses()
      downloadCSV(response.data, `processes_export_${new Date().toISOString().split('T')[0]}.csv`)
      addToast('Processes exported successfully', 'success')
    } catch (error) {
      addToast('Failed to export processes', 'error')
    } finally {
      setExportingProcesses(false)
    }
  }

  const handleExportSoftware = async () => {
    setExportingSoftware(true)
    try {
      const response = await adminAPI.exportSoftware()
      downloadCSV(response.data, `software_export_${new Date().toISOString().split('T')[0]}.csv`)
      addToast('Software exported successfully', 'success')
    } catch (error) {
      addToast('Failed to export software', 'error')
    } finally {
      setExportingSoftware(false)
    }
  }

  const handleClearAll = async () => {
    try {
      await adminAPI.clearAllSubmissions()
      
      // Reset all data state instead of partial updates
      setSubmissions([])
      setStats({
        totalSubmissions: 0,
        uniqueClients: 0,
        withFlaggedProcesses: 0,
        withFlaggedSoftware: 0
      })
      setDisplayLimit(20)
      
      addToast('All submissions cleared', 'success')
    } catch (error) {
      addToast('Failed to clear submissions', 'error')
    } finally {
      setClearDialogOpen(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      // Find the submission being deleted for stats update
      const submissionToDelete = submissions.find(s => s._id === deleteId)
      
      await adminAPI.deleteSubmission(deleteId)
      
      // Update submissions list
      setSubmissions(prev => prev.filter(s => s._id !== deleteId))
      
      // Update stats optimistically
      if (submissionToDelete && stats) {
        setStats(prev => ({
          ...prev,
          totalSubmissions: Math.max(0, (prev?.totalSubmissions || 0) - 1),
          withFlaggedProcesses: submissionToDelete.flaggedProcessCount > 0 
            ? Math.max(0, (prev?.withFlaggedProcesses || 0) - 1)
            : prev?.withFlaggedProcesses || 0,
          withFlaggedSoftware: submissionToDelete.flaggedSoftwareCount > 0 
            ? Math.max(0, (prev?.withFlaggedSoftware || 0) - 1) 
            : prev?.withFlaggedSoftware || 0
        }))
      }
      
      addToast('Submission deleted', 'success')
    } catch (error) {
      addToast('Failed to delete submission', 'error')
    } finally {
      setDeleteId(null)
    }
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="hidden md:block">
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-xs md:text-sm text-gray-500 mt-1">
            Monitor exam client submissions
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={handleRefresh} 
          disabled={loading} 
          className="hidden md:flex md:ml-auto gap-2"
        >
          {loading ? <LoadingSpinner className="h-4 w-4" color="text-current" /> : null}
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card 
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => { setFilter('all'); setSearchEmail(''); }}
        >
          <CardContent className="p-3 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
              <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-blue-50">
                <FileText className="h-5 w-5 md:h-6 md:w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-gray-500">Total Submissions</p>
                <p className="text-xl md:text-2xl font-bold">{stats?.totalSubmissions || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
              <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-green-50">
                <Users className="h-5 w-5 md:h-6 md:w-6 text-green-600" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-gray-500">Unique Clients</p>
                <p className="text-xl md:text-2xl font-bold">{stats?.uniqueClients || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => setFilter('flagged-processes')}
        >
          <CardContent className="p-3 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
              <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-orange-50">
                <Monitor className="h-5 w-5 md:h-6 md:w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-gray-500 line-clamp-1">Flagged Processes</p>
                <p className="text-xl md:text-2xl font-bold">{stats?.withFlaggedProcesses || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => setFilter('flagged-software')}
        >
          <CardContent className="p-3 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
              <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-red-50">
                <AlertTriangle className="h-5 w-5 md:h-6 md:w-6 text-red-600" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-gray-500 line-clamp-1">Flagged Software</p>
                <p className="text-xl md:text-2xl font-bold">{stats?.withFlaggedSoftware || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Export & Manage Data */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Export & Manage Data</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button 
              variant="outline" 
              onClick={handleExportProcesses}
              disabled={exportingProcesses}
            >
              {exportingProcesses ? <LoadingSpinner className="h-4 w-4" color="text-current" /> : <Download className="h-4 w-4" />}
              Export Processes (CSV)
            </Button>
            <Button 
              variant="outline" 
              onClick={handleExportSoftware}
              disabled={exportingSoftware}
            >
              {exportingSoftware ? <LoadingSpinner className="h-4 w-4" color="text-current" /> : <Download className="h-4 w-4" />}
              Export Software (CSV)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Submissions Table */}
      <Card>
        <CardHeader className="space-y-3 md:space-y-4">
          <CardTitle className="text-base md:text-lg hidden md:block">Recent Submissions</CardTitle>
          
          {/* Search and Filter Controls */}
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
            {/* Search by Name, Roll Number, or Email */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search name, roll, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-9 h-10 w-full"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            
            {/* Filter Options */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <Filter className="h-4 w-4 text-gray-500 hidden md:block" />
              <div className="flex gap-2 w-full md:w-auto">
                <Button
                  variant={filter === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter('all')}
                  className="flex-none w-20 md:flex-none md:w-auto whitespace-nowrap text-xs md:text-sm h-10"
                >
                  All
                </Button>
                <Button
                  variant={filter === 'any-flagged' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter('any-flagged')}
                  className="flex-none w-24 md:flex-none md:w-auto whitespace-nowrap text-xs md:text-sm h-10"
                >
                  Flagged
                </Button>
                
                {/* Dropdown for More Filters */}
                <div className="flex-1 md:flex-none md:min-w-[180px]">
                  <Select
                    options={[
                      { value: '', label: 'More Filters...' },
                      { value: 'no-flagged', label: 'No Flagged' },
                      { value: 'flagged-processes', label: 'Flagged Processes' },
                      { value: 'flagged-software', label: 'Flagged Software' },
                      { value: 'mac', label: 'Mac Only' },
                      { value: 'windows', label: 'Windows Only' },
                      ...(registrationValidationEnabled ? [
                        { value: 'registered', label: 'Registered' },
                        { value: 'unregistered', label: 'Unregistered' }
                      ] : []),
                      ...(ipWhitelistingEnabled ? [
                        { value: 'whitelisted', label: 'Whitelisted IPs' },
                        { value: 'blacklisted', label: 'Blacklisted IPs' }
                      ] : [])
                    ]}
                    value={filter === 'all' || filter === 'any-flagged' ? '' : filter}
                    onChange={(value) => value && setFilter(value)}
                    placeholder="More Filters..."
                  />
                </div>
              </div>
            </div>
          </div>
          
          {/* Results count */}
          {(searchQuery || filter !== 'all') && (
            <p className="text-xs md:text-sm text-gray-500">
              Showing {filteredSubmissions.length} of {submissions.length} submissions
            </p>
          )}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner className="h-8 w-8" color="text-blue-500" />
            </div>
          ) : submissions.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No submissions yet
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No submissions match your search or filter
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {displayedSubmissions.map((sub) => {
                  const regStatus = getRegistrationStatus(sub)
                  const ipStatus = getIPWhitelistStatus(sub)
                  
                  return (
                    <div
                      key={sub._id}
                      onClick={() => navigate(`/submission/${sub._id}`)}
                      className="bg-white rounded-lg border border-gray-200 p-3 active:bg-gray-50 cursor-pointer"
                    >
                      {/* Header - Name and Delete */}
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          {registrationValidationEnabled && (
                            regStatus === 'registered' ? (
                              <UserCheck className="h-4 w-4 text-green-600 flex-shrink-0" />
                            ) : (
                              <UserX className="h-4 w-4 text-red-600 flex-shrink-0" />
                            )
                          )}
                          {ipWhitelistingEnabled && (
                            ipStatus === 'whitelisted' ? (
                              <ShieldCheck className="h-4 w-4 text-green-600 flex-shrink-0" />
                            ) : (
                              <ShieldAlert className="h-4 w-4 text-orange-600 flex-shrink-0" />
                            )
                          )}
                          <span className="font-medium text-gray-900 truncate">{sub.name}</span>
                        </div>
                        {(user?.role === 'platform_admin' || user?.role === 'superadmin') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              setDeleteId(sub._id)
                            }}
                            className="p-1.5 h-7 w-7 flex-shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                          </Button>
                        )}
                      </div>
                      
                      {/* Time and Flagged Counts */}
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1 text-gray-500">
                          <Clock className="h-3 w-3" />
                          {formatDate(sub.timestamp)}
                        </div>
                        <div className="font-medium">
                          <span className={(sub.flaggedProcessCount || 0) > 0 ? 'text-orange-600' : 'text-green-600'}>
                            {sub.flaggedProcessCount || 0}
                          </span>
                          <span className="text-gray-400">/</span>
                          <span className={(sub.flaggedSoftwareCount || 0) > 0 ? 'text-red-600' : 'text-green-600'}>
                            {sub.flaggedSoftwareCount || 0}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    {registrationValidationEnabled && (
                      <TableHead className="w-10">Reg</TableHead>
                    )}
                    {ipWhitelistingEnabled && (
                      <TableHead className="w-10">IP</TableHead>
                    )}
                    {bssidWhitelistingEnabled && (
                      <TableHead className="w-10">Pool</TableHead>
                    )}
                    <TableHead>Name</TableHead>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Processes</TableHead>
                    <TableHead>Software</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedSubmissions.map((sub) => {
                    const regStatus = getRegistrationStatus(sub)
                    const ipStatus = getIPWhitelistStatus(sub)
                    
                    return (
                      <TableRow 
                        key={sub._id} 
                        className="cursor-pointer hover:bg-gray-100"
                        onClick={() => navigate(`/submission/${sub._id}`)}
                      >
                        {registrationValidationEnabled && (
                          <TableCell className="w-10 pr-0">
                            {regStatus === 'registered' && (
                              <UserCheck className="h-4 w-4 text-green-600" title="Registered" />
                            )}
                            {regStatus === 'unregistered' && (
                              <UserX className="h-4 w-4 text-red-600" title="Unregistered" />
                            )}
                          </TableCell>
                        )}
                        {ipWhitelistingEnabled && (
                          <TableCell className="w-10 pr-0">
                            {ipStatus === 'whitelisted' && (
                              <ShieldCheck className="h-4 w-4 text-green-600" title="Whitelisted IP" />
                            )}
                            {ipStatus === 'blacklisted' && (
                              <ShieldAlert className="h-4 w-4 text-orange-600" title="Blacklisted IP" />
                            )}
                          </TableCell>
                        )}
                        {bssidWhitelistingEnabled && (
                          <TableCell className="w-10 pr-0">
                            {sub.bssidPoolName ? (
                              <Router 
                                className="h-4 w-4 text-green-600" 
                                title={`Pool: ${sub.bssidPoolName}`} 
                              />
                            ) : (
                              <Router 
                                className="h-4 w-4 text-red-600" 
                                title="No pool match" 
                              />
                            )}
                          </TableCell>
                        )}
                        <TableCell className="font-medium">{sub.name}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-sm text-gray-500">
                            <Clock className="h-4 w-4" />
                            {formatDate(sub.timestamp)}
                          </div>
                        </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-gray-500">{sub.totalProcessCount || 0} total</span>
                        <Badge variant={(sub.flaggedProcessCount || 0) > 0 ? 'warning' : 'success'}>
                          {sub.flaggedProcessCount || 0} flagged
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-gray-500">{sub.totalSoftwareCount || 0} total</span>
                        <Badge variant={(sub.flaggedSoftwareCount || 0) > 0 ? 'destructive' : 'success'}>
                          {sub.flaggedSoftwareCount || 0} flagged
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/submission/${sub._id}`)
                          }}
                        >
                          View
                        </Button>
                        {(user?.role === 'platform_admin' || user?.role === 'superadmin') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              setDeleteId(sub._id)
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                    )
                  })}
              </TableBody>
            </Table>
              </div>
              
              {/* Load More Button */}
              {hasMore && (
                <div className="flex justify-center pt-4">
                  <Button variant="outline" onClick={loadMore}>
                    <ChevronDown className="h-4 w-4" />
                    Load More ({filteredSubmissions.length - displayLimit} remaining)
                  </Button>
                </div>
              )}
            </>
          )}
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

      {/* Delete Single Dialog */}
      <AlertDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Submission?"
        description="This will permanently delete this submission. This action cannot be undone."
        confirmText="Delete"
      />
    </div>
  )
}
