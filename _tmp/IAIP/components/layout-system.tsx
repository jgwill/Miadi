"use client"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface ContainerProps {
  children: ReactNode
  className?: string
  size?: "sm" | "md" | "lg" | "xl" | "full"
  padding?: "none" | "sm" | "md" | "lg"
}

export function Container({ children, className, size = "lg", padding = "md" }: ContainerProps) {
  const sizeClasses = {
    sm: "max-w-2xl",
    md: "max-w-4xl",
    lg: "max-w-6xl",
    xl: "max-w-7xl",
    full: "max-w-full",
  }

  const paddingClasses = {
    none: "",
    sm: "px-2 sm:px-4",
    md: "px-4 sm:px-6 lg:px-8",
    lg: "px-6 sm:px-8 lg:px-12",
  }

  return <div className={cn("mx-auto w-full", sizeClasses[size], paddingClasses[padding], className)}>{children}</div>
}

interface GridProps {
  children: ReactNode
  className?: string
  cols?: {
    default?: number
    sm?: number
    md?: number
    lg?: number
    xl?: number
  }
  gap?: "none" | "sm" | "md" | "lg" | "xl"
}

export function Grid({ children, className, cols = { default: 1, md: 2, lg: 3 }, gap = "md" }: GridProps) {
  const gapClasses = {
    none: "gap-0",
    sm: "gap-2 sm:gap-3",
    md: "gap-4 sm:gap-6",
    lg: "gap-6 sm:gap-8",
    xl: "gap-8 sm:gap-12",
  }

  const getColsClass = () => {
    const classes = []

    if (cols.default) classes.push(`grid-cols-${cols.default}`)
    if (cols.sm) classes.push(`sm:grid-cols-${cols.sm}`)
    if (cols.md) classes.push(`md:grid-cols-${cols.md}`)
    if (cols.lg) classes.push(`lg:grid-cols-${cols.lg}`)
    if (cols.xl) classes.push(`xl:grid-cols-${cols.xl}`)

    return classes.join(" ")
  }

  return <div className={cn("grid", getColsClass(), gapClasses[gap], className)}>{children}</div>
}

interface FlexProps {
  children: ReactNode
  className?: string
  direction?: "row" | "col"
  align?: "start" | "center" | "end" | "stretch"
  justify?: "start" | "center" | "end" | "between" | "around" | "evenly"
  wrap?: boolean
  gap?: "none" | "sm" | "md" | "lg" | "xl"
}

export function Flex({
  children,
  className,
  direction = "row",
  align = "start",
  justify = "start",
  wrap = false,
  gap = "none",
}: FlexProps) {
  const directionClasses = {
    row: "flex-row",
    col: "flex-col",
  }

  const alignClasses = {
    start: "items-start",
    center: "items-center",
    end: "items-end",
    stretch: "items-stretch",
  }

  const justifyClasses = {
    start: "justify-start",
    center: "justify-center",
    end: "justify-end",
    between: "justify-between",
    around: "justify-around",
    evenly: "justify-evenly",
  }

  const gapClasses = {
    none: "",
    sm: "gap-2",
    md: "gap-4",
    lg: "gap-6",
    xl: "gap-8",
  }

  return (
    <div
      className={cn(
        "flex",
        directionClasses[direction],
        alignClasses[align],
        justifyClasses[justify],
        wrap && "flex-wrap",
        gapClasses[gap],
        className,
      )}
    >
      {children}
    </div>
  )
}

interface StackProps {
  children: ReactNode
  className?: string
  space?: "none" | "xs" | "sm" | "md" | "lg" | "xl"
  align?: "start" | "center" | "end" | "stretch"
}

export function Stack({ children, className, space = "md", align = "stretch" }: StackProps) {
  const spaceClasses = {
    none: "space-y-0",
    xs: "space-y-1",
    sm: "space-y-2",
    md: "space-y-4",
    lg: "space-y-6",
    xl: "space-y-8",
  }

  const alignClasses = {
    start: "items-start",
    center: "items-center",
    end: "items-end",
    stretch: "items-stretch",
  }

  return <div className={cn("flex flex-col", spaceClasses[space], alignClasses[align], className)}>{children}</div>
}

interface ResponsiveProps {
  children: ReactNode
  className?: string
  show?: {
    mobile?: boolean
    tablet?: boolean
    desktop?: boolean
  }
}

export function Responsive({
  children,
  className,
  show = { mobile: true, tablet: true, desktop: true },
}: ResponsiveProps) {
  const getVisibilityClasses = () => {
    const classes = []

    if (!show.mobile) classes.push("hidden")
    if (show.mobile && !show.tablet) classes.push("sm:hidden")
    if (!show.tablet && show.desktop) classes.push("hidden md:block")
    if (show.tablet && !show.desktop) classes.push("md:hidden")
    if (!show.mobile && show.tablet) classes.push("hidden sm:block")
    if (!show.mobile && !show.tablet && show.desktop) classes.push("hidden lg:block")

    return classes.join(" ")
  }

  return <div className={cn(getVisibilityClasses(), className)}>{children}</div>
}

interface SectionProps {
  children: ReactNode
  className?: string
  padding?: "none" | "sm" | "md" | "lg" | "xl"
  background?: "none" | "muted" | "card" | "primary" | "accent"
}

export function Section({ children, className, padding = "lg", background = "none" }: SectionProps) {
  const paddingClasses = {
    none: "",
    sm: "py-4 sm:py-6",
    md: "py-6 sm:py-8 lg:py-12",
    lg: "py-8 sm:py-12 lg:py-16",
    xl: "py-12 sm:py-16 lg:py-24",
  }

  const backgroundClasses = {
    none: "",
    muted: "bg-muted/30",
    card: "bg-card",
    primary: "bg-primary text-primary-foreground",
    accent: "bg-accent text-accent-foreground",
  }

  return <section className={cn(paddingClasses[padding], backgroundClasses[background], className)}>{children}</section>
}
