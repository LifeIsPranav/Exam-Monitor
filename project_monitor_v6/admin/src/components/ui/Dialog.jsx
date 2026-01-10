import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { Button } from './Button'

export function Dialog({ open, onClose, children, fullScreenOnMobile = false }) {
  // Prevent body scroll when dialog is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className={cn(
        'relative z-50 w-full bg-white shadow-xl animate-in fade-in-0',
        // Mobile: slide up from bottom, full width, rounded top corners
        'rounded-t-2xl md:rounded-xl',
        'max-h-[90vh] md:max-h-[85vh] overflow-auto',
        // Desktop: centered modal with max width
        'md:max-w-lg md:mx-4',
        // Animation
        'slide-in-from-bottom-4 md:slide-in-from-bottom-0 md:zoom-in-95',
        // Full screen on mobile option
        fullScreenOnMobile && 'h-[95vh] md:h-auto rounded-t-2xl md:rounded-xl'
      )}>
        {/* Mobile drag handle */}
        <div className="md:hidden flex justify-center py-2">
          <div className="w-10 h-1 rounded-full bg-gray-300" />
        </div>
        <div className="p-4 md:p-6">
          {children}
        </div>
      </div>
    </div>,
    document.body
  )
}

export function DialogHeader({ className, ...props }) {
  return (
    <div
      className={cn('flex flex-col space-y-1.5 text-center sm:text-left', className)}
      {...props}
    />
  )
}

export function DialogTitle({ className, ...props }) {
  return (
    <h2
      className={cn('text-lg font-semibold leading-none tracking-tight', className)}
      {...props}
    />
  )
}

export function DialogDescription({ className, ...props }) {
  return (
    <p
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

export function DialogFooter({ className, ...props }) {
  return (
    <div
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end mt-6', className)}
      {...props}
    />
  )
}

export function AlertDialog({ 
  open, 
  onClose, 
  onConfirm, 
  title, 
  description, 
  confirmText = 'Confirm', 
  variant = 'destructive',
  requireConfirmation = false,
  confirmationPhrase = ''
}) {
  const [inputValue, setInputValue] = useState('')
  const isConfirmDisabled = requireConfirmation && inputValue !== confirmationPhrase

  // Reset input when dialog closes
  useEffect(() => {
    if (!open) {
      setInputValue('')
    }
  }, [open])

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-2">{description}</DialogDescription>
      </DialogHeader>
      
      {requireConfirmation && (
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Type <code className="px-1.5 py-0.5 bg-gray-100 text-gray-800 rounded text-xs font-mono">{confirmationPhrase}</code> to confirm:
          </label>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={confirmationPhrase}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
            autoFocus
          />
        </div>
      )}
      
      <DialogFooter>
        <Button variant="outline" onClick={onClose} className="w-full sm:w-auto">
          Cancel
        </Button>
        <Button 
          variant={variant} 
          onClick={onConfirm} 
          className="w-full sm:w-auto"
          disabled={isConfirmDisabled}
        >
          {confirmText}
        </Button>
      </DialogFooter>
    </Dialog>
  )
}

// Full screen dialog for mobile forms
export function FormDialog({ open, onClose, title, children }) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 bg-white md:flex md:items-center md:justify-center md:bg-black/50">
      {/* Desktop backdrop */}
      <div className="hidden md:block fixed inset-0" onClick={onClose} />
      
      {/* Content */}
      <div className="relative z-50 h-full md:h-auto md:max-h-[90vh] md:w-full md:max-w-lg md:rounded-xl md:bg-white md:shadow-xl overflow-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between h-14 px-4 border-b border-gray-200 bg-white">
          <button
            onClick={onClose}
            className="p-2 -ml-2 text-gray-500 hover:text-gray-900 rounded-lg"
          >
            <X className="h-5 w-5" />
          </button>
          <h2 className="font-semibold text-gray-900">{title}</h2>
          <div className="w-9" /> {/* Spacer for centering */}
        </div>
        
        {/* Body */}
        <div className="p-4">
          {children}
        </div>
      </div>
    </div>,
    document.body
  )
}
