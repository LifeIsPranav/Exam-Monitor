import { useState, useEffect } from 'react'
import { Shield, Plus, Check, X, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react'
import { adminAPI } from '../lib/api'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { useToast } from '../components/ui/Toast'
import { Dialog, DialogHeader, DialogTitle, DialogFooter, AlertDialog } from '../components/ui/Dialog'

export default function BuildsPage() {
  const { addToast } = useToast()
  const [builds, setBuilds] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [deleteId, setDeleteId] = useState(null)
  const [enablingAll, setEnablingAll] = useState(false)
  const [allowAllBuilds, setAllowAllBuilds] = useState(false)
  
  const [formData, setFormData] = useState({
    buildHash: '',
    version: '',
    description: '',
    platform: 'both'
  })

  const platformOptions = [
    { value: 'windows', label: 'Windows' },
    { value: 'darwin', label: 'macOS' },
    { value: 'both', label: 'Both (Windows & macOS)' }
  ]

  useEffect(() => {
    loadBuilds()
  }, [])

  const loadBuilds = async () => {
    setLoading(true)
    try {
      const response = await adminAPI.getBuilds()
      setBuilds(response.data.builds)
      setAllowAllBuilds(response.data.allowAllBuilds || false)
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
      setFormData({ buildHash: '', version: '', description: '', platform: 'both' })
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

  const handleEnableAll = async () => {
    setEnablingAll(true)
    try {
      const response = await adminAPI.enableAllBuilds()
      setAllowAllBuilds(response.data.allowAllBuilds)
      addToast(response.data.message, 'success')
      loadBuilds()
    } catch (error) {
      addToast('Failed to toggle allow all builds', 'error')
    } finally {
      setEnablingAll(false)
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
        <div className="flex gap-2">
          <Button 
            variant={allowAllBuilds ? "destructive" : "default"}
            onClick={handleEnableAll}
            disabled={enablingAll}
            className={allowAllBuilds ? "bg-orange-600 hover:bg-orange-700" : ""}
          >
            {enablingAll ? (
              <LoadingSpinner className="h-4 w-4" color="text-white" />
            ) : allowAllBuilds ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {allowAllBuilds ? 'Disable Allow All' : 'Allow All Builds'}
          </Button>
          <Button onClick={() => setShowAddDialog(true)}>
            <Plus className="h-4 w-4" />
            Add Build
          </Button>
        </div>
      </div>

      {/* Global Status Banner */}
      {allowAllBuilds && (
        <Card className="border-orange-300 bg-orange-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-orange-900 mb-1">
                  Build Verification Disabled
                </h3>
                <p className="text-sm text-orange-800">
                  All client builds are currently allowed to submit data, regardless of their build hash. 
                  Individual build settings below have no effect while this mode is active.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info Card */}
      <Card>
        <CardContent className="p-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-900 mb-2">How Build Integrity Works</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Each official build has a unique hash generated from source code</li>
              <li>• Clients send their build hash with every submission</li>
              <li>• Server rejects submissions from unapproved or modified clients</li>
              {/* <li>• Generate new build hash using: <code className="bg-blue-100 px-1 rounded">python generate_build_hash.py</code></li> */}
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
          {allowAllBuilds ? (
            <div className="py-12 text-center">
              <div className="flex flex-col items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-orange-100 flex items-center justify-center">
                  <CheckCircle2 className="h-6 w-6 text-orange-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">
                    All Builds Allowed
                  </h3>
                  <p className="text-sm text-gray-600 max-w-md">
                    Build verification is currently disabled. Individual build management is not available in this mode.
                    Disable "Allow All" to manage specific builds.
                  </p>
                </div>
              </div>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner className="h-6 w-6" color="text-gray-400" />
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
                  <TableHead>Platform</TableHead>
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
                      <Badge variant={build.platform === 'windows' ? 'default' : build.platform === 'darwin' ? 'secondary' : 'outline'}>
                        {build.platform === 'windows' ? 'Windows' : build.platform === 'darwin' ? 'macOS' : 'Both'}
                      </Badge>
                    </TableCell>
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
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggle(build._id)}
                          className={build.isActive ? 'border-orange-300 text-orange-600 hover:bg-orange-50' : 'border-green-300 text-green-600 hover:bg-green-50'}
                        >
                          {build.isActive ? 'Disable' : 'Enable'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteId(build._id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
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
          setFormData({ buildHash: '', version: '', description: '', platform: 'both' })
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
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Platform *
            </label>
            <Select
              options={platformOptions}
              value={formData.platform}
              onChange={(value) => setFormData({ ...formData, platform: value })}
              placeholder="Select platform"
            />
          </div>
        </div>

        <DialogFooter>
          <Button 
            variant="outline" 
            onClick={() => {
              setShowAddDialog(false)
              setFormData({ buildHash: '', version: '', description: '', platform: 'both' })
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
