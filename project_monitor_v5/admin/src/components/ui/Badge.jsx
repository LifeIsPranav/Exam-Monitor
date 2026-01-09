import { cn } from '../../lib/utils'

export function Badge({ className, variant = 'default', size = 'default', ...props }) {
  const variants = {
    default: 'bg-primary/10 text-primary border-primary/20',
    secondary: 'bg-secondary text-secondary-foreground border-secondary',
    destructive: 'bg-destructive/10 text-destructive border-destructive/20',
    success: 'bg-green-50 text-green-700 border-green-200',
    warning: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    outline: 'text-foreground border-border',
  }

  const sizes = {
    default: 'px-2.5 py-0.5 text-xs',
    sm: 'px-2 py-0.5 text-[10px]',
    lg: 'px-3 py-1 text-sm',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-semibold transition-colors whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  )
}

// Status dot badge for compact display
export function StatusDot({ status, className }) {
  const colors = {
    online: 'bg-green-500',
    offline: 'bg-gray-400',
    warning: 'bg-yellow-500',
    error: 'bg-red-500',
  }

  return (
    <span className={cn('relative flex h-2 w-2', className)}>
      <span className={cn('absolute inline-flex h-full w-full rounded-full opacity-75', colors[status], status === 'online' && 'animate-ping')} />
      <span className={cn('relative inline-flex rounded-full h-2 w-2', colors[status])} />
    </span>
  )
}
