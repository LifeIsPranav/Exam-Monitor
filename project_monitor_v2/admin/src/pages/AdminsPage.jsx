import { useState, useEffect } from 'react'
import { Plus, Trash2, RefreshCw, UserPlus, User, Shield, Search, X, Eye, EyeOff } from 'lucide-react'
import { adminsAPI } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { AlertDialog } from '../components/ui/Dialog'
import { useToast } from '../components/ui/Toast'

export default function AdminsPage() {
  const { user } = useAuth()
  const [admins, setAdmins] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [deleteAdmin, setDeleteAdmin] = useState(null)
  const [selectedAdmin, setSelectedAdmin] = useState(null)
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [editPassword, setEditPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showEditPassword, setShowEditPassword] = useState(false)
  const [creating, setCreating] = useState(false)
  const [updating, setUpdating] = useState(false)
  const { addToast } = useToast()

  useEffect(() => {
    loadAdmins()
  }, [])

  const loadAdmins = async () => {
    setLoading(true)
    try {
      const response = await adminsAPI.getAdmins()
      setAdmins(response.data.admins || [])
    } catch (error) {
      addToast('Failed to load admins', 'error')
    } finally {
      setLoading(false)
    }
  }

  // Filter admins based on search
  const filteredAdmins = admins.filter(admin =>
    admin.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    admin.createdBy.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleCreateAdmin = async (e) => {
    e.preventDefault()
    
    if (!newUsername.trim() || !newPassword.trim()) {
      addToast('Username and password are required', 'error')
      return
    }

    if (newPassword.length < 4) {
      addToast('Password must be at least 4 characters', 'error')
      return
    }

    setCreating(true)
    try {
      await adminsAPI.createAdmin({
        username: newUsername.trim(),
        password: newPassword
      })
      addToast('Admin created successfully', 'success')
      setShowCreateModal(false)
      setNewUsername('')
      setNewPassword('')
      loadAdmins()
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to create admin', 'error')
    } finally {
      setCreating(false)
    }
  }

  const handleUpdateAdmin = async (e) => {
    e.preventDefault()

    if (!editPassword.trim()) {
      addToast('Password is required', 'error')
      return
    }

    if (editPassword.length < 4) {
      addToast('Password must be at least 4 characters', 'error')
      return
    }

    setUpdating(true)
    try {
      await adminsAPI.updateAdmin(selectedAdmin._id, {
        password: editPassword
      })
      addToast('Admin password updated successfully', 'success')
      setShowEditModal(false)
      setSelectedAdmin(null)
      setEditPassword('')
      loadAdmins()
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to update admin', 'error')
    } finally {
      setUpdating(false)
    }
  }

  const handleToggleActive = async (admin) => {
    try {
      await adminsAPI.updateAdmin(admin._id, {
        isActive: !admin.isActive
      })
      addToast(`Admin ${admin.isActive ? 'deactivated' : 'activated'} successfully`, 'success')
      loadAdmins()
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to update admin', 'error')
    }
  }

  const handleDeleteAdmin = async () => {
    if (!deleteAdmin) return

    try {
      await adminsAPI.deleteAdmin(deleteAdmin._id)
      addToast('Admin deleted successfully', 'success')
      setDeleteAdmin(null)
      loadAdmins()
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to delete admin', 'error')
    }
  }

  const openEditModal = (admin) => {
    setSelectedAdmin(admin)
    setEditPassword('')
    setShowEditPassword(false)
    setShowEditModal(true)
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'Never'
    return new Date(dateString).toLocaleString()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Management</h1>
          <p className="text-gray-500 mt-1">Manage admin accounts for the monitoring system</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={loadAdmins} variant="outline" disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={() => {
            setNewUsername('')
            setNewPassword('')
            setShowPassword(false)
            setShowCreateModal(true)
          }}>
            <UserPlus className="h-4 w-4 mr-2" />
            Add Admin
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 rounded-lg">
                <User className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Admins</p>
                <p className="text-2xl font-bold">{admins.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-100 rounded-lg">
                <Shield className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Active Admins</p>
                <p className="text-2xl font-bold">{admins.filter(a => a.isActive).length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-yellow-100 rounded-lg">
                <Shield className="h-6 w-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">You are logged in as</p>
                <p className="text-lg font-bold flex items-center gap-2">
                  {user?.username}
                  {user?.role === 'superadmin' && (
                    <Badge variant="warning">Super</Badge>
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Admins List */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <CardTitle>All Admins</CardTitle>
              <CardDescription>
                {admins.length} admin{admins.length !== 1 ? 's' : ''} registered
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search admins..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2"
                >
                  <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                </button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredAdmins.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchQuery ? 'No admins found matching your search' : 'No admins found'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Username</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Status</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Created By</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Created At</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Last Login</th>
                    <th className="text-right py-3 px-4 font-medium text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAdmins.map((admin) => (
                    <tr key={admin._id} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-gray-400" />
                          <span className="font-medium">{admin.username}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={admin.isActive ? 'success' : 'destructive'}>
                          {admin.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-gray-600">{admin.createdBy}</td>
                      <td className="py-3 px-4 text-gray-600 text-sm">{formatDate(admin.createdAt)}</td>
                      <td className="py-3 px-4 text-gray-600 text-sm">{formatDate(admin.lastLogin)}</td>
                      <td className="py-3 px-4">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(admin)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant={admin.isActive ? 'outline' : 'default'}
                            size="sm"
                            onClick={() => handleToggleActive(admin)}
                          >
                            {admin.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setDeleteAdmin(admin)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Admin Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="p-6">
              <h2 className="text-xl font-bold mb-4">Create New Admin</h2>
              <form onSubmit={handleCreateAdmin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Username
                  </label>
                  <Input
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Enter username"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4 text-gray-400" />
                      ) : (
                        <Eye className="h-4 w-4 text-gray-400" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Minimum 4 characters</p>
                </div>
                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={creating}>
                    {creating ? 'Creating...' : 'Create Admin'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Admin Modal */}
      {showEditModal && selectedAdmin && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="p-6">
              <h2 className="text-xl font-bold mb-4">Edit Admin: {selectedAdmin.username}</h2>
              <form onSubmit={handleUpdateAdmin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <Input
                      type={showEditPassword ? 'text' : 'password'}
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                      placeholder="Enter new password"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword(!showEditPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                    >
                      {showEditPassword ? (
                        <EyeOff className="h-4 w-4 text-gray-400" />
                      ) : (
                        <Eye className="h-4 w-4 text-gray-400" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Minimum 4 characters</p>
                </div>
                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowEditModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={updating}>
                    {updating ? 'Updating...' : 'Update Password'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deleteAdmin}
        onClose={() => setDeleteAdmin(null)}
        onConfirm={handleDeleteAdmin}
        title="Delete Admin"
        description={`Are you sure you want to delete the admin "${deleteAdmin?.username}"? This action cannot be undone.`}
        confirmText="Delete"
        confirmVariant="destructive"
      />
    </div>
  )
}
