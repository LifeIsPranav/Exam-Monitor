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
        alert('Data submitted successfully! You may close this window.')
      } else {
        alert(`Submission failed: ${data.error || data.message || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Submission error:', error)
      alert('Failed to submit data. Please check your connection and try again.')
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
    </div>
  )
}

export default App
