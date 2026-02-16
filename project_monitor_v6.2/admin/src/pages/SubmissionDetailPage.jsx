import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { 
  ArrowLeft, 
  Download, 
  Save, 
  Clock,
  Mail,
  Monitor,
  Package,
  Edit2,
  X,
  Check,
  Trash2,
  Network,
  User,
  UserCheck,
  UserX,
  Hash,
  Activity,
  FileText,
  Laptop,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Wifi,
  Signal,
  Radio,
  Globe,
  Router,
  Fingerprint,
  MapPin
} from 'lucide-react'
import { adminAPI, settingsAPI, registrationsAPI, ipWhitelistAPI } from '../lib/api'
import { formatDateTime, downloadCSV } from '../lib/utils'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { Input } from '../components/ui/Input'
import { AlertDialog } from '../components/ui/Dialog'
import { useToast } from '../components/ui/Toast'
import { useAuth } from '../context/AuthContext'

export default function SubmissionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { addToast } = useToast()
  const { user } = useAuth()
  
  const isSuperAdmin = user?.role === 'superadmin'
  
  const [submission, setSubmission] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [settings, setSettings] = useState(null)
  const [registeredStudents, setRegisteredStudents] = useState([])
  const [whitelistedIPs, setWhitelistedIPs] = useState([])
  
  // Delete confirmation state
  const [deleteItemDialog, setDeleteItemDialog] = useState({ open: false, type: null, index: null, name: '' })
  
  // Tab state
  const [activeTab, setActiveTab] = useState('processes')
  
  // Filter state: 'all' | 'flagged' | 'not-flagged'
  const [processFilter, setProcessFilter] = useState('all')
  const [softwareFilter, setSoftwareFilter] = useState('all')
  
  // Mobile collapsible sections - collapsed by default
  const [showStudentInfo, setShowStudentInfo] = useState(false)
  const [showSubmissionDetails, setShowSubmissionDetails] = useState(false)
  const [showNetworkDetails, setShowNetworkDetails] = useState(false)

  useEffect(() => {
    loadSubmission()
    loadSettings()
  }, [id])

  const loadSettings = async () => {
    try {
      const [settingsRes, registrationsRes, ipRes] = await Promise.all([
        settingsAPI.getSettings(),
        registrationsAPI.getRegistrations({}),
        ipWhitelistAPI.getEntries()
      ])
      setSettings(settingsRes.data)
      setRegisteredStudents(registrationsRes.data.students || [])
      setWhitelistedIPs(ipRes.data.entries || [])
    } catch (error) {
      console.error('Failed to load settings:', error)
      // Silently fail - these features are optional
    }
  }

  const loadSubmission = async () => {
    setLoading(true)
    try {
      const response = await adminAPI.getSubmission(id)
      setSubmission(response.data)
    } catch (error) {
      addToast('Failed to load submission', 'error')
      navigate('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  const getRegistrationStatus = (sub) => {
    if (!settings?.registrationValidationEnabled || !sub) {
      return null // Feature disabled
    }

    // Check if student is registered (all 3 fields must match)
    const isRegistered = registeredStudents.some(
      student =>
        student.name?.toLowerCase().trim() === sub.name?.toLowerCase().trim() &&
        student.rollNumber?.toLowerCase().trim() === sub.rollNumber?.toLowerCase().trim() &&
        student.email?.toLowerCase().trim() === sub.email?.toLowerCase().trim()
    )

    return isRegistered ? 'registered' : 'unregistered'
  }

  // Helper function to convert IP to number for range comparison
  const ipToNumber = (ip) => {
    if (!ip || ip === 'Unknown') return null
    const parts = ip.split('.')
    if (parts.length !== 4) return null
    return parts.reduce((acc, part) => (acc << 8) + parseInt(part, 10), 0) >>> 0
  }
  
  const isIPInWhitelist = (ipAddress) => {
    if (!ipAddress || ipAddress === 'Unknown') return false
    
    const ipNum = ipToNumber(ipAddress)
    if (ipNum === null) return false
    
    // Check exact match
    const exactMatch = whitelistedIPs.find(entry => 
      entry.type === 'single' && entry.ip === ipAddress && entry.enabled
    )
    if (exactMatch) return true
    
    // Check range match
    for (const entry of whitelistedIPs) {
      if (entry.type === 'range' && entry.enabled) {
        const startNum = ipToNumber(entry.startIP)
        const endNum = ipToNumber(entry.endIP)
        if (startNum !== null && endNum !== null) {
          if (ipNum >= startNum && ipNum <= endNum) {
            return true
          }
        }
      }
    }
    
    return false
  }

  const getIPWhitelistStatus = (sub) => {
    if (!settings?.ipWhitelistingEnabled || !sub) {
      return null // Feature disabled
    }
    
    if (isIPInWhitelist(sub.ipAddress)) {
      return 'whitelisted'
    }
    
    return 'blacklisted'
  }

  const renderUserIcon = () => {
    if (!submission) {
      return (
        <div className="p-3 bg-blue-50 rounded-lg">
          <User className="h-5 w-5 text-blue-600" />
        </div>
      )
    }

    const status = getRegistrationStatus(submission)

    if (!status) {
      // Registration feature is off, show default icon
      return (
        <div className="p-3 bg-blue-50 rounded-lg">
          <User className="h-5 w-5 text-blue-600" />
        </div>
      )
    }

    if (status === 'registered') {
      return (
        <div className="p-3 bg-green-50 rounded-lg">
          <UserCheck className="h-5 w-5 text-green-600" />
        </div>
      )
    }

    // unregistered
    return (
      <div className="p-3 bg-red-50 rounded-lg">
        <UserX className="h-5 w-5 text-red-600" />
      </div>
    )
  }

  const handleToggleFlag = async (type, index) => {
    const items = type === 'processes' ? [...submission.processes] : [...submission.software]
    items[index] = { ...items[index], flagged: !items[index].flagged }
    
    setSaving(true)
    try {
      const updateData = type === 'processes' 
        ? { processes: items }
        : { software: items }
      
      await adminAPI.updateSubmission(id, updateData)
      
      // Recalculate counts
      const flaggedCount = items.filter(i => i.flagged).length
      
      setSubmission(prev => ({
        ...prev,
        [type]: items,
        [type === 'processes' ? 'flaggedProcessCount' : 'flaggedSoftwareCount']: flaggedCount
      }))
      
      addToast(`${type === 'processes' ? 'Process' : 'Software'} flag updated`, 'success')
    } catch (error) {
      addToast('Failed to update flag', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteItem = async () => {
    if (!deleteItemDialog.open) return
    
    const { type, index } = deleteItemDialog
    setSaving(true)
    
    try {
      if (type === 'processes') {
        await adminAPI.deleteProcess(id, index)
        setSubmission(prev => {
          const newProcesses = [...prev.processes]
          newProcesses.splice(index, 1)
          return {
            ...prev,
            processes: newProcesses,
            totalProcessCount: newProcesses.length,
            flaggedProcessCount: newProcesses.filter(p => p.flagged).length
          }
        })
      } else {
        await adminAPI.deleteSoftware(id, index)
        setSubmission(prev => {
          const newSoftware = [...prev.software]
          newSoftware.splice(index, 1)
          return {
            ...prev,
            software: newSoftware,
            totalSoftwareCount: newSoftware.length,
            flaggedSoftwareCount: newSoftware.filter(s => s.flagged).length
          }
        })
      }
      
      addToast(`${type === 'processes' ? 'Process' : 'Software'} deleted successfully`, 'success')
    } catch (error) {
      const errorMsg = error.response?.data?.error || 'Failed to delete item'
      addToast(errorMsg, 'error')
    } finally {
      setSaving(false)
      setDeleteItemDialog({ open: false, type: null, index: null, name: '' })
    }
  }

  const handleExportSubmission = () => {
    if (!submission) return
    
    // Create comprehensive export data
    const processData = submission.processes.map(p => ({
      type: 'Process',
      name: p.name,
      status: p.status || '',
      exe: p.exe || '',
      pid: p.pid || '',
      flagged: p.flagged ? 'Yes' : 'No'
    }))
    
    const softwareData = submission.software.map(s => ({
      type: 'Software',
      name: s.name,
      version: s.version || '',
      publisher: s.publisher || '',
      install_date: s.install_date || '',
      flagged: s.flagged ? 'Yes' : 'No'
    }))
    
    const allData = [...processData, ...softwareData]
    
    downloadCSV(allData, `submission_${submission.email}_${new Date().toISOString().split('T')[0]}.csv`)
    addToast('Submission exported successfully', 'success')
  }

  const handleExportProcesses = () => {
    if (!submission) return
    
    const data = submission.processes.map(p => ({
      name: p.name,
      pid: p.pid || '',
      status: p.status || '',
      exe: p.exe || '',
      flagged: p.flagged ? 'Yes' : 'No'
    }))
    
    downloadCSV(data, `processes_${submission.email}_${new Date().toISOString().split('T')[0]}.csv`)
    addToast('Processes exported', 'success')
  }

  const handleExportSoftware = () => {
    if (!submission) return
    
    const data = submission.software.map(s => ({
      name: s.name,
      version: s.version || '',
      publisher: s.publisher || '',
      install_date: s.install_date || '',
      flagged: s.flagged ? 'Yes' : 'No'
    }))
    
    downloadCSV(data, `software_${submission.email}_${new Date().toISOString().split('T')[0]}.csv`)
    addToast('Software exported', 'success')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner className="h-8 w-8" color="text-gray-400" />
      </div>
    )
  }

  if (!submission) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Submission not found</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate('/dashboard')}>
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Button>
      </div>
    )
  }

  const flaggedProcesses = submission.processes?.filter(p => p.flagged) || []
  const flaggedSoftware = submission.software?.filter(s => s.flagged) || []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Submission Details</h1>
          <p className="text-sm text-gray-500 mt-1">
            View and edit submission data
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={() => navigate(`/student-submissions?email=${encodeURIComponent(submission.email)}`)}
          className="hidden md:flex"
        >
          <FileText className="h-4 w-4" />
          Related Submissions
        </Button>
        <Button variant="outline" onClick={handleExportSubmission} className="hidden md:flex">
          <Download className="h-4 w-4" />
          Export All
        </Button>
      </div>

      {/* Submission Info Card */}
      <Card>
        <CardContent className="p-8 pb-2 md:pb-8">
          {/* Student Information Section */}
          <div className="mb-4 md:mb-8">
            <button
              onClick={() => setShowStudentInfo(!showStudentInfo)}
              className="flex items-center justify-between w-full mb-6 md:pointer-events-none"
            >
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Student Information</h3>
              <div className="md:hidden">
                {showStudentInfo ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
              </div>
            </button>
            <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${showStudentInfo ? 'block' : 'hidden md:grid'}`}>
              {/* Name */}
              <div className="flex items-start gap-4">
                {renderUserIcon()}
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Name</label>
                  <p className="text-base font-semibold text-gray-900 mt-1">{submission.name}</p>
                </div>
              </div>

              {/* Roll Number */}
              <div className="flex items-start gap-4">
                <div className="p-3 bg-purple-50 rounded-lg">
                  <Hash className="h-5 w-5 text-purple-600" />
                </div>
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Roll Number</label>
                  <p className="text-base font-semibold text-gray-900 mt-1">{submission.rollNumber}</p>
                </div>
              </div>

              {/* Email */}
              <div className="flex items-start gap-4">
                <div className="p-3 bg-cyan-50 rounded-lg">
                  <Mail className="h-5 w-5 text-cyan-600" />
                </div>
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Email</label>
                  <p className="text-base font-semibold text-gray-900 mt-1">{submission.email}</p>
                </div>
              </div>

              {/* IP Address */}
              <div className="flex items-start gap-4">
                <div className="p-3 bg-orange-50 rounded-lg">
                  <Network className="h-5 w-5 text-orange-600" />
                </div>
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">IP Address</label>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-base font-mono font-semibold text-gray-900">{submission.ipAddress || 'Unknown'}</p>
                    {(() => {
                      const ipStatus = getIPWhitelistStatus(submission)
                      if (ipStatus === 'whitelisted') {
                        return (
                          <span title="IP Whitelisted" className="flex items-center">
                            <ShieldCheck className="h-4 w-4 text-green-500" />
                          </span>
                        )
                      } else if (ipStatus === 'blacklisted') {
                        return (
                          <span title="IP Not Whitelisted" className="flex items-center">
                            <ShieldAlert className="h-4 w-4 text-orange-500" />
                          </span>
                        )
                      }
                      return null
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-gray-200 my-4 md:my-8"></div>

          {/* Submission Details Section */}
          <div className="mb-4 md:mb-0">
            <button
              onClick={() => setShowSubmissionDetails(!showSubmissionDetails)}
              className="flex items-center justify-between w-full mb-6 md:pointer-events-none"
            >
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Submission Details</h3>
              <div className="md:hidden">
                {showSubmissionDetails ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
              </div>
            </button>
            <div className={`grid grid-cols-1 lg:grid-cols-[2fr_1.2fr_1.2fr] gap-6 items-center ${showSubmissionDetails ? 'block' : 'hidden md:grid'}`}>
              {/* Timestamp */}
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-50 rounded-lg flex-shrink-0">
                  <Clock className="h-5 w-5 text-indigo-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Submitted At</label>
                  <p className="text-base font-semibold text-gray-900 mt-1 flex items-center gap-2 flex-wrap">
                    <span>{formatDateTime(submission.timestamp)}</span>
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                      (submission.platform || '').toLowerCase().includes('darwin') || (submission.platform || '').toLowerCase().includes('mac')
                        ? 'bg-blue-100 text-blue-700' 
                        : 'bg-green-100 text-green-700'
                    }`}>
                      {(submission.platform || '').toLowerCase().includes('darwin') || (submission.platform || '').toLowerCase().includes('mac') ? 'macOS' : 'Windows'}
                    </span>
                  </p>
                </div>
              </div>

              {/* Processes Count - Clickable */}
              <button
                onClick={() => {
                  setActiveTab('processes')
                  setProcessFilter('flagged')
                }}
                className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer border border-transparent hover:border-yellow-200 w-full text-left h-full"
              >
                <div className="p-3 bg-yellow-50 rounded-lg flex-shrink-0">
                  <Monitor className="h-5 w-5 text-yellow-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide cursor-pointer">Processes</label>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-base font-semibold text-gray-900">{submission.totalProcessCount || submission.processes?.length || 0}</p>
                    <Badge variant={flaggedProcesses.length > 0 ? 'warning' : 'success'}>
                      {flaggedProcesses.length} flagged
                    </Badge>
                  </div>
                </div>
              </button>

              {/* Software Count - Clickable */}
              <button
                onClick={() => {
                  setActiveTab('software')
                  setSoftwareFilter('flagged')
                }}
                className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer border border-transparent hover:border-red-200 w-full text-left h-full"
              >
                <div className="p-3 bg-red-50 rounded-lg flex-shrink-0">
                  <Package className="h-5 w-5 text-red-600" />
                </div>
                <div className="flex-1">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide cursor-pointer">Software</label>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-base font-semibold text-gray-900">{submission.totalSoftwareCount || submission.software?.length || 0}</p>
                    <Badge variant={flaggedSoftware.length > 0 ? 'destructive' : 'success'}>
                      {flaggedSoftware.length} flagged
                    </Badge>
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-gray-200 my-4 md:my-8"></div>

          {/* Network Details Section */}
          <div className="mb-4 md:mb-0">
            <button
              onClick={() => setShowNetworkDetails(!showNetworkDetails)}
              className="flex items-center justify-between w-full mb-6"
            >
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-2">
                <Wifi className="h-4 w-4" />
                Network Details
              </h3>
              <div>
                {showNetworkDetails ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
              </div>
            </button>
            
            {submission.networkDetails || submission.bssidPoolName ? (
              <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${showNetworkDetails ? 'block md:grid' : 'hidden'}`}>
                {/* BSSID Pool (Location) */}
                {submission.bssidPoolName && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-indigo-50 rounded-lg">
                      <MapPin className="h-5 w-5 text-indigo-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Location Pool</label>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-base font-semibold text-gray-900">{submission.bssidPoolName}</p>
                        {settings?.bssidWhitelistingEnabled && (
                          <span 
                            className="h-2.5 w-2.5 rounded-full bg-green-500 flex-shrink-0"
                            title="Pool whitelisted"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {!submission.bssidPoolName && settings?.bssidWhitelistingEnabled && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-indigo-50 rounded-lg">
                      <MapPin className="h-5 w-5 text-indigo-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Location Pool</label>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-base font-semibold text-gray-500">Not detected</p>
                        <span 
                          className="h-2.5 w-2.5 rounded-full bg-red-500 flex-shrink-0"
                          title="No pool detected"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SSID (Network Name) */}
                {submission.networkDetails?.ssid && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-blue-50 rounded-lg">
                      <Wifi className="h-5 w-5 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Network Name (SSID)</label>
                      <p className="text-base font-semibold text-gray-900 mt-1">{submission.networkDetails.ssid}</p>
                    </div>
                  </div>
                )}

                {/* BSSID */}
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-purple-50 rounded-lg">
                    <Router className="h-5 w-5 text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Access Point (BSSID)</label>
                    <p className="text-base font-mono font-semibold text-gray-900 mt-1">
                      {submission.networkDetails?.bssid || 'Not Available'}
                    </p>
                  </div>
                </div>

                {/* Signal Strength */}
                {submission.networkDetails?.signalStrength !== null && submission.networkDetails?.signalStrength !== undefined && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-green-50 rounded-lg">
                      <Signal className="h-5 w-5 text-green-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Signal Strength</label>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-base font-semibold text-gray-900">{submission.networkDetails.signalStrength} dBm</p>
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          submission.networkDetails.signalStrength >= -50 ? 'bg-green-100 text-green-700' :
                          submission.networkDetails.signalStrength >= -60 ? 'bg-emerald-100 text-emerald-700' :
                          submission.networkDetails.signalStrength >= -70 ? 'bg-yellow-100 text-yellow-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {submission.networkDetails.signalStrength >= -50 ? 'Excellent' :
                           submission.networkDetails.signalStrength >= -60 ? 'Good' :
                           submission.networkDetails.signalStrength >= -70 ? 'Fair' : 'Weak'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Band/Frequency */}
                {(submission.networkDetails?.band || submission.networkDetails?.frequency) && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-cyan-50 rounded-lg">
                      <Radio className="h-5 w-5 text-cyan-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Band / Frequency</label>
                      <p className="text-base font-semibold text-gray-900 mt-1">
                        {submission.networkDetails.band || (submission.networkDetails.frequency ? `${submission.networkDetails.frequency} MHz` : '-')}
                        {submission.networkDetails.channel && ` (Ch ${submission.networkDetails.channel})`}
                      </p>
                    </div>
                  </div>
                )}

                {/* Interface */}
                {submission.networkDetails?.interface && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-slate-50 rounded-lg">
                      <Network className="h-5 w-5 text-slate-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Interface</label>
                      <p className="text-base font-semibold text-gray-900 mt-1">{submission.networkDetails.interface}</p>
                    </div>
                  </div>
                )}

                {/* Local IP */}
                {submission.networkDetails?.localIP && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-orange-50 rounded-lg">
                      <Laptop className="h-5 w-5 text-orange-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Local IP</label>
                      <p className="text-base font-mono font-semibold text-gray-900 mt-1">{submission.networkDetails.localIP}</p>
                    </div>
                  </div>
                )}

                {/* Gateway IP */}
                {submission.networkDetails?.gatewayIP && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-amber-50 rounded-lg">
                      <Globe className="h-5 w-5 text-amber-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Gateway IP</label>
                      <p className="text-base font-mono font-semibold text-gray-900 mt-1">{submission.networkDetails.gatewayIP}</p>
                    </div>
                  </div>
                )}

                {/* MAC Address */}
                {submission.networkDetails?.macAddress && (
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-pink-50 rounded-lg">
                      <Hash className="h-5 w-5 text-pink-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">MAC Address</label>
                      <p className="text-base font-mono font-semibold text-gray-900 mt-1">{submission.networkDetails.macAddress}</p>
                    </div>
                  </div>
                )}

                {/* Device Fingerprint */}
                {submission.networkDetails?.deviceFingerprint && (
                  <div className="flex items-start gap-4 md:col-span-2 lg:col-span-3">
                    <div className="p-3 bg-violet-50 rounded-lg">
                      <Fingerprint className="h-5 w-5 text-violet-600" />
                    </div>
                    <div className="flex-1">
                      <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">Device Fingerprint</label>
                      <p className="text-sm font-mono text-gray-900 mt-1 break-all">{submission.networkDetails.deviceFingerprint}</p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className={`text-center py-6 text-gray-400 ${showNetworkDetails ? 'block' : 'hidden md:block'}`}>
                <Wifi className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No network details available</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-4">
          <button
            onClick={() => setActiveTab('processes')}
            className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors ${
              activeTab === 'processes'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4" />
              Processes ({submission.processes?.length || 0})
            </div>
          </button>
          <button
            onClick={() => setActiveTab('software')}
            className={`py-3 px-1 border-b-2 text-sm font-medium transition-colors ${
              activeTab === 'software'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Software ({submission.software?.length || 0})
            </div>
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'processes' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-4">
              <CardTitle className="text-lg">Running Processes</CardTitle>
              {/* Filter Controls */}
              <div className="flex items-center gap-2 ml-4">
                <span className="text-sm text-gray-500">Filter:</span>
                <select
                  value={processFilter}
                  onChange={(e) => setProcessFilter(e.target.value)}
                  className="text-sm border border-gray-300 rounded-md px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                >
                  <option value="all">All ({submission.processes?.length || 0})</option>
                  <option value="flagged">Flagged ({submission.processes?.filter(p => p.flagged).length || 0})</option>
                  <option value="not-flagged">Not Flagged ({submission.processes?.filter(p => !p.flagged).length || 0})</option>
                </select>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleExportProcesses} className="hidden md:flex">
              <Download className="h-4 w-4" />
              Export Processes
            </Button>
          </CardHeader>
          <CardContent>
            {submission.processes?.length === 0 ? (
              <p className="text-center py-8 text-gray-500">No processes recorded</p>
            ) : (
              <div className="max-h-[500px] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>PID</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Executable Path</TableHead>
                      <TableHead className="text-center">Flagged</TableHead>
                      {isSuperAdmin && <TableHead className="text-center">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {submission.processes
                      ?.map((proc, index) => ({ ...proc, originalIndex: index }))
                      .filter(proc => {
                        if (processFilter === 'flagged') return proc.flagged
                        if (processFilter === 'not-flagged') return !proc.flagged
                        return true
                      })
                      .map((proc) => (
                      <TableRow key={proc.originalIndex} className={proc.flagged ? 'bg-orange-50' : ''}>
                        <TableCell className="font-medium">{proc.name}</TableCell>
                        <TableCell className="text-gray-500">{proc.pid}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{proc.status}</Badge>
                        </TableCell>
                        <TableCell className="text-gray-500 text-xs max-w-[300px] truncate" title={proc.exe}>
                          {proc.exe || '-'}
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant={proc.flagged ? 'destructive' : 'outline'}
                            size="sm"
                            onClick={() => handleToggleFlag('processes', proc.originalIndex)}
                            disabled={saving}
                          >
                            {proc.flagged ? 'Flagged' : 'Not Flagged'}
                          </Button>
                        </TableCell>
                        {isSuperAdmin && (
                          <TableCell className="text-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteItemDialog({
                                open: true,
                                type: 'processes',
                                index: proc.originalIndex,
                                name: proc.name
                              })}
                              disabled={saving}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'software' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-4">
              <CardTitle className="text-lg">Installed Software</CardTitle>
              {/* Filter Controls */}
              <div className="flex items-center gap-2 ml-4">
                <span className="text-sm text-gray-500">Filter:</span>
                <select
                  value={softwareFilter}
                  onChange={(e) => setSoftwareFilter(e.target.value)}
                  className="text-sm border border-gray-300 rounded-md px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                >
                  <option value="all">All ({submission.software?.length || 0})</option>
                  <option value="flagged">Flagged ({submission.software?.filter(s => s.flagged).length || 0})</option>
                  <option value="not-flagged">Not Flagged ({submission.software?.filter(s => !s.flagged).length || 0})</option>
                </select>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleExportSoftware} className="hidden md:flex">
              <Download className="h-4 w-4" />
              Export Software
            </Button>
          </CardHeader>
          <CardContent>
            {submission.software?.length === 0 ? (
              <p className="text-center py-8 text-gray-500">No software recorded</p>
            ) : (
              <div className="max-h-[500px] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead>Publisher</TableHead>
                      <TableHead>Install Date</TableHead>
                      <TableHead className="text-center">Flagged</TableHead>
                      {isSuperAdmin && <TableHead className="text-center">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {submission.software
                      ?.map((soft, index) => ({ ...soft, originalIndex: index }))
                      .filter(soft => {
                        if (softwareFilter === 'flagged') return soft.flagged
                        if (softwareFilter === 'not-flagged') return !soft.flagged
                        return true
                      })
                      .map((soft) => (
                      <TableRow key={soft.originalIndex} className={soft.flagged ? 'bg-red-50' : ''}>
                        <TableCell className="font-medium">{soft.name}</TableCell>
                        <TableCell className="text-gray-500">{soft.version || '-'}</TableCell>
                        <TableCell className="text-gray-500">{soft.publisher || '-'}</TableCell>
                        <TableCell className="text-gray-500">{soft.install_date || '-'}</TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant={soft.flagged ? 'destructive' : 'outline'}
                            size="sm"
                            onClick={() => handleToggleFlag('software', soft.originalIndex)}
                            disabled={saving}
                          >
                            {soft.flagged ? 'Flagged' : 'Not Flagged'}
                          </Button>
                        </TableCell>
                        {isSuperAdmin && (
                          <TableCell className="text-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteItemDialog({
                                open: true,
                                type: 'software',
                                index: soft.originalIndex,
                                name: soft.name
                              })}
                              disabled={saving}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Saving Indicator */}
      {saving && (
        <div className="fixed bottom-4 right-4 bg-primary text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2">
          <LoadingSpinner className="h-4 w-4" color="text-white" />
          Saving...
        </div>
      )}

      {/* Delete Item Dialog (SuperAdmin only) */}
      <AlertDialog
        open={deleteItemDialog.open}
        onClose={() => setDeleteItemDialog({ open: false, type: null, index: null, name: '' })}
        onConfirm={handleDeleteItem}
        title={`Delete ${deleteItemDialog.type === 'processes' ? 'Process' : 'Software'}?`}
        description={`Are you sure you want to permanently delete "${deleteItemDialog.name}" from this submission? This action cannot be undone.`}
        confirmText="Delete"
      />
    </div>
  )
}
