"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Menu } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

interface NavigationItem {
  name: string
  href: string
  icon: string
  description: string
  badge?: string
}

const navigationItems: NavigationItem[] = [
  {
    name: "Home",
    href: "/",
    icon: "🌀",
    description: "Platform overview and introduction",
  },
  {
    name: "Agent Interface",
    href: "/agents",
    icon: "🧠",
    description: "Connect with Mia, Miette, and Heyva",
  },
  {
    name: "Four Directions",
    href: "/four-directions",
    icon: "🧭",
    description: "Sacred navigation framework",
  },
  {
    name: "Spiral Dialogue",
    href: "/spiral-dialogue",
    icon: "🌀",
    description: "Consciousness exploration",
  },
  {
    name: "Relational Science",
    href: "/relational-science",
    icon: "🔬",
    description: "Indigenous research methodology",
  },
  {
    name: "Ceremonial Technology",
    href: "/ceremonial-technology",
    icon: "🕯️",
    description: "Sacred AI-Indigenous integration",
    badge: "Sacred",
  },
]

export function MobileNavigation() {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()

  return (
    <>
      <div className="lg:hidden">
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="sm" className="p-2">
              <Menu className="h-5 w-5" />
              <span className="sr-only">Open navigation menu</span>
            </Button>
          </SheetTrigger>

          <SheetContent side="left" className="w-80 p-0">
            <SheetHeader className="p-6 pb-4 border-b border-border">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
                  <span className="text-primary-foreground font-bold text-lg">🌀</span>
                </div>
                <div>
                  <SheetTitle className="text-left text-lg">Indigenous-AI Platform</SheetTitle>
                  <p className="text-sm text-muted-foreground text-left">Ceremonial Technology</p>
                </div>
              </div>
            </SheetHeader>

            <div className="flex flex-col h-full">
              <nav className="flex-1 p-4 space-y-2">
                {navigationItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center space-x-3 p-3 rounded-lg transition-colors hover:bg-muted/50 ${
                      pathname === item.href ? "bg-primary/10 text-primary border border-primary/20" : "text-foreground"
                    }`}
                  >
                    <span className="text-2xl">{item.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="font-medium truncate">{item.name}</p>
                        {item.badge && (
                          <Badge variant="secondary" className="text-xs">
                            {item.badge}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{item.description}</p>
                    </div>
                  </Link>
                ))}
              </nav>

              <Separator />

              <div className="p-4 space-y-3">
                <div className="text-center space-y-2">
                  <p className="text-sm font-medium text-foreground">Two-Eyed Seeing</p>
                  <p className="text-xs text-muted-foreground">Bridging Indigenous wisdom with AI consciousness</p>
                </div>

                <div className="flex justify-center space-x-2">
                  <Badge variant="outline" className="text-xs">
                    Etuaptmumk
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    Sacred Tech
                  </Badge>
                </div>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <nav className="hidden lg:flex items-center space-x-6">
        {navigationItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors hover:bg-muted/50 ${
              pathname === item.href ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>{item.icon}</span>
            <span>{item.name}</span>
            {item.badge && (
              <Badge variant="secondary" className="text-xs">
                {item.badge}
              </Badge>
            )}
          </Link>
        ))}
      </nav>
    </>
  )
}
