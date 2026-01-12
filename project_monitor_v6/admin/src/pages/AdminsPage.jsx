import { useState, useEffect } from 'react'
import { Plus, Trash2, UserPlus, User, Shield, Search, X, Eye, EyeOff, Lock, Zap } from 'lucide-react'
import { adminsAPI } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { AlertDialog } from '../components/ui/Dialog'
import { useToast } from '../components/ui/Toast'
import { getErrorMessage } from '../utils/errorHandler'

export default function AdminsPage() {
  const { user } = useAuth()
  const [admins, setAdmins] = useState([])
  const [loading, setLoading] = useState(true)
  const [canWrite, setCanWrite] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [deleteAdmin, setDeleteAdmin] = useState(null)
  const [selectedAdmin, setSelectedAdmin] = useState(null)
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newContact, setNewContact] = useState('')
  const [newAuthority, setNewAuthority] = useState('')
  const [editPassword, setEditPassword] = useState('')
  const [editRole, setEditRole] = useState('admin')
  const [editContact, setEditContact] = useState('')
  const [editAuthority, setEditAuthority] = useState('')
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
      setCanWrite(response.data.canWrite || false)
    } catch (error) {
      addToast('Failed to load admins', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = async () => {
    setLoading(true)
    try {
      const response = await adminsAPI.getAdmins()
      setAdmins(response.data.admins || [])
      setCanWrite(response.data.canWrite || false)
      addToast('Data refreshed', 'success')
    } catch (error) {
      addToast('Failed to refresh data', 'error')
    } finally {
      setLoading(false)
    }
  }

  // Filter admins based on search
  const filteredAdmins = admins.filter(admin =>
    admin.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    admin.createdBy.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (admin.contact && admin.contact.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (admin.authority && admin.authority.toLowerCase().includes(searchQuery.toLowerCase()))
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
      const response = await adminsAPI.createAdmin({
        username: newUsername.trim(),
        password: newPassword,
        contact: newContact.trim(),
        authority: newAuthority.trim()
      })
      const newAdmin = response.data.admin || {
        _id: Date.now().toString(),
        username: newUsername.trim(),
        contact: newContact.trim(),
        authority: newAuthority.trim(),
        role: 'admin',
        isActive: true,
        createdBy: user?.username || 'System',
        createdAt: new Date().toISOString()
      }
      
      // Add to state instead of reloading
      setAdmins(prev => [...prev, newAdmin])
      
      addToast('Admin created successfully', 'success')
      setShowCreateModal(false)
      setNewUsername('')
      setNewPassword('')
      setNewContact('')
      setNewAuthority('')
    } catch (error) {
      addToast(getErrorMessage(error, 'Failed to create admin'), 'error')
    } finally {
      setCreating(false)
    }
  }

  const handleUpdateAdmin = async (e) => {
    e.preventDefault()

    // Password is optional, but if provided must be at least 4 chars
    if (editPassword.trim() && editPassword.length < 4) {
      addToast('Password must be at least 4 characters', 'error')
      return
    }

    setUpdating(true)
    try {
      const updateData = {
        role: editRole,
        contact: editContact.trim(),
        authority: editAuthority.trim()
      }
      
      // Only include password if it was changed
      if (editPassword.trim()) {
        updateData.password = editPassword
      }

      const response = await adminsAPI.updateAdmin(selectedAdmin._id, updateData)
      const updatedAdmin = response.data.admin || {
        ...selectedAdmin,
        ...updateData
      }
      
      // Update in state instead of reloading
      setAdmins(prev => prev.map(admin => 
        admin._id === selectedAdmin._id ? updatedAdmin : admin
      ))
      
      addToast('Admin updated successfully', 'success')
      setShowEditModal(false)
      setSelectedAdmin(null)
      setEditPassword('')
      setEditRole('admin')
      setEditContact('')
      setEditAuthority('')
    } catch (error) {
      addToast(getErrorMessage(error, 'Failed to update admin'), 'error')
    } finally {
      setUpdating(false)
    }
  }

  const handleToggleActive = async (admin) => {
    const newStatus = !admin.isActive
    
    // Optimistic update
    setAdmins(prev => prev.map(a => 
      a._id === admin._id ? { ...a, isActive: newStatus } : a
    ))
    
    try {
      await adminsAPI.updateAdmin(admin._id, {
        isActive: newStatus
      })
      addToast(`Admin ${newStatus ? 'enabled' : 'disabled'} successfully`, 'success')
    } catch (error) {
      // Rollback on error
      setAdmins(prev => prev.map(a => 
        a._id === admin._id ? { ...a, isActive: admin.isActive } : a
      ))
      addToast(getErrorMessage(error, 'Failed to update admin'), 'error')
    }
  }

  const handleDeleteAdmin = async () => {
    if (!deleteAdmin) return

    try {
      await adminsAPI.deleteAdmin(deleteAdmin._id)
      
      // Remove from state instead of reloading
      setAdmins(prev => prev.filter(admin => admin._id !== deleteAdmin._id))
      
      addToast('Admin deleted successfully', 'success')
      setDeleteAdmin(null)
    } catch (error) {
      addToast(getErrorMessage(error, 'Failed to delete admin'), 'error')
    }
  }

  const openEditModal = (admin) => {
    setSelectedAdmin(admin)
    setEditPassword('')
    setEditRole(admin.role || 'admin')
    setEditContact(admin.contact || '')
    setEditAuthority(admin.authority || '')
    setShowEditPassword(false)
    setShowEditModal(true)
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'Never'
    return new Date(dateString).toLocaleString()
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Read-Only Banner */}
      {!canWrite && !loading && (
        <div className="flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm md:text-base">View Only Mode</p>
            <p className="text-xs md:text-sm text-amber-700 md:hidden">Only admin can make changes</p>
            <p className="text-xs md:text-sm text-amber-700 hidden md:block">You can search and view admin accounts, but only Platform Administrators can manage them.</p>
          </div>
          <Lock className="h-4 w-4 text-amber-600 hidden md:block" />
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 md:gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Admin Management</h1>
          <p className="text-xs md:text-sm text-gray-500 mt-1">Manage admin accounts</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Button onClick={handleRefresh} variant="outline" disabled={loading} className="hidden md:flex gap-2">
            {loading ? <LoadingSpinner className="h-4 w-4" color="text-current" /> : null}
            Refresh
          </Button>
          {canWrite && (
            <Button onClick={() => {
              setNewUsername('')
              setNewPassword('')
              setShowPassword(false)
              setShowCreateModal(true)
            }} className="flex-1 sm:flex-none">
              <UserPlus className="h-4 w-4" />
              <span className="hidden sm:inline ml-2">Add Admin</span>
            </Button>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
        <Card>
          <CardContent className="p-3 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
              <div className="p-2 md:p-3 bg-blue-100 rounded-lg w-fit">
                <User className="h-5 w-5 md:h-6 md:w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-gray-500">Total Admins</p>
                <p className="text-xl md:text-2xl font-bold">{admins.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
              <div className="p-2 md:p-3 bg-green-100 rounded-lg w-fit">
                <Shield className="h-5 w-5 md:h-6 md:w-6 text-green-600" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-gray-500">Active Admins</p>
                <p className="text-xl md:text-2xl font-bold">{admins.filter(a => a.isActive).length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="hidden md:block col-span-2 md:col-span-1">
          <CardContent className="p-3 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
              <div className="p-2 md:p-3 bg-yellow-100 rounded-lg w-fit">
                <Shield className="h-5 w-5 md:h-6 md:w-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-gray-500">You are logged in as</p>
                <p className="text-base md:text-lg font-bold flex items-center gap-2">
                  {user?.username}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Admins List */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 md:gap-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <CardTitle className="text-base md:text-lg">All Admins</CardTitle>
                <CardDescription className="text-xs md:text-sm">
                  {admins.length} admin{admins.length !== 1 ? 's' : ''} registered
                </CardDescription>
              </div>
            </div>
            <div className="relative w-full">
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
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1"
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
              <LoadingSpinner className="h-8 w-8" color="text-blue-500" />
            </div>
          ) : filteredAdmins.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              {searchQuery ? 'No admins found matching your search' : 'No admins found'}
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {filteredAdmins.map((admin) => (
                  <div key={admin._id} className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        {admin.role === 'platform_admin' ? (
                          <Zap className="h-4 w-4 text-blue-500" fill="currentColor" />
                        ) : (
                          <Zap className="h-4 w-4 text-blue-500" />
                        )}
                        <div>
                          <span className="font-medium text-sm">{admin.username}</span>
                        </div>
                      </div>
                      <Badge variant={admin.isActive ? 'success' : 'destructive'} size="sm" className="min-w-[60px] text-center">
                        {admin.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-gray-500">Contact:</span>
                        <span className="ml-1 text-gray-700">{admin.contact || '-'}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Authority:</span>
                        <span className="ml-1 text-gray-700">{admin.authority || '-'}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-gray-500">Created by:</span>
                        <span className="ml-1 text-gray-700">{admin.createdBy}</span>
                      </div>
                    </div>
                    
                    {canWrite && (
                      <div className="flex gap-2 pt-2 border-t border-gray-100">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(admin)}
                          className="flex-1 text-xs"
                        >
                          Edit
                        </Button>
                        <Button
                          variant={admin.isActive ? 'outline' : 'default'}
                          size="sm"
                          onClick={() => handleToggleActive(admin)}
                          className="flex-1 text-xs min-w-[80px]"
                        >
                          {admin.isActive ? 'Disable' : 'Enable'}
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeleteAdmin(admin)}
                          className="text-xs"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Username</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Status</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Contact</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Authority</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">Created By</th>
                    <th className="text-right py-3 px-4 font-medium text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAdmins.map((admin) => (
                    <tr key={admin._id} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {admin.role === 'platform_admin' ? (
                            <Zap className="h-4 w-4 text-blue-500" fill="currentColor" />
                          ) : (
                            <Zap className="h-4 w-4 text-blue-500" />
                          )}
                          <span className="font-medium">{admin.username}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={admin.isActive ? 'success' : 'destructive'} className="min-w-[60px] text-center">
                          {admin.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-gray-600">{admin.contact || '-'}</td>
                      <td className="py-3 px-4 text-gray-600">{admin.authority || '-'}</td>
                      <td className="py-3 px-4 text-gray-600">{admin.createdBy}</td>
                      <td className="py-3 px-4">
                        {canWrite ? (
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
                              className="min-w-[80px]"
                            >
                              {admin.isActive ? 'Disable' : 'Enable'}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setDeleteAdmin(admin)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex justify-end">
                            <span className="text-xs text-gray-400 italic">View only</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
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
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Contact Information
                  </label>
                  <Input
                    value={newContact}
                    onChange={(e) => setNewContact(e.target.value)}
                    placeholder="Phone number or email"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Authority
                  </label>
                  <Input
                    value={newAuthority}
                    onChange={(e) => setNewAuthority(e.target.value)}
                    placeholder="e.g., Principal, Coordinator, etc."
                  />
                  <p className="text-xs text-gray-500 mt-1">Organizational role or position</p>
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
                {/* Role Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Admin Role
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                      <input
                        type="radio"
                        name="role"
                        value="admin"
                        checked={editRole === 'admin'}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="h-4 w-4 text-blue-600"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">Normal Admin</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Read-only access by default.
                        </p>
                      </div>
                    </label>
                    <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                      <input
                        type="radio"
                        name="role"
                        value="platform_admin"
                        checked={editRole === 'platform_admin'}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="h-4 w-4 text-purple-600"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">Platform Administrator</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Full access to all features and privileges.
                        </p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Contact Information */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Contact Information
                  </label>
                  <Input
                    value={editContact}
                    onChange={(e) => setEditContact(e.target.value)}
                    placeholder="Phone number or email"
                  />
                </div>

                {/* Authority */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Authority
                  </label>
                  <Input
                    value={editAuthority}
                    onChange={(e) => setEditAuthority(e.target.value)}
                    placeholder="e.g., Principal, Coordinator, etc."
                  />
                  <p className="text-xs text-gray-500 mt-1">Organizational role or position</p>
                </div>

                {/* Password Change (Optional) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    New Password (Optional)
                  </label>
                  <div className="relative">
                    <Input
                      type={showEditPassword ? 'text' : 'password'}
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                      placeholder="Leave empty to keep current password"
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
                  <p className="text-xs text-gray-500 mt-1">Minimum 4 characters if changing</p>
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
                    {updating ? 'Updating...' : 'Save Changes'}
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
