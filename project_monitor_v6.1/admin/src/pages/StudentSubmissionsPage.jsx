import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { 
  ArrowLeft,
  Eye,
  Clock,
  User,
  UserCheck,
  UserX,
  Hash,
  Mail,
  AlertTriangle,
  FileText,
  Download,
  Router
} from 'lucide-react'
import { adminAPI, settingsAPI, registrationsAPI } from '../lib/api'
import { formatDateTime, downloadCSV } from '../lib/utils'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Button } from '../components/ui/Button'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { useToast } from '../components/ui/Toast'

export default function StudentSubmissionsPage() {
  const [searchParams] = useSearchParams()
  const email = searchParams.get('email')
  const navigate = useNavigate()
  const { addToast } = useToast()
  
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [studentInfo, setStudentInfo] = useState(null)
  const [settings, setSettings] = useState(null)
  const [registeredStudents, setRegisteredStudents] = useState([])

  useEffect(() => {
    if (email) {
      loadSubmissions()
      loadSettings()
    } else {
      navigate('/overview')
    }
  }, [email])

  const loadSettings = async () => {
    try {
      const [settingsRes, registrationsRes] = await Promise.all([
        settingsAPI.getSettings(),
        registrationsAPI.getRegistrations({})
      ])
      console.log('[StudentSubmissions] Settings loaded:', settingsRes.data)
      console.log('[StudentSubmissions] Registered students:', registrationsRes.data)
      setSettings(settingsRes.data)
      setRegisteredStudents(registrationsRes.data.students || [])
    } catch (error) {
      console.error('[StudentSubmissions] Failed to load registration settings:', error)
      // Silently fail - registration feature is optional
    }
  }

  const loadSubmissions = async () => {
    setLoading(true)
    try {
      const response = await adminAPI.getSubmissions({ limit: 10000 })
      // Filter submissions by email
      const studentSubmissions = response.data.submissions.filter(
        sub => sub.email === email
      ).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      
      setSubmissions(studentSubmissions)
      
      // Get student info from the latest submission
      if (studentSubmissions.length > 0) {
        const latest = studentSubmissions[0]
        setStudentInfo({
          name: latest.name,
          rollNumber: latest.rollNumber,
          email: latest.email
        })
      }
    } catch (error) {
      addToast('Failed to load submissions', 'error')
    } finally {
      setLoading(false)
    }
  }

  const getRegistrationStatus = (info) => {
    console.log('[StudentSubmissions] Getting status for:', info)
    console.log('[StudentSubmissions] Settings:', settings)
    console.log('[StudentSubmissions] Registered students count:', registeredStudents.length)
    
    if (!settings?.registrationValidationEnabled || !info) {
      console.log('[StudentSubmissions] Registration feature disabled or no info')
      return null // Feature disabled
    }

    // Check if student is registered using the latest submission info
    const isRegistered = registeredStudents.some(
      student =>
        student.name?.toLowerCase().trim() === info.name?.toLowerCase().trim() &&
        student.rollNumber?.toLowerCase().trim() === info.rollNumber?.toLowerCase().trim() &&
        student.email?.toLowerCase().trim() === info.email?.toLowerCase().trim()
    )

    console.log('[StudentSubmissions] Is registered?', isRegistered)
    return isRegistered ? 'registered' : 'unregistered'
  }

  const renderUserIcon = () => {
    if (!studentInfo) {
      return (
        <div className="p-2 bg-blue-50 rounded-lg">
          <User className="h-5 w-5 text-blue-600" />
        </div>
      )
    }

    const status = getRegistrationStatus(studentInfo)
    console.log('[StudentSubmissions] Rendering icon for status:', status)

    if (!status) {
      // Registration feature is off, show default icon
      return (
        <div className="p-2 bg-blue-50 rounded-lg">
          <User className="h-5 w-5 text-blue-600" />
        </div>
      )
    }

    if (status === 'registered') {
      return (
        <div className="p-2 bg-green-50 rounded-lg">
          <UserCheck className="h-5 w-5 text-green-600" />
        </div>
      )
    }

    // unregistered
    return (
      <div className="p-2 bg-red-50 rounded-lg">
        <UserX className="h-5 w-5 text-red-600" />
      </div>
    )
  }

  const handleExportAll = () => {
    if (submissions.length === 0) {
      addToast('No submissions to export', 'error')
      return
    }

    // Create comprehensive export data from all submissions
    const allData = []
    
    submissions.forEach((sub, subIndex) => {
      const submissionNumber = submissions.length - subIndex
      
      // Add processes
      sub.processes?.forEach(p => {
        allData.push({
          submission_number: submissionNumber,
          timestamp: formatDateTime(sub.timestamp),
          ip_address: sub.ipAddress || '',
          type: 'Process',
          name: p.name,
          detail: p.exe || p.status || '',
          flagged: p.flagged ? 'Yes' : 'No'
        })
      })
      
      // Add software
      sub.software?.forEach(s => {
        allData.push({
          submission_number: submissionNumber,
          timestamp: formatDateTime(sub.timestamp),
          ip_address: sub.ipAddress || '',
          type: 'Software',
          name: s.name,
          detail: s.version || s.publisher || '',
          flagged: s.flagged ? 'Yes' : 'No'
        })
      })
    })

    const filename = `all_submissions_${studentInfo?.rollNumber || studentInfo?.email || 'student'}_${new Date().toISOString().split('T')[0]}.csv`
    downloadCSV(allData, filename)
    addToast('All submissions exported successfully', 'success')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner className="h-8 w-8" color="text-gray-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Student Submissions</h1>
          <p className="text-sm text-gray-500 mt-1">
            All submissions from this student
          </p>
        </div>
        <Button variant="outline" onClick={handleExportAll} disabled={loading || submissions.length === 0} className="hidden md:flex">
          <Download className="h-4 w-4" />
          Export All
        </Button>
        <Button variant="outline" onClick={loadSubmissions} disabled={loading} className="hidden md:flex">
          {loading && <LoadingSpinner className="h-4 w-4" color="text-gray-500" />}
          Refresh
        </Button>
      </div>

      {/* Student Info Card */}
      {studentInfo && (
        <Card>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* Name */}
              <div className="flex items-center gap-3">
                {renderUserIcon()}
                <div>
                  <p className="text-xs text-gray-500 uppercase">Name</p>
                  <p className="font-semibold text-gray-900">{studentInfo.name || 'N/A'}</p>
                </div>
              </div>

              {/* Roll Number */}
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-50 rounded-lg">
                  <Hash className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Roll Number</p>
                  <p className="font-semibold text-gray-900">{studentInfo.rollNumber || 'N/A'}</p>
                </div>
              </div>

              {/* Email */}
              <div className="flex items-center gap-3">
                <div className="p-2 bg-cyan-50 rounded-lg">
                  <Mail className="h-5 w-5 text-cyan-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Email</p>
                  <p className="font-semibold text-gray-900">{studentInfo.email}</p>
                </div>
              </div>

              {/* Total Submissions */}
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-50 rounded-lg">
                  <FileText className="h-5 w-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Total Submissions</p>
                  <p className="font-semibold text-gray-900">{submissions.length}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Submissions Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Submission History</CardTitle>
        </CardHeader>
        <CardContent>
          {submissions.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No submissions found for this student
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>IP Address</TableHead>
                  {settings?.bssidWhitelistingEnabled && (
                    <TableHead>Pool</TableHead>
                  )}
                  <TableHead>Processes</TableHead>
                  <TableHead>Software</TableHead>
                  <TableHead>Flagged</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissions.map((submission, index) => {
                  const flaggedProcesses = submission.processes?.filter(p => p.flagged).length || 0
                  const flaggedSoftware = submission.software?.filter(s => s.flagged).length || 0
                  const hasFlagged = flaggedProcesses > 0 || flaggedSoftware > 0
                  
                  return (
                    <TableRow key={submission._id}>
                      <TableCell className="font-medium">
                        {submissions.length - index}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-gray-400" />
                          {formatDateTime(submission.timestamp)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="text-gray-600 font-mono text-sm">
                            {submission.ipAddress || 'N/A'}
                          </span>
                          {settings?.ipWhitelistingEnabled && submission.ipAddress && (
                            <span 
                              className={`h-2 w-2 rounded-full ${
                                submission.isIPWhitelisted 
                                  ? 'bg-green-500' 
                                  : 'bg-red-500'
                              }`}
                              title={submission.isIPWhitelisted ? 'Whitelisted IP' : 'Blacklisted IP'}
                            />
                          )}
                        </div>
                      </TableCell>
                      {settings?.bssidWhitelistingEnabled && (
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {submission.bssidPoolName ? (
                              <>
                                <Router className="h-4 w-4 text-gray-600" />
                                <span className="text-gray-600 text-sm">
                                  {submission.bssidPoolName}
                                </span>
                                {settings?.bssidWhitelistingEnabled && (
                                  <span 
                                    className="h-2 w-2 rounded-full bg-green-500"
                                    title="Pool matched"
                                  />
                                )}
                              </>
                            ) : (
                              <>
                                <Router className="h-4 w-4 text-gray-400" />
                                <span className="text-gray-400 text-sm">N/A</span>
                                {settings?.bssidWhitelistingEnabled && (
                                  <span 
                                    className="h-2 w-2 rounded-full bg-red-500"
                                    title="No pool match"
                                  />
                                )}
                              </>
                            )}
                          </div>
                        </TableCell>
                      )}
                      <TableCell>{submission.processes?.length || 0}</TableCell>
                      <TableCell>{submission.software?.length || 0}</TableCell>
                      <TableCell>
                        {hasFlagged ? (
                          <Badge variant="danger" className="flex items-center gap-1 w-fit">
                            <AlertTriangle className="h-3 w-3" />
                            {flaggedProcesses + flaggedSoftware}
                          </Badge>
                        ) : (
                          <Badge variant="success">Clean</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/submission/${submission._id}`)}
                        >
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
