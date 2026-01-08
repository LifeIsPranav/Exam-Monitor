import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  Users, 
  FileText, 
  AlertTriangle, 
  Monitor,
  RefreshCw,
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
  Palette,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react'
import { adminAPI, settingsAPI, registrationsAPI, ipWhitelistAPI } from '../lib/api'
import { formatDate, downloadCSV } from '../lib/utils'
import { Button } from '../components/ui/Button'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { AlertDialog } from '../components/ui/Dialog'
import { Input } from '../components/ui/Input'
import { useToast } from '../components/ui/Toast'

export default function DashboardPage() {
  const navigate = useNavigate()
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
  const [showRegistrationColors, setShowRegistrationColors] = useState(false)
  
  // IP whitelisting state
  const [ipWhitelistingEnabled, setIPWhitelistingEnabled] = useState(false)
  const [allowAllIPs, setAllowAllIPs] = useState(true)
  const [whitelistedIPs, setWhitelistedIPs] = useState([])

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
    
    if (isSubmissionRegistered(sub)) {
      return 'registered'
    }
    
    // When unregistered candidates are allowed, treat all unregistered as 'unregistered'
    // When they're NOT allowed, distinguish prior submissions
    if (!allowUnregisteredCandidates) {
      // Check if submission was before validation was enabled
      const submissionTime = new Date(sub.timestamp)
      const validationEnabledTime = registrationValidationEnabledAt ? new Date(registrationValidationEnabledAt) : null
      
      if (validationEnabledTime && submissionTime < validationEnabledTime) {
        return 'prior'
      }
    }
    
    return 'unregistered'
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
    // Filter by platform
    if (filter === 'mac' && sub.buildHash !== 'MAC_WEB_CLIENT_v2.2') {
      return false
    }
    if (filter === 'windows' && sub.buildHash === 'MAC_WEB_CLIENT_v2.2') {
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
    if (filter === 'prior' && getRegistrationStatus(sub) !== 'prior') {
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
    loadRegistrationSettings()
  }, [])

  const loadRegistrationSettings = async () => {
    try {
      const response = await settingsAPI.getSettings()
      setRegistrationValidationEnabled(response.data.registrationValidationEnabled || false)
      setAllowUnregisteredCandidates(response.data.allowUnregisteredCandidates ?? true)
      setRegistrationValidationEnabledAt(response.data.registrationValidationEnabledAt || null)
      
      // Load IP whitelisting settings
      setIPWhitelistingEnabled(response.data.ipWhitelistingEnabled || false)
      setAllowAllIPs(response.data.allowAllIPs ?? true)
      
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
    } catch (error) {
      console.error('Failed to load registration settings:', error)
    }
  }

  const loadData = async () => {
    setLoading(true)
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
      setLoading(false)
    }
  }

  const handleExportProcesses = async () => {
    try {
      const response = await adminAPI.exportProcesses()
      downloadCSV(response.data, `processes_export_${new Date().toISOString().split('T')[0]}.csv`)
      addToast('Processes exported successfully', 'success')
    } catch (error) {
      addToast('Failed to export processes', 'error')
    }
  }

  const handleExportSoftware = async () => {
    try {
      const response = await adminAPI.exportSoftware()
      downloadCSV(response.data, `software_export_${new Date().toISOString().split('T')[0]}.csv`)
      addToast('Software exported successfully', 'success')
    } catch (error) {
      addToast('Failed to export software', 'error')
    }
  }

  const handleClearAll = async () => {
    try {
      await adminAPI.clearAllSubmissions()
      setSubmissions([])
      setStats(prev => ({ ...prev, totalSubmissions: 0, uniqueClients: 0 }))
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
      await adminAPI.deleteSubmission(deleteId)
      setSubmissions(prev => prev.filter(s => s._id !== deleteId))
      addToast('Submission deleted', 'success')
    } catch (error) {
      addToast('Failed to delete submission', 'error')
    } finally {
      setDeleteId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor exam client submissions
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={loadData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card 
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => { setFilter('all'); setSearchEmail(''); }}
        >
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50">
                <FileText className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Submissions</p>
                <p className="text-2xl font-bold">{stats?.totalSubmissions || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-50">
                <Users className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Unique Clients</p>
                <p className="text-2xl font-bold">{stats?.uniqueClients || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => setFilter('flagged-processes')}
        >
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50">
                <Monitor className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">With Flagged Processes</p>
                <p className="text-2xl font-bold">{stats?.withFlaggedProcesses || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => setFilter('flagged-software')}
        >
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-red-50">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">With Flagged Software</p>
                <p className="text-2xl font-bold">{stats?.withFlaggedSoftware || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Export & Manage Data</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={handleExportProcesses}>
              <Download className="h-4 w-4" />
              Export Processes (CSV)
            </Button>
            <Button variant="outline" onClick={handleExportSoftware}>
              <Download className="h-4 w-4" />
              Export Software (CSV)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Submissions Table */}
      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="text-lg">Recent Submissions</CardTitle>
          
          {/* Search and Filter Controls */}
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Search by Name, Roll Number, or Email */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by name, roll number, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-9"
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
            
            {/* Filter Options */}
            <div className="flex items-center gap-2 flex-wrap">
              <Filter className="h-4 w-4 text-gray-500" />
              <div className="flex gap-2 flex-wrap items-center">
                {/* Main Filter Buttons */}
                <Button
                  variant={filter === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter('all')}
                >
                  All
                </Button>
                <Button
                  variant={filter === 'any-flagged' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter('any-flagged')}
                >
                  Any Flagged
                </Button>
                
                {/* Dropdown for More Filters */}
                <select
                  value={filter === 'all' || filter === 'any-flagged' ? '' : filter}
                  onChange={(e) => e.target.value && setFilter(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                >
                  <option value="">More Filters...</option>
                  <option value="no-flagged">No Flagged Items</option>
                  <option value="flagged-processes">Flagged Processes</option>
                  <option value="flagged-software">Flagged Software</option>
                  <option value="mac">Mac Only</option>
                  <option value="windows">Windows Only</option>
                  {registrationValidationEnabled && (
                    <>
                      <option value="registered">Registered Only</option>
                      {allowUnregisteredCandidates && (
                        <option value="unregistered">Unregistered Only</option>
                      )}
                      {!allowUnregisteredCandidates && (
                        <option value="prior">Prior Submissions</option>
                      )}
                    </>
                  )}
                  {ipWhitelistingEnabled && (
                    <>
                      <option value="whitelisted">Whitelisted IPs</option>
                      <option value="blacklisted">Blacklisted IPs</option>
                    </>
                  )}
                </select>
                
                {/* Registration Color Toggle */}
                {registrationValidationEnabled && (
                  <div className="flex items-center gap-2 ml-2 pl-2 border-l border-gray-300">
                    <Palette className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-600">Reg. Colors</span>
                    <button
                      onClick={() => setShowRegistrationColors(!showRegistrationColors)}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        showRegistrationColors ? 'bg-blue-600' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          showRegistrationColors ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Results count */}
          {(searchQuery || filter !== 'all') && (
            <p className="text-sm text-gray-500">
              Showing {filteredSubmissions.length} of {submissions.length} submissions
            </p>
          )}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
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
              {/* Legend when colors are enabled */}
              {showRegistrationColors && registrationValidationEnabled && (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg flex flex-wrap gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-green-600" />
                    <span className="text-gray-600">Registered</span>
                  </div>
                  {allowUnregisteredCandidates && (
                    <div className="flex items-center gap-2">
                      <UserX className="h-4 w-4 text-red-600" />
                      <span className="text-gray-600">Unregistered (red)</span>
                    </div>
                  )}
                  {!allowUnregisteredCandidates && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-blue-600" />
                      <span className="text-gray-600">Prior submissions (blue)</span>
                    </div>
                  )}
                </div>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    {showRegistrationColors && registrationValidationEnabled && (
                      <TableHead className="w-10"></TableHead>
                    )}
                    {ipWhitelistingEnabled && (
                      <TableHead className="w-10">IP</TableHead>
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
                    
                    // Determine row styling based on registration status only
                    const getRowClass = () => {
                      if (!showRegistrationColors || !registrationValidationEnabled) return ''
                      if (regStatus === 'unregistered') return 'bg-red-50'
                      if (regStatus === 'prior') return 'bg-blue-50'
                      return ''
                    }
                    
                    const getTextClass = () => {
                      if (!showRegistrationColors || !registrationValidationEnabled) return ''
                      if (regStatus === 'unregistered') return 'text-red-700'
                      if (regStatus === 'prior') return 'text-blue-700'
                      return ''
                    }
                    
                    return (
                      <TableRow 
                        key={sub._id} 
                        className={`cursor-pointer hover:bg-gray-100 ${getRowClass()}`}
                        onClick={() => navigate(`/submission/${sub._id}`)}
                      >
                        {showRegistrationColors && registrationValidationEnabled && (
                          <TableCell className="w-10 pr-0">
                            {regStatus === 'registered' && (
                              <UserCheck className="h-4 w-4 text-green-600" title="Registered" />
                            )}
                            {regStatus === 'unregistered' && (
                              <UserX className="h-4 w-4 text-red-600" title="Unregistered" />
                            )}
                            {regStatus === 'prior' && (
                              <Clock className="h-4 w-4 text-blue-600" title="Prior submission" />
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
                        <TableCell className={`font-medium ${getTextClass()}`}>{sub.name}</TableCell>
                        <TableCell>
                          <div className={`flex items-center gap-2 text-sm ${getTextClass() || 'text-gray-500'}`}>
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
                          <Eye className="h-4 w-4 text-blue-500" />
                        </Button>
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
                      </div>
                    </TableCell>
                  </TableRow>
                    )
                  })}
              </TableBody>
            </Table>
              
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
