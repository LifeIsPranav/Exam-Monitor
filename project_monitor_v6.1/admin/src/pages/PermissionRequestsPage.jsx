import { useState, useEffect } from 'react'
import { Key, Search, User, Calendar, Check, X, Clock, Shield, Globe, Users, Eye, Wifi } from 'lucide-react'
import { permissionRequestsAPI } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Dialog, AlertDialog } from '../components/ui/Dialog'
import { useToast } from '../components/ui/Toast'
import { Select } from '../components/ui/Select'

export default function PermissionRequestsPage() {
  const { user } = useAuth()
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedStatus, setSelectedStatus] = useState('')
  const [selectedType, setSelectedType] = useState('')
  const [pendingCount, setPendingCount] = useState(0)
  const [reviewModal, setReviewModal] = useState(null)
  const [reviewNotes, setReviewNotes] = useState('')
  const [processing, setProcessing] = useState(false)
  const { addToast } = useToast()

  useEffect(() => {
    loadRequests()
  }, [])

  const loadRequests = async () => {
    setLoading(true)
    try {
      const params = {}
      if (selectedStatus) params.status = selectedStatus
      if (selectedType) params.permissionType = selectedType
      
      // Efficiently load both requests and pending count in parallel
      const [requestsResponse, countResponse] = await Promise.all([
        permissionRequestsAPI.getRequests(params),
        permissionRequestsAPI.getPendingCount()
      ])
      
      const requestsData = requestsResponse.data || []
      setRequests(requestsData)
      setPendingCount(countResponse.data.count || 0)
    } catch (error) {
      addToast('Failed to load permission requests', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = async () => {
    setLoading(true)
    try {
      const params = {}
      if (selectedStatus) params.status = selectedStatus
      if (selectedType) params.permissionType = selectedType
      
      const [requestsResponse, countResponse] = await Promise.all([
        permissionRequestsAPI.getRequests(params),
        permissionRequestsAPI.getPendingCount()
      ])
      
      setRequests(requestsResponse.data || [])
      setPendingCount(countResponse.data.count || 0)
      addToast('Permission requests refreshed successfully', 'success')
    } catch (error) {
      addToast('Failed to refresh permission requests', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!loading) {
      loadRequests()
    }
  }, [selectedStatus, selectedType])

  const handleReview = async (status) => {
    if (!reviewModal) return
    
    setProcessing(true)
    // Store original request for rollback
    const originalRequest = reviewModal
    
    // Optimistic update
    const updatedRequest = {
      ...reviewModal,
      status,
      reviewNotes,
      reviewedBy: user?.username || 'System',
      reviewedAt: new Date().toISOString()
    }
    
    setRequests(prev => prev.map(req => 
      req._id === reviewModal._id ? updatedRequest : req
    ))
    
    // Update pending count if status changed to approved/denied
    if (status === 'approved' || status === 'denied') {
      setPendingCount(prev => Math.max(0, prev - 1))
    }
    
    try {
      await permissionRequestsAPI.reviewRequest(reviewModal._id, {
        status,
        reviewNotes
      })
      
      addToast(`Permission request ${status}`, 'success')
      setReviewModal(null)
      setReviewNotes('')
    } catch (error) {
      // Rollback on error
      setRequests(prev => prev.map(req => 
        req._id === reviewModal._id ? originalRequest : req
      ))
      
      if (status === 'approved' || status === 'denied') {
        setPendingCount(prev => prev + 1)
      }
      
      addToast(error.response?.data?.error || 'Failed to process request', 'error')
    } finally {
      setProcessing(false)
    }
  }

  const handleRevokePermission = async (adminId, permissionType, requestId) => {
    // Store original request for rollback
    const originalRequest = requests.find(req => req._id === requestId)
    if (!originalRequest) return
    
    // Optimistic update
    const updatedRequest = {
      ...originalRequest,
      status: 'revoked',
      revokedAt: new Date().toISOString(),
      revokedBy: user?.username || 'System'
    }
    
    setRequests(prev => prev.map(req => 
      req._id === requestId ? updatedRequest : req
    ))
    
    try {
      await permissionRequestsAPI.revokePermission(adminId, { permissionType, requestId })
      addToast('Permission revoked successfully', 'success')
    } catch (error) {
      // Rollback on error
      setRequests(prev => prev.map(req => 
        req._id === requestId ? originalRequest : req
      ))
      addToast(error.response?.data?.error || 'Failed to revoke permission', 'error')
    }
  }

  // Filter requests based on search
  const filteredRequests = requests.filter(request => {
    const adminMatch = (request.requestedByUsername || request.requestedBy?.username || '').toLowerCase().includes(searchQuery.toLowerCase())
    const typeMatch = request.permissionType?.toLowerCase().includes(searchQuery.toLowerCase())
    return searchQuery === '' || adminMatch || typeMatch
  })

  const formatDate = (date) => {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case 'approved': return 'success'
      case 'denied': return 'error'
      case 'pending': return 'warning'
      case 'revoked': return 'default'
      default: return 'default'
    }
  }

  const getPermissionTypeIcon = (type) => {
    switch (type) {
      case 'ip_whitelist': return <Globe className="h-4 w-4" />
      case 'registrations': return <Users className="h-4 w-4" />
      case 'bssid_pool': return <Wifi className="h-4 w-4" />
      default: return <Key className="h-4 w-4" />
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            Permission Requests
            {pendingCount > 0 && (
              <Badge variant="warning">{pendingCount} pending</Badge>
            )}
          </h2>
          <p className="text-muted-foreground">
            Review and manage permission requests from admins
          </p>
        </div>
        <Button variant="outline" onClick={handleRefresh} disabled={loading}>
          {loading ? <LoadingSpinner className="h-4 w-4 mr-2" color="text-current" /> : null}
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {requests.filter(r => r.status === 'pending').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <Check className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {requests.filter(r => r.status === 'approved').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Denied</CardTitle>
            <X className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {requests.filter(r => r.status === 'denied').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <Key className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{requests.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 md:flex-row">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by admin or permission type..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="w-full md:w-48">
              <Select
                options={[
                  { value: '', label: 'All Statuses' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'denied', label: 'Denied' },
                  { value: 'revoked', label: 'Revoked' }
                ]}
                value={selectedStatus}
                onChange={setSelectedStatus}
                placeholder="Filter by status"
              />
            </div>
            <div className="w-full md:w-48">
              <Select
                options={[
                  { value: '', label: 'All Types' },
                  { value: 'ip_whitelist', label: 'IP Whitelist' },
                  { value: 'registrations', label: 'Registrations' },
                  { value: 'bssid_pool', label: 'BSSID Pools' }
                ]}
                value={selectedType}
                onChange={setSelectedType}
                placeholder="Filter by type"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Requests Table */}
      <Card>
        <CardHeader>
          <CardTitle>Permission Requests</CardTitle>
          <CardDescription>
            Showing {filteredRequests.length} of {requests.length} requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner size="md" />
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Key className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No permission requests found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium">Admin</th>
                    <th className="text-left py-3 px-2 font-medium">Permission</th>
                    <th className="text-left py-3 px-2 font-medium">Type</th>
                    <th className="text-left py-3 px-2 font-medium">Status</th>
                    <th className="text-left py-3 px-2 font-medium">Requested</th>
                    <th className="text-left py-3 px-2 font-medium">Notes</th>
                    <th className="text-left py-3 px-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map((request) => (
                    <tr key={request._id} className="border-b hover:bg-muted/50">
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">
                            {request.requestedByUsername || request.requestedBy?.username || 'Unknown'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          {getPermissionTypeIcon(request.permissionType)}
                          <span>
                            {request.permissionType === 'ip_whitelist' ? 'IP Whitelist' : request.permissionType === 'bssid_pool' ? 'BSSID Pools' : 'Registrations'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <Badge variant={request.actionType === 'full_access' ? 'info' : 'default'}>
                          {request.actionType === 'full_access' ? 'Full Access' : request.actionType || 'One-time'}
                        </Badge>
                      </td>
                      <td className="py-3 px-2">
                        <Badge variant={getStatusBadgeVariant(request.status)}>
                          {request.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-2 text-muted-foreground text-xs">
                        {formatDate(request.createdAt)}
                      </td>
                      <td className="py-3 px-2">
                        {request.reviewNotes ? (
                          <span className="text-sm text-muted-foreground truncate max-w-[200px] block">
                            {request.reviewNotes}
                          </span>
                        ) : request.reason ? (
                          <span className="text-sm text-muted-foreground truncate max-w-[200px] block">
                            {request.reason}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        {request.status === 'pending' ? (
                          <Button
                            size="sm"
                            onClick={() => setReviewModal(request)}
                          >
                            Review
                          </Button>
                        ) : request.status === 'approved' && request.actionType === 'full_access' ? (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleRevokePermission(request.requestedBy?._id || request.requestedBy, request.permissionType, request._id)}
                          >
                            Revoke
                          </Button>
                        ) : request.status === 'revoked' ? (
                          <span className="text-xs text-muted-foreground">
                            Revoked
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {request.reviewedBy && `by ${request.reviewedBy}`}
                          </span>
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

      {/* Review Modal */}
      <Dialog
        open={!!reviewModal}
        onOpenChange={(open) => {
          if (!open) {
            setReviewModal(null)
            setReviewNotes('')
          }
        }}
        title="Review Permission Request"
        description={`Review request from ${reviewModal?.requestedByUsername || reviewModal?.requestedBy?.username} for ${reviewModal?.permissionType === 'ip_whitelist' ? 'IP Whitelist' : reviewModal?.permissionType === 'bssid_pool' ? 'BSSID Pools' : 'Registrations'} access`}
      >
        {reviewModal && (
          <div className="space-y-4">
            <div className="bg-muted p-4 rounded-lg space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Admin:</span>
                <span className="font-medium">{reviewModal.requestedByUsername || reviewModal.requestedBy?.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Permission:</span>
                <span>{reviewModal.permissionType === 'ip_whitelist' ? 'IP Whitelist' : reviewModal.permissionType === 'bssid_pool' ? 'BSSID Pools' : 'Registrations'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Request Type:</span>
                <Badge variant={reviewModal.actionType === 'full_access' ? 'info' : 'default'}>
                  {reviewModal.actionType === 'full_access' ? 'Full Access' : reviewModal.actionType || 'One-time'}
                </Badge>
              </div>
              {reviewModal.reason && (
                <div className="pt-2 border-t">
                  <span className="text-muted-foreground block mb-1">Reason:</span>
                  <p className="text-sm">{reviewModal.reason}</p>
                </div>
              )}
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">
                Review Notes (optional)
              </label>
              <textarea
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Add any notes about this decision..."
              />
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setReviewModal(null)
                  setReviewNotes('')
                }}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => handleReview('denied')}
                disabled={processing}
              >
                <X className="h-4 w-4 mr-2" />
                Deny
              </Button>
              <Button
                onClick={() => handleReview('approved')}
                disabled={processing}
              >
                <Check className="h-4 w-4 mr-2" />
                Approve
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
