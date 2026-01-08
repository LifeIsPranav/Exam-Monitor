import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  RefreshCw,
  Eye,
  Search,
  X,
  Users,
  AlertTriangle,
  ChevronDown
} from 'lucide-react'
import { adminAPI, settingsAPI } from '../lib/api'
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
  const { addToast } = useToast()

  useEffect(() => {
    loadData()
    loadThresholds()
  }, [])

  const loadThresholds = async () => {
    try {
      const response = await settingsAPI.getSettings()
      setThresholdEnabled(response.data.thresholdEnabled || false)
      setThresholdWindows(response.data.thresholdWindows || 1)
      setThresholdMac(response.data.thresholdMac || 1)
    } catch (error) {
      console.error('Failed to load threshold settings:', error)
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
    const platformMap = new Map() // Track if client has any Mac submissions
    
    // Count submissions and flagged items per email
    for (const sub of submissions) {
      countMap.set(sub.email, (countMap.get(sub.email) || 0) + 1)
      
      // Check if this is a Mac submission
      if (sub.buildHash === 'MAC_WEB_CLIENT_v2.2') {
        platformMap.set(sub.email, 'mac')
      } else if (!platformMap.has(sub.email)) {
        platformMap.set(sub.email, 'windows')
      }
      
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
    for (const sub of sorted) {
      if (!clientMap.has(sub.email)) {
        clientMap.set(sub.email, {
          ...sub,
          submissionCount: countMap.get(sub.email) || 1,
          totalFlagged: flaggedMap.get(sub.email) || 0,
          platform: platformMap.get(sub.email) || 'windows'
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

      {/* Stats */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Participants</p>
              <p className="text-2xl font-bold">{filteredClients.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>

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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Roll Number</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="text-center">Total Submissions</TableHead>
                    <TableHead className="text-center">Total Flagged</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedClients.map((client) => (
                    <TableRow key={client._id}>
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
                  ))}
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
