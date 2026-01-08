import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  RefreshCw,
  Eye,
  Search,
  X,
  Users
} from 'lucide-react'
import { adminAPI } from '../lib/api'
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
  const { addToast } = useToast()

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const response = await adminAPI.getSubmissions({ limit: 500 })
      setSubmissions(response.data.submissions)
    } catch (error) {
      addToast('Failed to load data', 'error')
    } finally {
      setLoading(false)
    }
  }

  // Get unique clients by email (latest submission per email)
  const getUniqueClients = () => {
    const clientMap = new Map()
    
    // Sort by timestamp descending to get latest first
    const sorted = [...submissions].sort((a, b) => 
      new Date(b.timestamp) - new Date(a.timestamp)
    )
    
    // Keep only the latest submission per email
    for (const sub of sorted) {
      if (!clientMap.has(sub.email)) {
        clientMap.set(sub.email, sub)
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Roll Number</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClients.map((client) => (
                  <TableRow key={client._id}>
                    <TableCell className="font-medium">
                      {client.name || <span className="text-gray-400 italic">N/A</span>}
                    </TableCell>
                    <TableCell>
                      {client.rollNumber || <span className="text-gray-400 italic">N/A</span>}
                    </TableCell>
                    <TableCell>{client.email}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/submission/${client._id}`)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View Submission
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
