# BUG REPORT: `mark_action_complete` and `update_action_progress` tools fail with 'not found' error

**Date:** 2025-10-08

**Summary:**

The `mark_action_complete` and `update_action_progress` tools consistently fail with a 'not found' error, even when provided with a valid `actionStepName`. This prevents the user from updating the status of action steps in structural tension charts.

**Steps to Reproduce:**

1. Create a new structural tension chart with at least one action step using the `create_structural_tension_chart` tool.
2. Note the `actionStepName` from the output of the `create_structural_tension_chart` tool (e.g., `chart_1759955157984_action_1`).
3. Attempt to mark the action step as complete using the `mark_action_complete` tool with the noted `actionStepName`.

**Expected Behavior:**

The `mark_action_complete` tool should successfully mark the action step as complete.

**Actual Behavior:**

The `mark_action_complete` tool fails with the following error: `MCP error -32603: Action step <actionStepName> not found`.

**Additional Information:**

- The same issue occurs with the `update_action_progress` tool.
- The issue persists even when using the `list_active_charts` tool to verify the existence of the chart and its action steps.
- The issue appears to be with the tools themselves, as the `create_structural_tension_chart` and `add_action_step` tools appear to be functioning correctly.
