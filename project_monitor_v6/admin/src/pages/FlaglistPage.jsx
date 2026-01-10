import { useState, useEffect, useRef } from 'react'
import { Plus, Trash2, Monitor, Package, Upload, Search, X, FileSpreadsheet, Lock, Eye } from 'lucide-react'
import { flaglistAPI } from '../lib/api'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { AlertDialog } from '../components/ui/Dialog'
import { useToast } from '../components/ui/Toast'

export default function FlaglistPage() {
  const [programs, setPrograms] = useState([])
  const [software, setSoftware] = useState([])
  const [loading, setLoading] = useState(true)
  const [programInput, setProgramInput] = useState('')
  const [softwareInput, setSoftwareInput] = useState('')
  const [deleteItem, setDeleteItem] = useState(null)
  const [canWrite, setCanWrite] = useState(false)
  const programFileRef = useRef(null)
  const softwareFileRef = useRef(null)
  const { addToast } = useToast()

  useEffect(() => {
    loadFlaglist()
  }, [])

  const loadFlaglist = async () => {
    setLoading(true)
    try {
      const response = await flaglistAPI.getFlaglist()
      setCanWrite(response.data.canWrite || false)
      
      // Only load data if user has write access
      if (response.data.canWrite) {
        setPrograms(response.data.programs.items || [])
        setSoftware(response.data.software.items || [])
      }
    } catch (error) {
      addToast('Failed to load flaglist', 'error')
    } finally {
      setLoading(false)
    }
  }

  // Filter programs based on input (also used for search) and sort alphabetically
  const filteredPrograms = programs
    .filter(p => p.toLowerCase().includes(programInput.toLowerCase()))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))

  // Check if program already exists (case-insensitive)
  const programExists = programs.some(p => 
    p.toLowerCase() === programInput.trim().toLowerCase()
  )

  // Filter software based on input (also used for search) and sort alphabetically
  const filteredSoftware = software
    .filter(s => s.toLowerCase().includes(softwareInput.toLowerCase()))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))

  // Check if software already exists (case-insensitive)
  const softwareExists = software.some(s => 
    s.toLowerCase() === softwareInput.trim().toLowerCase()
  )

  // Parse CSV/Excel content - handles both formats
  const parseFileContent = (content, filename) => {
    const items = []
    const lines = content.split(/[\r\n]+/)
    
    for (const line of lines) {
      // Handle CSV with commas or just plain lines
      const cells = line.split(',')
      for (const cell of cells) {
        const trimmed = cell.trim().replace(/^["']|["']$/g, '') // Remove quotes
        if (trimmed && trimmed.length > 0) {
          items.push(trimmed)
        }
      }
    }
    
    return items
  }

  const handleFileUpload = async (event, type) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Reset the input
    event.target.value = ''

    // Check file type
    const validExtensions = ['.csv', '.txt', '.xlsx', '.xls']
    const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
    
    if (ext === '.xlsx' || ext === '.xls') {
      addToast('For Excel files, please save as CSV first', 'error')
      return
    }

    if (!validExtensions.includes(ext) && ext !== '.xlsx' && ext !== '.xls') {
      // Allow any text-based file
    }

    try {
      const content = await file.text()
      const items = parseFileContent(content, file.name)

      if (items.length === 0) {
        addToast('No items found in file', 'error')
        return
      }

      // Call bulk API
      if (type === 'programs') {
        const response = await flaglistAPI.bulkAddPrograms(items)
        setPrograms(response.data.items)
        addToast(response.data.message, 'success')
      } else {
        const response = await flaglistAPI.bulkAddSoftware(items)
        setSoftware(response.data.items)
        addToast(response.data.message, 'success')
      }
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to import items', 'error')
    }
  }

  const handleAddProgram = async (e) => {
    e.preventDefault()
    if (!programInput.trim()) return

    // Check if already exists
    if (programExists) {
      addToast('Program already exists in flaglist', 'error')
      return
    }

    try {
      const response = await flaglistAPI.addProgram(programInput.trim())
      setPrograms(response.data.items)
      setProgramInput('')
      addToast('Program added successfully', 'success')
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add program', 'error')
    }
  }

  const handleAddSoftware = async (e) => {
    e.preventDefault()
    if (!softwareInput.trim()) return

    // Check if already exists
    if (softwareExists) {
      addToast('Software already exists in flaglist', 'error')
      return
    }

    try {
      const response = await flaglistAPI.addSoftware(softwareInput.trim())
      setSoftware(response.data.items)
      setSoftwareInput('')
      addToast('Software added successfully', 'success')
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add software', 'error')
    }
  }

  const handleDelete = async () => {
    if (!deleteItem) return

    try {
      if (deleteItem.type === 'program') {
        const response = await flaglistAPI.removeProgram(deleteItem.name)
        setPrograms(response.data.items)
      } else {
        const response = await flaglistAPI.removeSoftware(deleteItem.name)
        setSoftware(response.data.items)
      }
      addToast('Item removed successfully', 'success')
    } catch (error) {
      addToast('Failed to remove item', 'error')
    } finally {
      setDeleteItem(null)
    }
  }

  return (
    <div className="space-y-6 relative">
      {/* Blur Overlay for non-platform admins */}
      {!canWrite && !loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 backdrop-blur-sm rounded-lg">
          <div className="max-w-md mx-4 p-8 bg-white rounded-lg shadow-xl border-2 border-amber-200">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="p-4 bg-amber-50 rounded-full">
                <Lock className="h-8 w-8 text-amber-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900">Restricted Access</h3>
              <p className="text-gray-600">
                Only Platform Administrators can view and manage the flaglist. This ensures proper control over flagged programs and software configurations.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Flaglist Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage flagged programs and software. Changes sync to all clients.
          </p>
        </div>
        <Button variant="outline" onClick={loadFlaglist} disabled={loading} className="hidden md:flex gap-2">
          {loading && <LoadingSpinner className="h-4 w-4" color="text-gray-500" />}
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Flagged Programs */}
        <Card className={!canWrite ? 'opacity-90' : ''}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                <Monitor className="h-5 w-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <CardTitle>Flagged Programs</CardTitle>
                <CardDescription>Running processes to detect</CardDescription>
              </div>
              {/* Hidden file input */}
              <input
                type="file"
                ref={programFileRef}
                onChange={(e) => handleFileUpload(e, 'programs')}
                accept=".csv,.txt"
                className="hidden"
              />
              {canWrite && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => programFileRef.current?.click()}
                  title="Import from CSV"
                >
                  <Upload className="h-4 w-4" />
                  Import
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search Input (always visible) / Add Input (only when can write) */}
            <form onSubmit={canWrite ? handleAddProgram : (e) => e.preventDefault()} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder={canWrite ? "Search or add program (e.g., discord.exe)" : "Search programs..."}
                  value={programInput}
                  onChange={(e) => setProgramInput(e.target.value)}
                  className="pl-9 pr-9"
                />
                {programInput && (
                  <button
                    type="button"
                    onClick={() => setProgramInput('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              {canWrite && (
                <Button 
                  type="submit" 
                  size="icon" 
                  disabled={!programInput.trim() || programExists}
                  title={programExists ? 'Already exists' : 'Add to flaglist'}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              )}
            </form>

            {/* Show add hint when typing something new */}
            {canWrite && programInput.trim() && !programExists && (
              <p className="text-xs text-green-600 flex items-center gap-1">
                <Plus className="h-3 w-3" />
                Press Enter or click + to add "{programInput.trim()}"
              </p>
            )}
            {programInput.trim() && programExists && (
              <p className="text-xs text-amber-600">
                "{programInput.trim()}" already exists in flaglist
              </p>
            )}

            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-4">
                  <LoadingSpinner className="h-5 w-5" color="text-gray-400" />
                </div>
              ) : programs.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  No programs in flaglist
                </p>
              ) : filteredPrograms.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  No programs match your search
                </p>
              ) : (
                filteredPrograms.map((program) => (
                  <div
                    key={program}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
                  >
                    <span className="text-sm font-medium">{program}</span>
                    {canWrite && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteItem({ type: 'program', name: program })}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t flex items-center justify-between">
              <Badge variant="secondary">{programs.length} programs</Badge>
              {programInput && (
                <span className="text-xs text-gray-500">
                  Showing {filteredPrograms.length} of {programs.length}
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Flagged Software */}
        <Card className={!canWrite ? 'opacity-90' : ''}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
                <Package className="h-5 w-5 text-purple-600" />
              </div>
              <div className="flex-1">
                <CardTitle>Flagged Software</CardTitle>
                <CardDescription>Installed applications to detect</CardDescription>
              </div>
              {/* Hidden file input */}
              <input
                type="file"
                ref={softwareFileRef}
                onChange={(e) => handleFileUpload(e, 'software')}
                accept=".csv,.txt"
                className="hidden"
              />
              {canWrite && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => softwareFileRef.current?.click()}
                  title="Import from CSV"
                >
                  <Upload className="h-4 w-4" />
                  Import
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search Input (always visible) / Add Input (only when can write) */}
            <form onSubmit={canWrite ? handleAddSoftware : (e) => e.preventDefault()} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder={canWrite ? "Search or add software (e.g., teamviewer)" : "Search software..."}
                  value={softwareInput}
                  onChange={(e) => setSoftwareInput(e.target.value)}
                  className="pl-9 pr-9"
                />
                {softwareInput && (
                  <button
                    type="button"
                    onClick={() => setSoftwareInput('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              {canWrite && (
                <Button 
                  type="submit" 
                  size="icon" 
                  disabled={!softwareInput.trim() || softwareExists}
                  title={softwareExists ? 'Already exists' : 'Add to flaglist'}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              )}
            </form>

            {/* Show add hint when typing something new */}
            {canWrite && softwareInput.trim() && !softwareExists && (
              <p className="text-xs text-green-600 flex items-center gap-1">
                <Plus className="h-3 w-3" />
                Press Enter or click + to add "{softwareInput.trim()}"
              </p>
            )}
            {softwareInput.trim() && softwareExists && (
              <p className="text-xs text-amber-600">
                "{softwareInput.trim()}" already exists in flaglist
              </p>
            )}

            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-4">
                  <LoadingSpinner className="h-5 w-5" color="text-gray-400" />
                </div>
              ) : software.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  No software in flaglist
                </p>
              ) : filteredSoftware.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  No software match your search
                </p>
              ) : (
                filteredSoftware.map((item) => (
                  <div
                    key={item}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
                  >
                    <span className="text-sm font-medium">{item}</span>
                    {canWrite && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteItem({ type: 'software', name: item })}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t flex items-center justify-between">
              <Badge variant="secondary">{software.length} software</Badge>
              {softwareInput && (
                <span className="text-xs text-gray-500">
                  Showing {filteredSoftware.length} of {software.length}
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Import Help - only show when can write */}
      {canWrite && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <p className="font-medium text-blue-900">Bulk Import</p>
                <p className="text-sm text-blue-700 mt-1">
                  You can import multiple items at once using a CSV or TXT file. 
                  Put each item on a new line, or separate them with commas. 
                  Duplicates will be automatically skipped.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Dialog */}
      <AlertDialog
        open={!!deleteItem}
        onClose={() => setDeleteItem(null)}
        onConfirm={handleDelete}
        title="Remove from Flaglist?"
        description={`This will remove "${deleteItem?.name}" from the flaglist. All clients will be updated on their next sync.`}
        confirmText="Remove"
      />
    </div>
  )
}
