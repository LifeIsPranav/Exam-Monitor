import { cn } from '../../lib/utils'

export function Table({ className, ...props }) {
  return (
    <div className="relative w-full overflow-x-auto -mx-4 md:mx-0">
      <div className="inline-block min-w-full align-middle px-4 md:px-0">
        <table
          className={cn('w-full caption-bottom text-sm', className)}
          {...props}
        />
      </div>
    </div>
  )
}

export function TableHeader({ className, ...props }) {
  return <thead className={cn('[&_tr]:border-b', className)} {...props} />
}

export function TableBody({ className, ...props }) {
  return (
    <tbody
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  )
}

export function TableFooter({ className, ...props }) {
  return (
    <tfoot
      className={cn(
        'border-t bg-muted/50 font-medium [&>tr]:last:border-b-0',
        className
      )}
      {...props}
    />
  )
}

export function TableRow({ className, ...props }) {
  return (
    <tr
      className={cn(
        'border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted',
        className
      )}
      {...props}
    />
  )
}

export function TableHead({ className, ...props }) {
  return (
    <th
      className={cn(
        'h-10 md:h-12 px-2 md:px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0 text-xs md:text-sm whitespace-nowrap',
        className
      )}
      {...props}
    />
  )
}

export function TableCell({ className, ...props }) {
  return (
    <td
      className={cn('p-2 md:p-4 align-middle [&:has([role=checkbox])]:pr-0 text-xs md:text-sm', className)}
      {...props}
    />
  )
}

// Mobile-friendly card view for table data
export function MobileCard({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'bg-white rounded-lg border border-gray-200 p-4 space-y-3 shadow-sm',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function MobileCardRow({ label, value, className, ...props }) {
  return (
    <div className={cn('flex justify-between items-start gap-2', className)} {...props}>
      <span className="text-xs text-gray-500 font-medium">{label}</span>
      <span className="text-sm text-gray-900 text-right">{value}</span>
    </div>
  )
}

// Responsive table container that switches to cards on mobile
export function ResponsiveTable({ 
  children, 
  mobileContent, 
  className,
  showTableOnMobile = false,
  ...props 
}) {
  return (
    <>
      {/* Desktop Table */}
      <div className={cn(showTableOnMobile ? 'block' : 'hidden md:block', className)} {...props}>
        {children}
      </div>
      {/* Mobile Cards */}
      {mobileContent && !showTableOnMobile && (
        <div className="md:hidden space-y-3">
          {mobileContent}
        </div>
      )}
    </>
  )
}
