export function LoadingSpinner({ className = "h-8 w-8", color = "text-blue-500" }) {
  return (
    <div className={`${className} ${color}`}>
      <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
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
  )
}

// Alternative modern loader variants
export function LoadingDots({ className = "h-8", color = "text-blue-500" }) {
  return (
    <div className={`flex items-center justify-center space-x-2 ${className}`}>
      <div className={`h-2 w-2 rounded-full ${color} animate-bounce [animation-delay:-0.3s]`}></div>
      <div className={`h-2 w-2 rounded-full ${color} animate-bounce [animation-delay:-0.15s]`}></div>
      <div className={`h-2 w-2 rounded-full ${color} animate-bounce`}></div>
    </div>
  )
}

export function LoadingPulse({ className = "h-12 w-12", color = "text-blue-500" }) {
  return (
    <div className={`relative ${className}`}>
      <div className={`absolute inset-0 rounded-full ${color} opacity-75 animate-ping`}></div>
      <div className={`relative rounded-full ${color} h-full w-full opacity-100`}></div>
    </div>
  )
}
