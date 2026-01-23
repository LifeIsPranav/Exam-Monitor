import { useState, useEffect } from 'react'
import { Activity, Search, User, Calendar, Filter, FileText, Clock, Eye } from 'lucide-react'
import { adminLogsAPI } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { useToast } from '../components/ui/Toast'
import { Select } from '../components/ui/Select'

export default function AdminLogsPage() {
  const { user } = useAuth()
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState(null)
  const [actions, setActions] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedAction, setSelectedAction] = useState('')
  const [expandedLogId, setExpandedLogId] = useState(null)
  const { addToast } = useToast()

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [actionsRes, statsRes] = await Promise.all([
        adminLogsAPI.getActions(),
        adminLogsAPI.getStats()
      ])
      setActions(actionsRes.data.actions || [])
      setStats(statsRes.data)
      
      // Load logs separately to ensure consistency
      await loadLogs()
    } catch (error) {
      addToast('Failed to load admin logs', 'error')
      setLoading(false)
    }
  }

  const loadLogs = async () => {
    setLoading(true)
    try {
      const params = {}
      if (selectedAction) params.action = selectedAction
      
      const response = await adminLogsAPI.getLogs(params)
      setLogs(response.data.logs || [])
    } catch (error) {
      addToast('Failed to load logs', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLogs()
  }, [selectedAction])

  // Filter logs based on search
  const filteredLogs = logs.filter(log => {
    const adminMatch = log.adminUsername?.toLowerCase().includes(searchQuery.toLowerCase())
    const actionMatch = log.action?.toLowerCase().includes(searchQuery.toLowerCase())
    const detailsMatch = log.details?.toLowerCase().includes(searchQuery.toLowerCase())
    return searchQuery === '' || adminMatch || actionMatch || detailsMatch
  })

  const formatDate = (date) => {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  const getActionLabel = (action) => {
    // Convert action to Start Case
    return action
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight">Activity Logs</h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            View and monitor admin actions (Last 1000 logs)
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading} className="hidden md:flex gap-2">
          {loading && <LoadingSpinner className="h-4 w-4" color="text-current" />}
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid gap-3 md:gap-4 grid-cols-2 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-3 md:p-4">
              <CardTitle className="text-xs md:text-sm font-medium">Total Logs</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-3 md:p-4 pt-0">
              <div className="text-xl md:text-2xl font-bold">{stats.totalLogs}</div>
              <p className="text-[10px] md:text-xs text-muted-foreground">of 1000 max</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-3 md:p-4">
              <CardTitle className="text-xs md:text-sm font-medium">Active Admins</CardTitle>
              <User className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-3 md:p-4 pt-0">
              <div className="text-xl md:text-2xl font-bold">{stats.uniqueAdmins}</div>
              <p className="text-[10px] md:text-xs text-muted-foreground">admins logged</p>
            </CardContent>
          </Card>
          <Card className="col-span-2 md:col-span-1">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-3 md:p-4">
              <CardTitle className="text-xs md:text-sm font-medium">Latest Activity</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-3 md:p-4 pt-0">
              <div className="text-xs md:text-sm font-bold truncate">
                {stats.latestLog ? formatDate(stats.latestLog.createdAt) : 'No logs yet'}
              </div>
              <p className="text-[10px] md:text-xs text-muted-foreground truncate">
                {stats.latestLog ? `by ${stats.latestLog.adminId?.username || 'Unknown'}` : ''}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader className="p-3 md:p-4">
          <CardTitle className="flex items-center gap-2 text-sm md:text-base">
            <Filter className="h-4 w-4 md:h-5 md:w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 md:p-4 pt-0">
          <div className="flex flex-col gap-3 md:flex-row md:gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search admin, action..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="w-full md:w-64">
              <Select
                options={[
                  { value: '', label: 'All Actions' },
                  ...actions.map(action => ({
                    value: action,
                    label: action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
                  }))
                ]}
                value={selectedAction}
                onChange={setSelectedAction}
                placeholder="Filter by action"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card>
        <CardHeader className="p-3 md:p-4">
          <CardTitle className="flex items-center gap-2 text-sm md:text-base">
            <FileText className="h-4 w-4 md:h-5 md:w-5" />
            Activity Logs
          </CardTitle>
          <CardDescription className="text-xs md:text-sm">
            Showing {filteredLogs.length} of {logs.length} logs
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3 md:p-4 pt-0">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner className="h-6 w-6" color="text-gray-500" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Activity className="h-10 w-10 md:h-12 md:w-12 mx-auto mb-4 opacity-50" />
              <p className="text-sm">No activity logs found</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {filteredLogs.map((log) => (
                  <div key={log._id} className="bg-white rounded-lg border border-gray-200 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-gray-900">
                        {getActionLabel(log.action)}
                      </span>
                      <span className="text-[10px] text-gray-500">{formatDate(log.timestamp)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <User className="h-3 w-3 text-muted-foreground" />
                      <span className="font-medium">{log.adminUsername || 'Unknown'}</span>
                    </div>
                    {log.details && (
                      <details className="cursor-pointer">
                        <summary className="text-xs text-primary">View details</summary>
                        <pre className="mt-2 text-[10px] bg-muted p-2 rounded overflow-x-auto whitespace-pre-wrap">
                          {log.details}
                        </pre>
                      </details>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium">Timestamp</th>
                    <th className="text-left py-3 px-2 font-medium">Performer</th>
                    <th className="text-left py-3 px-2 font-medium">Action</th>
                    <th className="text-left py-3 px-2 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log) => (
                    <>
                      <tr key={log._id} className="border-b hover:bg-muted/50">
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span className="text-xs">{formatDate(log.timestamp)}</span>
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">
                              {log.adminUsername || 'Unknown'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <span className="text-sm font-medium text-gray-900">
                            {getActionLabel(log.action)}
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          {log.details ? (
                            <button
                              onClick={() => setExpandedLogId(expandedLogId === log._id ? null : log._id)}
                              className="text-xs text-primary hover:underline"
                            >
                              {expandedLogId === log._id ? 'Hide details' : 'View details'}
                            </button>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </td>
                      </tr>
                      {expandedLogId === log._id && log.details && (
                        <tr key={`${log._id}-details`} className="border-b">
                          <td colSpan={4} className="py-3 px-2 bg-muted/20">
                            <pre className="text-xs bg-white p-3 rounded border overflow-x-auto whitespace-pre-wrap">
                              {log.details}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
