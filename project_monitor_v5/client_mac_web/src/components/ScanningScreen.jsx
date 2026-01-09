import { useState, useEffect } from 'react'
import config from '../config.json'

export default function ScanningScreen({ userInfo, onComplete }) {
  const [progress, setProgress] = useState(0)
  const [currentTask, setCurrentTask] = useState('Initializing system scan...')
  const [scanStartTime] = useState(Date.now())
  const [scanDuration] = useState(
    Math.random() * (config.scanDuration.max - config.scanDuration.min) + config.scanDuration.min
  )

  useEffect(() => {
    const tasks = [
      'Initializing system scan...',
      'Scanning running processes...',
      'Analyzing system processes...',
      'Checking installed applications...',
      'Scanning /Applications directory...',
      'Reading application metadata...',
      'Analyzing software versions...',
      'Cross-referencing flagged items...',
      'Verifying system integrity...',
      'Preparing results...',
      'Finalizing scan...'
    ]

    const interval = setInterval(() => {
      const elapsed = (Date.now() - scanStartTime) / 1000
      const newProgress = Math.min((elapsed / scanDuration) * 100, 100)
      setProgress(newProgress)

      // Update task based on progress
      const taskIndex = Math.floor((newProgress / 100) * tasks.length)
      if (taskIndex < tasks.length) {
        setCurrentTask(tasks[taskIndex])
      }

      // Complete scan
      if (newProgress >= 100) {
        clearInterval(interval)
        setTimeout(() => {
          const results = generateScanResults()
          onComplete(results)
        }, 500)
      }
    }, 100)

    return () => clearInterval(interval)
  }, [scanStartTime, scanDuration, onComplete])

  const generateScanResults = () => {
    const { macProcesses, macSoftware, simulateData } = config

    // Randomly select processes
    const numProcesses = Math.floor(
      Math.random() * (simulateData.maxProcesses - simulateData.minProcesses) + simulateData.minProcesses
    )
    const selectedProcesses = shuffleArray([...macProcesses]).slice(0, numProcesses)
    
    // Add status to processes
    const processes = selectedProcesses.map(proc => ({
      name: proc.name,
      status: 'Running',
      flagged: proc.flagged
    }))

    // Randomly select software
    const numSoftware = Math.floor(
      Math.random() * (simulateData.maxSoftware - simulateData.minSoftware) + simulateData.minSoftware
    )
    const selectedSoftware = shuffleArray([...macSoftware]).slice(0, numSoftware)
    
    // Format software
    const software = selectedSoftware.map(soft => ({
      name: soft.name,
      version: soft.version,
      flagged: soft.flagged
    }))

    return { processes, software }
  }

  const shuffleArray = (array) => {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]]
    }
    return array
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-blue-50 via-white to-gray-50">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-teal-100 rounded-2xl mb-4">
            <svg 
              className="w-10 h-10 text-teal-600 animate-spin" 
              fill="none" 
              viewBox="0 0 24 24"
            >
              <circle 
                className="opacity-25" 
                cx="12" 
                cy="12" 
                r="10" 
                stroke="currentColor" 
                strokeWidth="4"
              />
              <path 
                className="opacity-75" 
                fill="currentColor" 
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Scanning System
          </h1>
          <p className="text-gray-600">
            Analyzing processes and installed software...
          </p>
        </div>

        {/* Scan Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="p-8">
            {/* User Info */}
            <div className="bg-gray-50 rounded-xl p-4 mb-6">
              <div className="flex items-center gap-3 text-sm">
                <div className="flex-1">
                  <span className="text-gray-600">Student:</span>
                  <span className="ml-2 font-semibold text-gray-900">{userInfo.name}</span>
                </div>
                <div className="flex-1">
                  <span className="text-gray-600">Roll:</span>
                  <span className="ml-2 font-semibold text-gray-900">{userInfo.rollNumber}</span>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700">Scan Progress</span>
                <span className="text-sm font-semibold text-teal-600">{Math.floor(progress)}%</span>
              </div>
              <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-300 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Current Task */}
            <div className="flex items-center gap-3 text-sm">
              <div className="flex-shrink-0">
                <div className="w-2 h-2 bg-teal-600 rounded-full animate-pulse" />
              </div>
              <p className="text-gray-700 font-medium">{currentTask}</p>
            </div>

            {/* Scanning Animation */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[...Array(9)].map((_, i) => (
                <div
                  key={i}
                  className="h-2 bg-gray-200 rounded-full overflow-hidden"
                  style={{
                    animationDelay: `${i * 0.1}s`
                  }}
                >
                  <div 
                    className="h-full bg-teal-300 animate-pulse"
                    style={{
                      width: `${Math.random() * 60 + 20}%`
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Info */}
        <p className="text-center text-sm text-gray-500 mt-6">
          Please wait while we scan your system...
        </p>
      </div>
    </div>
  )
}
