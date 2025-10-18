import { RelationalScienceModel } from "@/components/relational-science-model"
import { Container, Section, Stack, Flex } from "@/components/layout-system"

export default function RelationalSciencePage() {
  return (
    <div className="min-h-screen bg-background">
      <Section padding="md">
        <Container>
          <Stack space="lg">
            <div className="text-center">
              <Flex align="center" justify="center" gap="md" className="mb-4">
                <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
                  <span className="text-primary-foreground font-bold text-xl">🔬</span>
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-foreground">Relational Science Model</h1>
                  <p className="text-muted-foreground">Indigenous research methodology framework</p>
                </div>
              </Flex>
            </div>

            <RelationalScienceModel />
          </Stack>
        </Container>
      </Section>
    </div>
  )
}
