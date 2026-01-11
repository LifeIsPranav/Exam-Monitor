import { useState, useEffect, useRef } from 'react'
import { 
  Plus,
  Trash2,
  Search,
  X,
  Upload,
  Download,
  Edit2,
  Save,
  Users,
  AlertCircle,
  CheckCircle,
  Lock,
  Eye
} from 'lucide-react'
import { registrationsAPI, settingsAPI, permissionRequestsAPI } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { useToast } from '../components/ui/Toast'
import { Select } from '../components/ui/Select'
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../components/ui/Dialog'

export default function RegistrationsPage() {
  const { user } = useAuth()
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('name')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState({ name: '', rollNumber: '', email: '' })
  const [editFormData, setEditFormData] = useState({ name: '', rollNumber: '', email: '' })
  const [settings, setSettings] = useState({
    registrationValidationEnabled: false,
    allowUnregisteredCandidates: true
  })
  const [settingsCanWrite, setSettingsCanWrite] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [canWrite, setCanWrite] = useState(false)
  const [requestingPermission, setRequestingPermission] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState({
    isOpen: false,
    registrationId: null,
    studentName: ''
  })
  const fileInputRef = useRef(null)
  const { addToast } = useToast()

  useEffect(() => {
    loadData()
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.getSettings()
      setSettings({
        registrationValidationEnabled: response.data.registrationValidationEnabled || false,
        allowUnregisteredCandidates: response.data.allowUnregisteredCandidates ?? true
      })
      setSettingsCanWrite(response.data.canWrite || false)
    } catch (error) {
      console.error('Failed to load settings:', error)
    }
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const response = await registrationsAPI.getRegistrations({ limit: 10000 })
      setRegistrations(response.data.students || [])
      setCanWrite(response.data.canWrite || false)
    } catch (error) {
      addToast('Failed to load registrations', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = async () => {
    setLoading(true)
    try {
      const response = await registrationsAPI.getRegistrations({ limit: 10000 })
      setRegistrations(response.data.students || [])
      setCanWrite(response.data.canWrite || false)
      addToast('Data refreshed', 'success')
    } catch (error) {
      addToast('Failed to refresh data', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleRequestPermission = async () => {
    setRequestingPermission(true)
    try {
      await permissionRequestsAPI.createRequest({
        permissionType: 'registrations',
        requestType: 'full_access',
        reason: 'Need access to manage student registrations'
      })
      addToast('Permission request submitted. A platform administrator will review your request.', 'success')
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to submit request', 'error')
    } finally {
      setRequestingPermission(false)
    }
  }

  const handleAddRegistration = async (e) => {
    e.preventDefault()
    try {
      const response = await registrationsAPI.addRegistration(formData)
      const newRegistration = response.data.student || { 
        ...formData, 
        _id: Date.now().toString(),
        createdAt: new Date().toISOString()
      }
      
      // Add to state instead of reloading
      setRegistrations(prev => [...prev, newRegistration])
      
      addToast('Student registered successfully', 'success')
      setFormData({ name: '', rollNumber: '', email: '' })
      setShowAddForm(false)
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add registration', 'error')
    }
  }

  const handleUpdateRegistration = async (id) => {
    try {
      const response = await registrationsAPI.updateRegistration(id, editFormData)
      const updatedRegistration = response.data.student || { 
        ...registrations.find(r => r._id === id),
        ...editFormData
      }
      
      // Update in state instead of reloading
      setRegistrations(prev => prev.map(reg => 
        reg._id === id ? updatedRegistration : reg
      ))
      
      addToast('Registration updated successfully', 'success')
      setEditingId(null)
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to update registration', 'error')
    }
  }

  const handleDeleteRegistration = async (id) => {
    const registration = registrations.find(r => r._id === id)
    setDeleteConfirmation({
      isOpen: true,
      registrationId: id,
      studentName: registration?.name || 'Unknown'
    })
  }

  const executeDeleteRegistration = async () => {
    const { registrationId } = deleteConfirmation
    try {
      await registrationsAPI.deleteRegistration(registrationId)
      
      // Remove from state instead of reloading
      setRegistrations(prev => prev.filter(reg => reg._id !== registrationId))
      
      addToast('Student removed from registration list', 'success')
    } catch (error) {
      addToast('Failed to delete registration', 'error')
    } finally {
      setDeleteConfirmation({ isOpen: false, registrationId: null, studentName: '' })
    }
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const lines = text.split('\n').filter(line => line.trim())
      
      // Try to parse as CSV (name, rollNumber, email)
      const students = []
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim()
        if (!line) continue
        
        // Skip header row if it looks like headers
        if (i === 0 && (line.toLowerCase().includes('name') || line.toLowerCase().includes('email'))) {
          continue
        }
        
        const parts = line.split(',').map(p => p.trim())
        if (parts.length >= 3) {
          students.push({
            name: parts[0],
            rollNumber: parts[1],
            email: parts[2]
          })
        }
      }
      
      if (students.length === 0) {
        addToast('No valid student data found in file. Format: name,rollNumber,email', 'error')
        return
      }
      
      const response = await registrationsAPI.bulkAddRegistrations(students)
      const addedStudents = response.data.students || students.map((student, index) => ({
        ...student,
        _id: `imported_${Date.now()}_${index}`,
        createdAt: new Date().toISOString()
      }))
      
      // Add imported students to state instead of reloading
      setRegistrations(prev => [...prev, ...addedStudents])
      
      addToast(response.data.message, 'success')
    } catch (error) {
      addToast('Failed to process file', 'error')
    }
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleExportCSV = () => {
    const headers = 'Name,Roll Number,Email\n'
    const rows = registrations.map(r => `${r.name},${r.rollNumber},${r.email}`).join('\n')
    const csv = headers + rows
    
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'student_registrations.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleToggleValidation = async () => {
    setSavingSettings(true)
    try {
      const newValue = !settings.registrationValidationEnabled
      await settingsAPI.updateSettings({ registrationValidationEnabled: newValue })
      setSettings(prev => ({ ...prev, registrationValidationEnabled: newValue }))
      addToast(
        newValue ? 'Registration validation enabled' : 'Registration validation disabled',
        'success'
      )
    } catch (error) {
      addToast('Failed to update settings', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleToggleAllowUnregistered = async () => {
    setSavingSettings(true)
    try {
      const newValue = !settings.allowUnregisteredCandidates
      await settingsAPI.updateSettings({ allowUnregisteredCandidates: newValue })
      setSettings(prev => ({ ...prev, allowUnregisteredCandidates: newValue }))
      addToast(
        newValue 
          ? 'Unregistered candidates will be allowed (marked in red)' 
          : 'Only registered candidates will be accepted',
        'success'
      )
    } catch (error) {
      addToast('Failed to update settings', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  const startEditing = (registration) => {
    setEditingId(registration._id)
    setEditFormData({
      name: registration.name,
      rollNumber: registration.rollNumber,
      email: registration.email
    })
  }

  // Filter and sort registrations
  const filteredRegistrations = registrations
    .filter(reg => {
      if (!searchQuery) return true
      const query = searchQuery.toLowerCase()
      return (
        reg.name?.toLowerCase().includes(query) ||
        reg.rollNumber?.toLowerCase().includes(query) ||
        reg.email?.toLowerCase().includes(query)
      )
    })
    .sort((a, b) => {
      if (sortBy === 'createdAt') {
        return new Date(b.createdAt) - new Date(a.createdAt) // Newest first
      }
      const aValue = a[sortBy]?.toLowerCase() || ''
      const bValue = b[sortBy]?.toLowerCase() || ''
      return aValue.localeCompare(bValue)
    })

  return (
    <div className="space-y-6">
      {/* Read-Only Banner */}
      {!canWrite && !loading && (
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 text-amber-800 rounded-lg border border-amber-200">
          <div className="flex-1">
            <p className="font-medium">View Only Mode</p>
            <p className="text-sm text-amber-700 md:hidden">Only admin can make changes</p>
            <p className="text-sm text-amber-700 hidden md:block">You can search and view registrations, but need permission to make changes.</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRequestPermission}
            disabled={requestingPermission}
          >
            <Lock className="h-3 w-3 mr-1" />
            Request Access
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Registrations</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage the list of registered students for exam validation
          </p>
        </div>
        <Button variant="outline" onClick={handleRefresh} disabled={loading} className="hidden md:flex gap-2">
          {loading ? <LoadingSpinner className="h-4 w-4" color="text-current" /> : null}
          Refresh
        </Button>
      </div>

      {/* Settings Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Validation Settings</CardTitle>
          <CardDescription>
            Configure how student registration validation works
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Main Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-3">
              {settings.registrationValidationEnabled ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : (
                <AlertCircle className="h-5 w-5 text-gray-400" />
              )}
              <div>
                <p className="font-medium">Registration Validation</p>
                <p className="text-sm text-gray-500">
                  {settings.registrationValidationEnabled 
                    ? 'Submissions are checked against the registration list' 
                    : 'All submissions are accepted without validation'}
                </p>
              </div>
            </div>
            <button
              onClick={handleToggleValidation}
              disabled={savingSettings || !settingsCanWrite}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
                settings.registrationValidationEnabled ? 'bg-blue-600' : 'bg-gray-300'
              } ${(savingSettings || !settingsCanWrite) ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <span
                className={`inline-block h-4 w-4 flex-shrink-0 transform rounded-full bg-white transition-transform ${
                  settings.registrationValidationEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Sub Toggle - Only visible when validation is enabled */}
          {settings.registrationValidationEnabled && (
            <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-100">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="font-medium">Allow Unregistered Candidates</p>
                  <p className="text-sm text-gray-500">
                    {settings.allowUnregisteredCandidates 
                      ? 'Unregistered candidates can submit but will be marked in RED' 
                      : 'Only registered candidates can submit. Old submissions shown in BLUE.'}
                  </p>
                </div>
              </div>
              <button
                onClick={handleToggleAllowUnregistered}
                disabled={savingSettings || !settingsCanWrite}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
                  settings.allowUnregisteredCandidates ? 'bg-blue-600' : 'bg-gray-300'
                } ${(savingSettings || !settingsCanWrite) ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span
                  className={`inline-block h-4 w-4 flex-shrink-0 transform rounded-full bg-white transition-transform ${
                    settings.allowUnregisteredCandidates ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stats Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-50">
              <Users className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Registered Students</p>
              <p className="text-2xl font-bold">{registrations.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions Row */}
      <div className="grid grid-cols-2 md:flex md:flex-row gap-2 md:gap-3">
        {canWrite ? (
          <>
            <Button onClick={() => setShowAddForm(true)} className="col-span-2 md:col-span-1">
              <Plus className="h-4 w-4" />
              <span className="ml-2">Add Student</span>
            </Button>
            <input
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              ref={fileInputRef}
              className="hidden"
            />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="hidden md:flex">
              <Upload className="h-4 w-4" />
              <span className="ml-2">Import CSV</span>
            </Button>
          </>
        ) : (
          <div className="col-span-2 flex items-center gap-2 px-4 py-2 bg-yellow-50 text-yellow-800 rounded-lg border border-yellow-200">
            <Lock className="h-4 w-4" />
            <span className="text-sm">Read-only access. </span>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRequestPermission}
              disabled={requestingPermission}
              className="ml-2"
            >
              Request Write Access
            </Button>
          </div>
        )}
        <Button variant="outline" onClick={handleExportCSV} disabled={registrations.length === 0} className="hidden md:flex">
          <Download className="h-4 w-4" />
          <span className="ml-2">Export CSV</span>
        </Button>
      </div>

      {/* Add Form */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Add New Student</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddRegistration} className="flex gap-4 items-end flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <Input
                  placeholder="Student name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>
              <div className="flex-1 min-w-[150px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">Roll Number</label>
                <Input
                  placeholder="Roll number"
                  value={formData.rollNumber}
                  onChange={(e) => setFormData(prev => ({ ...prev, rollNumber: e.target.value }))}
                  required
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <Input
                  type="email"
                  placeholder="Email address"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit">
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Registrations Table */}
      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="text-lg">Registered Students</CardTitle>
          
          {/* Search and Sort */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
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
            <div className="w-full md:w-48">
              <Select
                options={[
                  { value: 'name', label: 'Sort by Name' },
                  { value: 'rollNumber', label: 'Sort by Roll Number' },
                  { value: 'email', label: 'Sort by Email' },
                  { value: 'createdAt', label: 'Sort by Date Added' }
                ]}
                value={sortBy}
                onChange={setSortBy}
                placeholder="Sort by..."
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner className="h-6 w-6" color="text-gray-400" />
            </div>
          ) : filteredRegistrations.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {searchQuery ? 'No students match your search' : 'No registered students yet. Add students manually or import a CSV file.'}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Roll Number</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRegistrations.map((reg) => (
                  <TableRow key={reg._id}>
                    {editingId === reg._id ? (
                      <>
                        <TableCell>
                          <Input
                            value={editFormData.name}
                            onChange={(e) => setEditFormData(prev => ({ ...prev, name: e.target.value }))}
                            className="h-8"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={editFormData.rollNumber}
                            onChange={(e) => setEditFormData(prev => ({ ...prev, rollNumber: e.target.value }))}
                            className="h-8"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={editFormData.email}
                            onChange={(e) => setEditFormData(prev => ({ ...prev, email: e.target.value }))}
                            className="h-8"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button size="sm" onClick={() => handleUpdateRegistration(reg._id)}>
                              <Save className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </>
                    ) : (
                      <>
                        <TableCell className="font-medium">{reg.name}</TableCell>
                        <TableCell>{reg.rollNumber}</TableCell>
                        <TableCell>{reg.email}</TableCell>
                        <TableCell className="text-right">
                          {canWrite ? (
                            <div className="flex justify-end gap-2">
                              <Button size="sm" variant="outline" onClick={() => startEditing(reg)}>
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => handleDeleteRegistration(reg._id)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <span className="text-gray-400 text-sm">-</span>
                          )}
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Help Text */}
      <Card className="hidden md:block">
        <CardContent className="p-4">
          <h3 className="font-medium mb-2">CSV Format</h3>
          <p className="text-sm text-gray-500">
            Import students using a CSV file with the format: <code className="bg-gray-100 px-1 rounded">Name,RollNumber,Email</code>
          </p>
          <p className="text-sm text-gray-500 mt-1">
            Example: <code className="bg-gray-100 px-1 rounded">Pranav,222222,pranav@example.com</code>
          </p>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteConfirmation.isOpen}
        onClose={() => setDeleteConfirmation({ isOpen: false, registrationId: null, studentName: '' })}
      >
        <DialogHeader>
          <DialogTitle>Delete Registration</DialogTitle>
          <DialogDescription>
            Are you sure you want to remove <strong>{deleteConfirmation.studentName}</strong> from the registration list?
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setDeleteConfirmation({ isOpen: false, registrationId: null, studentName: '' })}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={executeDeleteRegistration}
          >
            <Trash2 className="h-4 w-4" />
            Delete Student
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  )
}
