import { useState, useEffect } from 'react'
import { Activity, Search, RefreshCw, User, Calendar, Filter, FileText, Clock } from 'lucide-react'
import { adminLogsAPI } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'

export default function AdminLogsPage() {
  const { user } = useAuth()
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState(null)
  const [actions, setActions] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedAction, setSelectedAction] = useState('')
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

  const getActionBadgeVariant = (action) => {
    if (action.includes('create')) return 'success'
    if (action.includes('delete') || action.includes('clear')) return 'error'
    if (action.includes('update')) return 'warning'
    if (action.includes('activated')) return 'success'
    if (action.includes('deactivated')) return 'error'
    if (action.includes('role_changed')) return 'warning'
    return 'default'
  }

  const getActionLabel = (action) => {
    const labels = {
      'login': 'Logged In',
      'logout': 'Logged Out',
      'admin_created': 'Created Admin',
      'admin_updated': 'Updated Admin',
      'admin_deleted': 'Deleted Admin',
      'admin_activated': 'Activated Admin',
      'admin_deactivated': 'Deactivated Admin',
      'admin_role_changed': 'Elevated/Demoted Admin',
      'admin_password_changed': 'Changed Password',
      'flaglist_added': 'Added to Flaglist',
      'flaglist_removed': 'Removed from Flaglist',
      'flaglist_imported': 'Imported Flaglist',
      'settings_updated': 'Updated Settings',
      'ip_added': 'Added IP',
      'ip_removed': 'Removed IP',
      'registration_added': 'Added Registration',
      'registration_removed': 'Removed Registration',
    }
    return labels[action] || action.replace(/_/g, ' ')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Admin Activity Logs</h2>
          <p className="text-muted-foreground">
            View and monitor admin actions (Last 1000 logs)
          </p>
        </div>
        <Button onClick={loadData} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Logs</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalLogs}</div>
              <p className="text-xs text-muted-foreground">of 1000 max entries</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Admins</CardTitle>
              <User className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.uniqueAdmins}</div>
              <p className="text-xs text-muted-foreground">admins with logged actions</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Latest Activity</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-sm font-bold">
                {stats.latestLog ? formatDate(stats.latestLog.createdAt) : 'No logs yet'}
              </div>
              <p className="text-xs text-muted-foreground">
                {stats.latestLog ? `by ${stats.latestLog.adminId?.username || 'Unknown'}` : ''}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4 md:flex-row">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by admin, action, or resource..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="w-full md:w-48">
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={selectedAction}
                onChange={(e) => setSelectedAction(e.target.value)}
              >
                <option value="">All Actions</option>
                {actions.map(action => (
                  <option key={action} value={action}>
                    {action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Activity Logs
          </CardTitle>
          <CardDescription>
            Showing {filteredLogs.length} of {logs.length} logs
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No activity logs found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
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
                        <Badge variant={getActionBadgeVariant(log.action)}>
                          {getActionLabel(log.action)}
                        </Badge>
                      </td>
                      <td className="py-3 px-2">
                        {log.details ? (
                          <details className="cursor-pointer">
                            <summary className="text-xs text-primary hover:underline">
                              View details
                            </summary>
                            <pre className="mt-2 text-xs bg-muted p-2 rounded overflow-x-auto max-w-md whitespace-pre-wrap">
                              {log.details}
                            </pre>
                          </details>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
