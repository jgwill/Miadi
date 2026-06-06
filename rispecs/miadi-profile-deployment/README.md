# Miadi Profile Deployment

**Status**: Draft  
**Branch**: `issue-230-mighty-eagle-pde-20260413`  
**Related Issues**: `jgwill/Miadi#230`, `jgwill/gaia#44`

## Intent

This RISE spec preserves the deployment-profile thinking that emerged during Mighty Eagle.

It distinguishes:

- **Host** — where Miadi runs
- **Environment** — what role that runtime plays (`lab`, `staging`, `production`, `dev`)
- **Deployment Profile** — the explicit contract joining host + environment + runtime responsibilities

## Why this spec exists

Miadi has lived through multiple implicit assumptions:

- one canonical machine
- one canonical path
- one canonical webhook story
- one blurred boundary between Vercel and self-hosted runtime duties

This spec makes plurality explicit.

## RISE framing

Inspired by:
- `/workspace/llms/llms-rise-framework.txt`
- `/workspace/llms/llms-creative-orientation.txt`
- `/workspace/llms/llms-structural-tension-charts.txt`

The spec treats deployment architecture as a **creative outcome** to be brought into being, not as a pile of deployment problems to eliminate.

## Core creation

Create a Miadi architecture where multiple deployment profiles can coexist clearly, including:

- `vercel-production`
- `host-lab`
- `host-production`

Each profile should explicitly declare its owned responsibilities, paths, URLs, and operational boundaries.

## Files

- `00-miadi-profile-deployment-master.spec.md` — master RISE specification
