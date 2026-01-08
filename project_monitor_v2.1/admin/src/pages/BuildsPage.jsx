import { useState, useEffect } from 'react'
import { Shield, Plus, Check, X, Trash2, RefreshCw } from 'lucide-react'
import { adminAPI } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { Input } from '../components/ui/Input'
import { useToast } from '../components/ui/Toast'
import { Dialog, DialogHeader, DialogTitle, DialogFooter, AlertDialog } from '../components/ui/Dialog'

export default function BuildsPage() {
  const { addToast } = useToast()
  const [builds, setBuilds] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [deleteId, setDeleteId] = useState(null)
  
  const [formData, setFormData] = useState({
    buildHash: '',
    version: '',
    description: ''
  })

  useEffect(() => {
    loadBuilds()
  }, [])

  const loadBuilds = async () => {
    setLoading(true)
    try {
      const response = await adminAPI.getBuilds()
      setBuilds(response.data.builds)
    } catch (error) {
      addToast('Failed to load builds', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleAdd = async () => {
    if (!formData.buildHash.trim() || !formData.version.trim()) {
      addToast('Build hash and version are required', 'error')
      return
    }

    try {
      await adminAPI.addBuild(formData)
      addToast('Build added successfully', 'success')
      setShowAddDialog(false)
      setFormData({ buildHash: '', version: '', description: '' })
      loadBuilds()
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add build', 'error')
    }
  }

  const handleToggle = async (id) => {
    try {
      await adminAPI.toggleBuild(id)
      addToast('Build status updated', 'success')
      loadBuilds()
    } catch (error) {
      addToast('Failed to update build status', 'error')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return

    try {
      await adminAPI.deleteBuild(deleteId)
      addToast('Build deleted successfully', 'success')
      setDeleteId(null)
      loadBuilds()
    } catch (error) {
      addToast('Failed to delete build', 'error')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Shield className="h-6 w-6" />
            Build Integrity
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage approved client build versions
          </p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4" />
          Add Build
        </Button>
      </div>

      {/* Info Card */}
      <Card>
        <CardContent className="p-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-900 mb-2">How Build Integrity Works</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Each official build has a unique hash generated from source code</li>
              <li>• Clients send their build hash with every submission</li>
              <li>• Server rejects submissions from unapproved or modified clients</li>
              <li>• Generate new build hash using: <code className="bg-blue-100 px-1 rounded">python generate_build_hash.py</code></li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Builds Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Approved Builds</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : builds.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No builds registered. Add your first build to enable integrity checking.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Version</TableHead>
                  <TableHead>Build Hash</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {builds.map((build) => (
                  <TableRow key={build._id}>
                    <TableCell className="font-medium">{build.version}</TableCell>
                    <TableCell>
                      <code className="text-xs bg-gray-100 px-2 py-1 rounded font-mono">
                        {build.buildHash.substring(0, 16)}...
                      </code>
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">
                      {build.description || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={build.isActive ? 'success' : 'secondary'}>
                        {build.isActive ? 'Active' : 'Disabled'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {new Date(build.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggle(build._id)}
                        >
                          {build.isActive ? (
                            <X className="h-4 w-4 text-orange-500" />
                          ) : (
                            <Check className="h-4 w-4 text-green-500" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteId(build._id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Build Dialog */}
      <Dialog
        open={showAddDialog}
        onClose={() => {
          setShowAddDialog(false)
          setFormData({ buildHash: '', version: '', description: '' })
        }}
      >
        <DialogHeader>
          <DialogTitle>Add New Build</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 my-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Build Hash *
            </label>
            <Input
              value={formData.buildHash}
              onChange={(e) => setFormData({ ...formData, buildHash: e.target.value })}
              placeholder="e.g., a1b2c3d4e5f6..."
              className="font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Version *
            </label>
            <Input
              value={formData.version}
              onChange={(e) => setFormData({ ...formData, version: e.target.value })}
              placeholder="e.g., 2.1.0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <Input
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="e.g., Production release with IP tracking"
            />
          </div>
        </div>

        <DialogFooter>
          <Button 
            variant="outline" 
            onClick={() => {
              setShowAddDialog(false)
              setFormData({ buildHash: '', version: '', description: '' })
            }}
          >
            Cancel
          </Button>
          <Button onClick={handleAdd}>
            Add Build
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Build?"
        description="This will permanently delete this build version. Clients with this build will no longer be able to submit data."
        confirmText="Delete"
      />
    </div>
  )
}
