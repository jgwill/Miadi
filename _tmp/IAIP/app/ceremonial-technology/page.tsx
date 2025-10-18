import { CeremonialTechnology } from "@/components/ceremonial-technology"
import { Container, Section, Stack, Flex } from "@/components/layout-system"

export default function CeremonialTechnologyPage() {
  return (
    <div className="min-h-screen bg-background">
      <Section padding="md">
        <Container>
          <Stack space="lg">
            <CeremonialTechnology />
          </Stack>
        </Container>
      </Section>
    </div>
  )
}
