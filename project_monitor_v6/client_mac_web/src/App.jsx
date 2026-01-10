import { useState, useEffect } from 'react'
import config from './config.json'
import UserInfoPrompt from './components/UserInfoPrompt'
import ScanningScreen from './components/ScanningScreen'
import ResultsScreen from './components/ResultsScreen'
import NotMacScreen from './components/NotMacScreen'

function App() {
  const [isMac, setIsMac] = useState(false)
  const [stage, setStage] = useState('info') // info, scanning, results
  const [userInfo, setUserInfo] = useState(null)
  const [scanResults, setScanResults] = useState(null)
  const [toast, setToast] = useState(null) // { type: 'success' | 'error', message: string }

  useEffect(() => {
    // Detect macOS (or allow test mode)
    if (config.testMode) {
      // Test mode enabled - allow any platform
      setIsMac(true)
    } else {
      // Production mode - only allow macOS
      const userAgent = navigator.userAgent.toLowerCase()
      const platform = navigator.platform.toLowerCase()
      const isMacOS = userAgent.includes('mac') || platform.includes('mac')
      setIsMac(isMacOS)
    }
  }, [])

  const showToast = (type, message) => {
    setToast({ type, message })
    setTimeout(() => setToast(null), 5000) // Auto-hide after 5 seconds
  }

  const handleUserInfoSubmit = (info) => {
    setUserInfo(info)
    setStage('scanning')
  }

  const handleScanComplete = (results) => {
    setScanResults(results)
    setStage('results')
  }

  const handleSubmitData = async () => {
    try {
      // Get IP address from external service
      let ipAddress = 'Unknown'
      try {
        const ipResponse = await fetch('https://api.ipify.org?format=json')
        if (ipResponse.ok) {
          const ipData = await ipResponse.json()
          ipAddress = ipData.ip
        }
      } catch (ipError) {
        console.error('Failed to fetch IP address:', ipError)
        // Try alternative service
        try {
          const ipResponse2 = await fetch('https://api.my-ip.io/v2/ip.json')
          if (ipResponse2.ok) {
            const ipData2 = await ipResponse2.json()
            ipAddress = ipData2.ip
          }
        } catch {
          console.error('All IP services failed')
        }
      }

      // Prepare data in the same format as Python client
      const submissionData = {
        name: userInfo.name,
        rollNumber: userInfo.rollNumber,
        email: userInfo.email,
        ipAddress: ipAddress,
        buildHash: 'MAC_WEB_CLIENT_v2.2',
        processes: scanResults.processes,
        software: scanResults.software
      }

      const response = await fetch(`${config.serverUrl}/client/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submissionData)
      })

      const data = await response.json()

      if (response.ok) {
        showToast('success', 'Data submitted successfully! You may close this window.')
      } else {
        showToast('error', data.message || data.error || 'Unknown error')
      }
    } catch (error) {
      console.error('Submission error:', error)
      showToast('error', 'Failed to submit data. Please check your connection and try again.')
    }
  }

  if (!isMac) {
    return <NotMacScreen />
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {stage === 'info' && (
        <UserInfoPrompt onSubmit={handleUserInfoSubmit} />
      )}
      
      {stage === 'scanning' && (
        <ScanningScreen 
          userInfo={userInfo}
          onComplete={handleScanComplete}
        />
      )}
      
      {stage === 'results' && (
        <ResultsScreen 
          results={scanResults}
          onSubmit={handleSubmitData}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`max-w-md rounded-xl shadow-2xl border backdrop-blur-sm ${
            toast.type === 'success' 
              ? 'bg-green-50/95 border-green-200' 
              : 'bg-red-50/95 border-red-200'
          } p-4`}>
            <div className="flex items-start gap-3">
              {toast.type === 'success' ? (
                <svg className="w-6 h-6 text-green-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ) : (
                <svg className="w-6 h-6 text-red-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
              <div className="flex-1">
                <h3 className={`font-semibold mb-1 ${
                  toast.type === 'success' ? 'text-green-900' : 'text-red-900'
                }`}>
                  {toast.type === 'success' ? 'Success' : 'Error'}
                </h3>
                <p className={`text-sm ${
                  toast.type === 'success' ? 'text-green-800' : 'text-red-800'
                }`}>
                  {toast.message}
                </p>
              </div>
              <button
                onClick={() => setToast(null)}
                className={`flex-shrink-0 ${
                  toast.type === 'success' ? 'text-green-600 hover:text-green-700' : 'text-red-600 hover:text-red-700'
                }`}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
