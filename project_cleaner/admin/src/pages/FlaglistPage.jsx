import { useState, useEffect } from 'react'
import { Plus, Trash2, RefreshCw, Monitor, Package } from 'lucide-react'
import { flaglistAPI } from '../lib/api'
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
  const [newProgram, setNewProgram] = useState('')
  const [newSoftware, setNewSoftware] = useState('')
  const [deleteItem, setDeleteItem] = useState(null)
  const { addToast } = useToast()

  useEffect(() => {
    loadFlaglist()
  }, [])

  const loadFlaglist = async () => {
    setLoading(true)
    try {
      const response = await flaglistAPI.getFlaglist()
      setPrograms(response.data.programs.items || [])
      setSoftware(response.data.software.items || [])
    } catch (error) {
      addToast('Failed to load flaglist', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleAddProgram = async (e) => {
    e.preventDefault()
    if (!newProgram.trim()) return

    try {
      const response = await flaglistAPI.addProgram(newProgram.trim())
      setPrograms(response.data.items)
      setNewProgram('')
      addToast('Program added successfully', 'success')
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add program', 'error')
    }
  }

  const handleAddSoftware = async (e) => {
    e.preventDefault()
    if (!newSoftware.trim()) return

    try {
      const response = await flaglistAPI.addSoftware(newSoftware.trim())
      setSoftware(response.data.items)
      setNewSoftware('')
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Flaglist Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage flagged programs and software. Changes sync to all clients.
          </p>
        </div>
        <Button variant="outline" onClick={loadFlaglist} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Flagged Programs */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                <Monitor className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <CardTitle>Flagged Programs</CardTitle>
                <CardDescription>Running processes to detect</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddProgram} className="flex gap-2">
              <Input
                placeholder="e.g., discord.exe"
                value={newProgram}
                onChange={(e) => setNewProgram(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" size="icon">
                <Plus className="h-4 w-4" />
              </Button>
            </form>

            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-4">
                  <RefreshCw className="h-5 w-5 animate-spin text-gray-400" />
                </div>
              ) : programs.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  No programs in flaglist
                </p>
              ) : (
                programs.map((program) => (
                  <div
                    key={program}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
                  >
                    <span className="text-sm font-medium">{program}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteItem({ type: 'program', name: program })}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t">
              <Badge variant="secondary">{programs.length} programs</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Flagged Software */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
                <Package className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <CardTitle>Flagged Software</CardTitle>
                <CardDescription>Installed applications to detect</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddSoftware} className="flex gap-2">
              <Input
                placeholder="e.g., teamviewer"
                value={newSoftware}
                onChange={(e) => setNewSoftware(e.target.value)}
                className="flex-1"
              />
              <Button type="submit" size="icon">
                <Plus className="h-4 w-4" />
              </Button>
            </form>

            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-4">
                  <RefreshCw className="h-5 w-5 animate-spin text-gray-400" />
                </div>
              ) : software.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  No software in flaglist
                </p>
              ) : (
                software.map((item) => (
                  <div
                    key={item}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
                  >
                    <span className="text-sm font-medium">{item}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteItem({ type: 'software', name: item })}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t">
              <Badge variant="secondary">{software.length} software</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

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
