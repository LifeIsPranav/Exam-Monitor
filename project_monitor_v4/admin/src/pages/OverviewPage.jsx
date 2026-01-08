import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  RefreshCw,
  Eye,
  Search,
  X,
  Users,
  AlertTriangle,
  ChevronDown,
  UserCheck,
  UserX,
  Clock,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react'
import { adminAPI, settingsAPI, registrationsAPI, ipWhitelistAPI } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { useToast } from '../components/ui/Toast'

export default function OverviewPage() {
  const navigate = useNavigate()
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [displayLimit, setDisplayLimit] = useState(20)
  const [thresholdEnabled, setThresholdEnabled] = useState(false)
  const [thresholdWindows, setThresholdWindows] = useState(1)
  const [thresholdMac, setThresholdMac] = useState(1)
  // Registration validation state
  const [registrationValidationEnabled, setRegistrationValidationEnabled] = useState(false)
  const [allowUnregisteredCandidates, setAllowUnregisteredCandidates] = useState(true)
  const [registrationValidationEnabledAt, setRegistrationValidationEnabledAt] = useState(null)
  const [registeredStudents, setRegisteredStudents] = useState([]) // Store full student records for 3-field matching
  
  // IP whitelisting state
  const [ipWhitelistingEnabled, setIPWhitelistingEnabled] = useState(false)
  const [whitelistedIPs, setWhitelistedIPs] = useState([])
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
      setAllowUnregisteredCandidates(response.data.allowUnregisteredCandidates ?? true)
      setRegistrationValidationEnabledAt(response.data.registrationValidationEnabledAt || null)
      
      // Load registered students if validation is enabled
      if (response.data.registrationValidationEnabled) {
        const regResponse = await registrationsAPI.getRegistrations({ limit: 100000 })
        setRegisteredStudents(regResponse.data.students || [])
      }
      
      // Load IP whitelist settings
      setIPWhitelistingEnabled(response.data.ipWhitelistingEnabled || false)
      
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
        const platform = sub.buildHash === 'MAC_WEB_CLIENT_v2.2' ? 'mac' : 'windows'
        
        // Determine registration status for display
        // All 3 fields (name, rollNumber, email) must match (case-insensitive)
        let registrationStatus = 'none' // 'none' = validation off, 'registered', 'unregistered', 'prior'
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
          
          if (isRegistered) {
            registrationStatus = 'registered'
          } else {
            // When unregistered candidates are allowed, treat all unregistered as 'unregistered'
            // When they're NOT allowed, distinguish prior submissions
            if (!allowUnregisteredCandidates) {
              // Check if submission was before validation was enabled
              const submissionTime = new Date(sub.timestamp)
              const validationEnabledTime = registrationValidationEnabledAt ? new Date(registrationValidationEnabledAt) : null
              
              if (validationEnabledTime && submissionTime < validationEnabledTime) {
                registrationStatus = 'prior' // Submitted before validation was enabled
              } else {
                registrationStatus = 'unregistered'
              }
            } else {
              // When unregistered are allowed, all non-registered are 'unregistered'
              registrationStatus = 'unregistered'
            }
          }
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
        
        clientMap.set(sub.email, {
          ...sub,
          submissionCount: countMap.get(sub.email) || 1,
          totalFlagged: flaggedMap.get(sub.email) || 0,
          platform: platform,
          registrationStatus: registrationStatus,
          ipWhitelistStatus: ipWhitelistStatus
        })
      }
    }
    
    return Array.from(clientMap.values())
  }

  // Filter clients by search query
  const filteredClients = getUniqueClients().filter(client => {
    if (!searchQuery) return true
    const query = searchQuery.toLowerCase()
    return (
      (client.name && client.name.toLowerCase().includes(query)) ||
      (client.rollNumber && client.rollNumber.toLowerCase().includes(query)) ||
      (client.email && client.email.toLowerCase().includes(query))
    )
  })

  // Limit displayed clients
  const displayedClients = filteredClients.slice(0, displayLimit)
  const hasMore = filteredClients.length > displayLimit

  const loadMore = () => {
    setDisplayLimit(prev => prev + 20)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
          <p className="text-sm text-gray-500 mt-1">
            Quick view of all exam participants
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className={`grid gap-4 ${registrationValidationEnabled ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'}`}>
        {/* Total Participants */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Total Participants</p>
                <p className="text-3xl font-bold text-gray-900">{filteredClients.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        {registrationValidationEnabled && (
          <>
            {/* Registered */}
            <Card className="border-green-200 bg-green-50/30">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100">
                    <UserCheck className="h-6 w-6 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Registered</p>
                    <p className="text-3xl font-bold text-green-600">
                      {filteredClients.filter(c => c.registrationStatus === 'registered').length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* Unregistered or Prior based on setting */}
            {allowUnregisteredCandidates ? (
              <Card className="border-red-200 bg-red-50/30">
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-100">
                      <UserX className="h-6 w-6 text-red-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Unregistered</p>
                      <p className="text-3xl font-bold text-red-600">
                        {filteredClients.filter(c => c.registrationStatus === 'unregistered').length}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-blue-200 bg-blue-50/30">
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100">
                      <Clock className="h-6 w-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Prior Submissions</p>
                      <p className="text-3xl font-bold text-blue-600">
                        {filteredClients.filter(c => c.registrationStatus === 'prior').length}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      {/* Participants Table */}
      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="text-lg">Participants</CardTitle>
          
          {/* Search */}
          <div className="relative max-w-sm">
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
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchQuery ? 'No participants match your search' : 'No submissions yet'}
            </div>
          ) : (
            <>
              {/* Legend for registration status */}
              {registrationValidationEnabled && (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg flex flex-wrap gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-green-600" />
                    <span className="text-gray-600">Registered</span>
                  </div>
                  {allowUnregisteredCandidates && (
                    <div className="flex items-center gap-2">
                      <UserX className="h-4 w-4 text-red-600" />
                      <span className="text-gray-600">Unregistered (shown in red)</span>
                    </div>
                  )}
                  {!allowUnregisteredCandidates && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-blue-600" />
                      <span className="text-gray-600">Submitted before validation (shown in blue)</span>
                    </div>
                  )}
                </div>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    {registrationValidationEnabled && (
                      <TableHead className="w-12">Status</TableHead>
                    )}
                    {ipWhitelistingEnabled && (
                      <TableHead className="w-12">IP</TableHead>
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
                    // Determine row styling based on registration status only
                    const getRowClass = () => {
                      if (!registrationValidationEnabled) return ''
                      if (client.registrationStatus === 'unregistered') return 'bg-red-50'
                      if (client.registrationStatus === 'prior') return 'bg-blue-50'
                      return ''
                    }
                    
                    const getTextClass = () => {
                      if (!registrationValidationEnabled) return ''
                      if (client.registrationStatus === 'unregistered') return 'text-red-700'
                      if (client.registrationStatus === 'prior') return 'text-blue-700'
                      return ''
                    }
                    
                    return (
                      <TableRow key={client._id} className={getRowClass()}>
                        {registrationValidationEnabled && (
                          <TableCell>
                            {client.registrationStatus === 'registered' && (
                              <UserCheck className="h-4 w-4 text-green-600" title="Registered" />
                            )}
                            {client.registrationStatus === 'unregistered' && (
                              <UserX className="h-4 w-4 text-red-600" title="Unregistered" />
                            )}
                            {client.registrationStatus === 'prior' && (
                              <Clock className="h-4 w-4 text-blue-600" title="Submitted before validation" />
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
                        <TableCell className={`font-medium ${getTextClass()}`}>
                          {client.name || <span className="text-gray-400 italic">N/A</span>}
                        </TableCell>
                        <TableCell className={getTextClass()}>
                          {client.rollNumber || <span className="text-gray-400 italic">N/A</span>}
                        </TableCell>
                        <TableCell className={getTextClass()}>{client.email}</TableCell>
                        <TableCell className="text-center">
                        {(() => {
                          if (!thresholdEnabled) {
                            return (
                              <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-sm font-medium bg-blue-50 text-blue-700">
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
                          <Eye className="h-4 w-4 mr-1" />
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
