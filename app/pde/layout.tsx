export default function PdeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4 max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Prompt Decomposition Engine</h1>
          <p className="text-muted-foreground mt-2">
            Four Directions decomposition dashboard
          </p>
        </div>
        {children}
      </div>
    </div>
  )
}
