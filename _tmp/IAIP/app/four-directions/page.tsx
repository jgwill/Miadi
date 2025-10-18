import { FourDirections } from "@/components/four-directions"
import { Container, Section, Stack, Flex } from "@/components/layout-system"

export default function FourDirectionsPage() {
  return (
    <div className="min-h-screen bg-background">
      <Section padding="md">
        <Container>
          <Stack space="lg">
            <div className="text-center">
              <Flex align="center" justify="center" gap="md" className="mb-4">
                <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
                  <span className="text-primary-foreground font-bold text-xl">🧭</span>
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-foreground">Four Directions Knowledge Framework</h1>
                  <p className="text-muted-foreground">Sacred navigation through Indigenous knowledge systems</p>
                </div>
              </Flex>
            </div>

            <FourDirections />
          </Stack>
        </Container>
      </Section>
    </div>
  )
}
