import * as React from 'react'
import { Slot } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[4px] font-bold transition-[color,background-color,box-shadow,opacity] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink disabled:pointer-events-none disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-ink hover:bg-accent disabled:bg-border-soft disabled:text-foreground disabled:opacity-100',
        outline: 'border border-primary bg-transparent text-accent hover:bg-primary/10',
        secondary: 'bg-surface-dark text-foreground hover:bg-border-soft',
        ghost: 'text-muted-foreground hover:bg-surface-dark hover:text-foreground',
        destructive: 'bg-destructive text-ink hover:bg-destructive/90',
        link: 'h-auto px-0 normal-case tracking-normal text-accent underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-5 text-[15px]',
        sm: 'h-8 px-3 text-[13px]',
        lg: 'h-[45px] px-6 text-[16px]',
        icon: 'size-10',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
}

export { Button, buttonVariants }
