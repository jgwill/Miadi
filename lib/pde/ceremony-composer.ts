import { PDETreeNode, PDEArtifact } from '@/lib/pde/tree-reader';

/**
 * Compose ceremony perspectives from a PDE tree
 * Returns three views: Engineer, Ceremony, Story
 * Each view renders the same PDE tree through a different lens
 */

export interface CeremonyPerspectives {
  engineer: string; // Technical view: schema, structure, artifacts
  ceremony: string; // Ceremonial view: relational, phases, accountability
  story: string;    // Story view: narrative arc, beats, transformation
}

/**
 * Compose Engineer view: technical precision, structure, artifacts
 */
function composeEngineerView(tree: PDETreeNode, allArtifacts: { [pde_id: string]: PDEArtifact[] }): string {
  let output = '## Engineer View: Technical Structure\n\n';

  output += `**PDE Tree Root**: \`${tree.root_pde_id.substring(0, 8)}...\`\n`;
  output += `**Session**: \`${tree.session_id.substring(0, 8)}...\`\n`;
  output += `**Depth**: ${tree.depth}\n\n`;

  // Artifact inventory
  const totalArtifacts = Object.values(allArtifacts).reduce((sum, arr) => sum + arr.length, 0);
  const markdownCount = Object.values(allArtifacts).reduce(
    (sum, arr) => sum + arr.filter(a => a.kind === 'markdown').length,
    0
  );
  const jsonCount = Object.values(allArtifacts).reduce(
    (sum, arr) => sum + arr.filter(a => a.kind === 'json').length,
    0
  );

  output += '### Artifacts Inventory\n';
  output += `- Total files: ${totalArtifacts}\n`;
  output += `- Markdown: ${markdownCount}\n`;
  output += `- JSON: ${jsonCount}\n`;
  output += `- Other: ${totalArtifacts - markdownCount - jsonCount}\n\n`;

  // Tree structure
  output += '### Tree Structure\n';
  output += renderTreeStructure(tree, 0);

  // Metadata
  output += '\n### Metadata\n';
  output += `- Created: ${tree.meta.created_at}\n`;
  output += `- Updated: ${tree.meta.updated_at}\n`;
  output += `- Engine: ${tree.meta.engine}\n`;
  output += `- Model: ${tree.meta.model}\n`;

  return output;
}

/**
 * Compose Ceremony view: relational, phases, accountability
 */
function composeCeremonyView(tree: PDETreeNode, allArtifacts: { [pde_id: string]: PDEArtifact[] }): string {
  let output = '## Ceremony View: Relational Accountability\n\n';

  output += `**Root Session**: \`${tree.session_id.substring(0, 8)}...\`\n`;
  output += `**Participants**: Tree reader, decomposer, composer, archivist\n`;
  output += `**Gathering**: ${tree.children.length} child ceremonies\n\n`;

  // Lineage narrative
  output += '### Lineage & Kinship\n';
  output += `This ceremony gathers ${1 + tree.children.length} PDE nodes in shared session.\n`;
  output += `Root holds the original intent; children unfold variations.\n`;
  output += `All share session \`${tree.session_id.substring(0, 8)}...\` for coherence.\n\n`;

  // Phases
  output += '### Ceremony Phases\n';
  output += '1. **Invocation**: Root PDE defines the original inquiry\n';
  output += `2. **Unfold**: ${tree.children.length} child PDEs explore sub-intentions\n`;
  output += '3. **Gather**: Tree-reader collects all artifacts (lineage chain intact)\n';
  output += '4. **Compose**: Three perspectives emerge from single source\n';
  output += '5. **Archive**: Consumed tree persists to ledger (Redis + mino gist)\n\n';

  // Accountability
  output += '### Accountability & Witness\n';
  output += `- Root PDE ID: ${tree.root_pde_id.substring(0, 8)}...\n`;
  output += `- Session ID: ${tree.session_id.substring(0, 8)}...\n`;
  output += `- Artifacts harvested: ${Object.values(allArtifacts).reduce((sum, arr) => sum + arr.length, 0)}\n`;
  output += `- Ceremony completed: ${new Date().toISOString()}\n`;

  return output;
}

/**
 * Compose Story view: narrative arc, beats, transformation
 */
function composeStoryView(tree: PDETreeNode, allArtifacts: { [pde_id: string]: PDEArtifact[] }): string {
  let output = '## Story View: Narrative Transformation\n\n';

  output += `**Setting**: A single session (\`${tree.session_id.substring(0, 8)}...\`)\n`;
  output += `**Cast**: One root inquiry and ${tree.children.length} variations\n\n`;

  // Story beats
  output += '### The Narrative Arc\n\n';

  output += `**Act I — The Inquiry**\n`;
  output += `A question is asked (Root PDE). The root inquiry carries the original spark.\n`;
  output += `The decomposer's engine (${tree.meta.engine} / ${tree.meta.model}) awakens to this possibility.\n\n`;

  output += `**Act II — The Unfolding**\n`;
  if (tree.children.length > 0) {
    output += `The question branches into ${tree.children.length} paths:\n`;
    tree.children.forEach((child, i) => {
      output += `- Path ${i + 1}: \`${child.pde_id.substring(0, 20)}...\`\n`;
    });
    output += `Each child carries the same session energy, exploring a different facet.\n`;
  } else {
    output += `The question stands alone—a root with no branches yet.\n`;
  }
  output += '\n';

  output += `**Act III — The Gathering**\n`;
  output += `All artifacts flow together. The tree-reader walks the lineage chain.\n`;
  output += `${Object.values(allArtifacts).reduce((sum, arr) => sum + arr.length, 0)} artifacts bear witness to the inquiry's depth.\n`;
  output += `Engineer, Ceremony, and Story perspectives emerge—three ways of knowing, one truth.\n\n`;

  // Transformation
  output += '### Transformation\n';
  output += 'What began as a question becomes a complete record:\n';
  output += '- All branches visible\n';
  output += '- All artifacts accessible\n';
  output += '- Perspectives preserved\n';
  output += '- Legacy committed (Redis + gist)\n';

  return output;
}

/**
 * Helper: Render tree structure as text
 */
function renderTreeStructure(node: PDETreeNode, depth: number): string {
  const indent = '  '.repeat(depth);
  const marker = node.kind === 'root' ? '📦' : '📄';
  let output = `${indent}${marker} ${node.pde_id.substring(0, 20)}...\n`;

  if (node.children.length > 0) {
    for (const child of node.children) {
      output += renderTreeStructure(child, depth + 1);
    }
  }

  return output;
}

/**
 * Main function: compose all three perspectives
 */
export async function composeCeremonyPerspectives(
  tree: PDETreeNode,
  allArtifacts: { [pde_id: string]: PDEArtifact[] }
): Promise<CeremonyPerspectives> {
  return {
    engineer: composeEngineerView(tree, allArtifacts),
    ceremony: composeCeremonyView(tree, allArtifacts),
    story: composeStoryView(tree, allArtifacts),
  };
}

export default {
  composeCeremonyPerspectives,
};
