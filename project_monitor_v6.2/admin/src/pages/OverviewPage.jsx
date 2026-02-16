import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  Eye,
  Search,
  X,
  Users,
  AlertTriangle,
  ChevronDown,
  UserCheck,
  UserX,
  ShieldCheck,
  ShieldAlert,
  Filter,
  Router
} from 'lucide-react'
import { adminAPI, settingsAPI, registrationsAPI, ipWhitelistAPI } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { useToast } from '../components/ui/Toast'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Select } from '../components/ui/Select'

export default function OverviewPage() {
  const navigate = useNavigate()
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState('all') // 'all', 'any-flagged', 'no-flagged', 'flagged-processes', 'flagged-software', 'mac', 'windows', 'registered', 'unregistered', 'whitelisted', 'blacklisted'
  const [displayLimit, setDisplayLimit] = useState(20)
  const [thresholdEnabled, setThresholdEnabled] = useState(false)
  const [thresholdWindows, setThresholdWindows] = useState(1)
  const [thresholdMac, setThresholdMac] = useState(1)
  // Registration validation state
  const [registrationValidationEnabled, setRegistrationValidationEnabled] = useState(false)
  const [registeredStudents, setRegisteredStudents] = useState([]) // Store full student records for 3-field matching
  
  // IP whitelisting state
  const [ipWhitelistingEnabled, setIPWhitelistingEnabled] = useState(false)
  const [whitelistedIPs, setWhitelistedIPs] = useState([])
  
  // BSSID whitelisting state
  const [bssidWhitelistingEnabled, setBssidWhitelistingEnabled] = useState(false)
  const { addToast } = useToast()

  useEffect(() => {
    loadData()
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.getSettings()
      setThresholdEnabled(response.data.thresholdEnabled || false)
      setThresholdWindows(response.data.thresholdWindows || 1)
      setThresholdMac(response.data.thresholdMac || 1)
      setRegistrationValidationEnabled(response.data.registrationValidationEnabled || false)
      
      // Load registered students if validation is enabled
      if (response.data.registrationValidationEnabled) {
        const regResponse = await registrationsAPI.getRegistrations({ limit: 100000 })
        setRegisteredStudents(regResponse.data.students || [])
      }
      
      // Load IP whitelist settings
      setIPWhitelistingEnabled(response.data.ipWhitelistingEnabled || false)
      
      // Load BSSID whitelist settings
      setBssidWhitelistingEnabled(response.data.bssidWhitelistingEnabled || false)
      
      // Load whitelisted IPs if IP whitelisting is enabled
      if (response.data.ipWhitelistingEnabled) {
        const ipResponse = await ipWhitelistAPI.getEntries()
        setWhitelistedIPs(ipResponse.data.entries || [])
      }
    } catch (error) {
      console.error('Failed to load settings:', error)
    }
  }

  const loadData = async () => {
    setLoading(true)
    setDisplayLimit(20) // Reset display limit on refresh
    try {
      const response = await adminAPI.getSubmissions({ limit: 10000 })
      setSubmissions(response.data.submissions)
    } catch (error) {
      addToast('Failed to load data', 'error')
    } finally {
      setLoading(false)
    }
  }

  // Get unique clients by email (latest submission per email) with submission count
  const getUniqueClients = () => {
    const clientMap = new Map()
    const countMap = new Map()
    const flaggedMap = new Map()
    
    // Count submissions and flagged items per email
    for (const sub of submissions) {
      countMap.set(sub.email, (countMap.get(sub.email) || 0) + 1)
      
      // Count flagged processes and software
      const flaggedProcesses = sub.processes?.filter(p => p.flagged).length || 0
      const flaggedSoftware = sub.software?.filter(s => s.flagged).length || 0
      flaggedMap.set(sub.email, (flaggedMap.get(sub.email) || 0) + flaggedProcesses + flaggedSoftware)
    }
    
    // Sort by timestamp descending to get latest first
    const sorted = [...submissions].sort((a, b) => 
      new Date(b.timestamp) - new Date(a.timestamp)
    )
    
    // Keep only the latest submission per email, but add submission count and flagged count
    // Platform is determined from the most recent submission
    for (const sub of sorted) {
      if (!clientMap.has(sub.email)) {
        // Normalize platform: Darwin -> mac, Windows -> windows, etc.
        const rawPlatform = (sub.platform || '').toLowerCase()
        const platform = rawPlatform.includes('darwin') || rawPlatform.includes('mac') ? 'mac' : 
                         rawPlatform.includes('win') ? 'windows' : 
                         rawPlatform || 'windows'  // Default to windows if unknown
        
        // Determine registration status for display
        // All 3 fields (name, rollNumber, email) must match (case-insensitive)
        let registrationStatus = 'none' // 'none' = validation off, 'registered', 'unregistered'
        if (registrationValidationEnabled) {
          const subName = (sub.name || '').toLowerCase().trim()
          const subRollNumber = (sub.rollNumber || '').toLowerCase().trim()
          const subEmail = (sub.email || '').toLowerCase().trim()
          
          // Check if all 3 fields match any registered student
          const isRegistered = registeredStudents.some(student => 
            student.name?.toLowerCase().trim() === subName &&
            student.rollNumber?.toLowerCase().trim() === subRollNumber &&
            student.email?.toLowerCase().trim() === subEmail
          )
          
          registrationStatus = isRegistered ? 'registered' : 'unregistered'
        }
        
        // Determine IP whitelist status
        let ipWhitelistStatus = 'none' // 'none' = whitelisting off, 'whitelisted', 'blacklisted'
        if (ipWhitelistingEnabled && sub.ipAddress && sub.ipAddress !== 'Unknown') {
          // Check if IP is whitelisted
          const ipToNumber = (ip) => {
            if (!ip) return null
            const parts = ip.split('.')
            if (parts.length !== 4) return null
            return parts.reduce((acc, part) => (acc << 8) + parseInt(part, 10), 0) >>> 0
          }
          
          const ipNum = ipToNumber(sub.ipAddress)
          let isWhitelisted = false
          
          if (ipNum !== null) {
            // Check exact match
            const exactMatch = whitelistedIPs.find(entry => 
              entry.type === 'single' && entry.ip === sub.ipAddress && entry.enabled
            )
            if (exactMatch) {
              isWhitelisted = true
            } else {
              // Check range match
              for (const entry of whitelistedIPs) {
                if (entry.type === 'range' && entry.enabled) {
                  const startNum = ipToNumber(entry.startIP)
                  const endNum = ipToNumber(entry.endIP)
                  if (startNum !== null && endNum !== null) {
                    if (ipNum >= startNum && ipNum <= endNum) {
                      isWhitelisted = true
                      break
                    }
                  }
                }
              }
            }
          }
          
          ipWhitelistStatus = isWhitelisted ? 'whitelisted' : 'blacklisted'
        }
        
        // Determine BSSID pool status
        let bssidPoolStatus = 'none' // 'none' = whitelisting off, 'matched', 'no-match'
        let poolName = null
        if (bssidWhitelistingEnabled) {
          if (sub.bssidPoolName) {
            bssidPoolStatus = 'matched'
            poolName = sub.bssidPoolName
          } else {
            bssidPoolStatus = 'no-match'
          }
        }
        
        clientMap.set(sub.email, {
          ...sub,
          submissionCount: countMap.get(sub.email) || 1,
          totalFlagged: flaggedMap.get(sub.email) || 0,
          platform: platform,
          registrationStatus: registrationStatus,
          ipWhitelistStatus: ipWhitelistStatus,
          bssidPoolStatus: bssidPoolStatus,
          poolName: poolName
        })
      }
    }
    
    return Array.from(clientMap.values())
  }

  // Filter clients by search query and filter options
  const filteredClients = getUniqueClients().filter(client => {
    // Search by name, roll number, or email
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      const matchesName = client.name && client.name.toLowerCase().includes(query)
      const matchesRoll = client.rollNumber && client.rollNumber.toLowerCase().includes(query)
      const matchesEmail = client.email && client.email.toLowerCase().includes(query)
      
      if (!matchesName && !matchesRoll && !matchesEmail) {
        return false
      }
    }
    
    // Filter by platform
    if (filter === 'mac' && client.platform !== 'mac') {
      return false
    }
    if (filter === 'windows' && client.platform !== 'windows') {
      return false
    }
    
    // Filter by flagged status
    if (filter === 'no-flagged' && client.totalFlagged > 0) {
      return false
    }
    if (filter === 'any-flagged' && client.totalFlagged === 0) {
      return false
    }
    
    // Filter by registration status
    if (filter === 'registered' && client.registrationStatus !== 'registered') {
      return false
    }
    if (filter === 'unregistered' && client.registrationStatus !== 'unregistered') {
      return false
    }
    
    // Filter by IP whitelist status
    if (filter === 'whitelisted' && client.ipWhitelistStatus !== 'whitelisted') {
      return false
    }
    if (filter === 'blacklisted' && client.ipWhitelistStatus !== 'blacklisted') {
      return false
    }
    
    return true
  })

  // Limit displayed clients
  const displayedClients = filteredClients.slice(0, displayLimit)
  const hasMore = filteredClients.length > displayLimit

  const loadMore = () => {
    setDisplayLimit(prev => prev + 20)
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="hidden md:flex md:items-center md:justify-between md:gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Overview</h1>
          <p className="text-xs md:text-sm text-gray-500 mt-1">
            Quick view of all exam participants
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading} className="gap-2">
          {loading && <LoadingSpinner className="h-4 w-4" color="text-current" />}
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className={`hidden md:grid gap-3 md:gap-4 ${registrationValidationEnabled ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'}`}>
        {/* Total Participants */}
        <Card className={registrationValidationEnabled ? '' : 'col-span-2 lg:col-span-1'}>
          <CardContent className="p-3 md:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 md:gap-4">
              <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-xl bg-blue-100">
                <Users className="h-5 w-5 md:h-6 md:w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-xs md:text-sm font-medium text-gray-500">Total Participants</p>
                <p className="text-2xl md:text-3xl font-bold text-gray-900">{filteredClients.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        {registrationValidationEnabled && (
          <>
            {/* Registered */}
            <Card className="border-green-200 bg-green-50/30">
              <CardContent className="p-3 md:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 md:gap-4">
                  <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-xl bg-green-100">
                    <UserCheck className="h-5 w-5 md:h-6 md:w-6 text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs md:text-sm font-medium text-gray-500">Registered</p>
                    <p className="text-2xl md:text-3xl font-bold text-green-600">
                      {filteredClients.filter(c => c.registrationStatus === 'registered').length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* Unregistered */}
            <Card className="border-red-200 bg-red-50/30">
              <CardContent className="p-3 md:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 md:gap-4">
                  <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-xl bg-red-100">
                    <UserX className="h-5 w-5 md:h-6 md:w-6 text-red-600" />
                  </div>
                  <div>
                    <p className="text-xs md:text-sm font-medium text-gray-500">Unregistered</p>
                    <p className="text-2xl md:text-3xl font-bold text-red-600">
                      {filteredClients.filter(c => c.registrationStatus === 'unregistered').length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Participants Table */}
      <Card>
        <CardHeader className="space-y-3 md:space-y-4">
          <CardTitle className="text-base md:text-lg hidden md:block">Participants</CardTitle>
          
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
            {/* Search */}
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
              Showing {filteredClients.length} of {getUniqueClients().length} participants
            </p>
          )}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner className="h-8 w-8" color="text-blue-500" />
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              {searchQuery ? 'No participants match your search' : 'No submissions yet'}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    {registrationValidationEnabled && (
                      <TableHead className="w-12">Reg</TableHead>
                    )}
                    {ipWhitelistingEnabled && (
                      <TableHead className="w-12">IP</TableHead>
                    )}
                    {bssidWhitelistingEnabled && (
                      <TableHead className="w-12">Pool</TableHead>
                    )}
                    <TableHead>Name</TableHead>
                    <TableHead>Roll Number</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="text-center">Total Submissions</TableHead>
                    <TableHead className="text-center">Total Flagged</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedClients.map((client) => {
                    return (
                      <TableRow key={client._id}>
                        {registrationValidationEnabled && (
                          <TableCell>
                            {client.registrationStatus === 'registered' && (
                              <UserCheck className="h-4 w-4 text-green-600" title="Registered" />
                            )}
                            {client.registrationStatus === 'unregistered' && (
                              <UserX className="h-4 w-4 text-red-600" title="Unregistered" />
                            )}
                          </TableCell>
                        )}
                        {ipWhitelistingEnabled && (
                          <TableCell>
                            {client.ipWhitelistStatus === 'whitelisted' && (
                              <ShieldCheck className="h-4 w-4 text-green-600" title="Whitelisted IP" />
                            )}
                            {client.ipWhitelistStatus === 'blacklisted' && (
                              <ShieldAlert className="h-4 w-4 text-orange-600" title="Blacklisted IP" />
                            )}
                          </TableCell>
                        )}
                        {bssidWhitelistingEnabled && (
                          <TableCell>
                            {client.bssidPoolStatus === 'matched' && (
                              <Router className="h-4 w-4 text-green-600" title={`Pool: ${client.poolName || 'Matched'}`} />
                            )}
                            {client.bssidPoolStatus === 'no-match' && (
                              <Router className="h-4 w-4 text-red-600" title="No pool match" />
                            )}
                          </TableCell>
                        )}
                        <TableCell className="font-medium">
                          {client.name || <span className="text-gray-400 italic">N/A</span>}
                        </TableCell>
                        <TableCell>
                          {client.rollNumber || <span className="text-gray-400 italic">N/A</span>}
                        </TableCell>
                        <TableCell>{client.email}</TableCell>
                        <TableCell className="text-center">
                        {(() => {
                          if (!thresholdEnabled) {
                            return (
                              <span className="text-sm font-medium">
                                {client.submissionCount}
                              </span>
                            )
                          }
                          const threshold = client.platform === 'mac' ? thresholdMac : thresholdWindows
                          const meetsThreshold = client.submissionCount >= threshold
                          return (
                            <span className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-sm font-medium ${
                              meetsThreshold 
                                ? 'bg-green-50 text-green-700' 
                                : 'bg-red-50 text-red-700'
                            }`}>
                              {client.submissionCount}
                            </span>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-center">
                        {client.totalFlagged > 0 ? (
                          <span className="inline-flex items-center justify-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-medium bg-red-50 text-red-700">
                            <AlertTriangle className="h-3 w-3" />
                            {client.totalFlagged}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-sm font-medium bg-green-50 text-green-700">
                            0
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/student-submissions?email=${encodeURIComponent(client.email)}`)}
                        >
                          View Submissions
                        </Button>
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
                    Load More ({filteredClients.length - displayLimit} remaining)
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
