# Mighty Eagle

Issue: `jgwill/Miadi#230`  
Companion Gaia issue: `jgwill/gaia#44`

## What was captured

The key idea from Mighty Eagle is now preserved as a simple RISE spec:

- `rispecs/miadi-profile-deployment/README.md`
- `rispecs/miadi-profile-deployment/00-miadi-profile-deployment-master.spec.md`

## Main concept

Miadi should support explicit **deployment profiles** instead of relying on one historical setup.

A deployment profile combines:
- host
- environment
- runtime kind
- responsibility boundaries

## Example profiles

- `vercel-production`
- `host-lab`
- `host-production`

## Companion example file

- `docs/mighty-eagle/miadi-deployment-profile.env.example`

## Why it matters

This gives a simple way to describe:
- what Vercel is responsible for
- what a self-hosted runtime is responsible for
- where `/workspace/repos/<owner>/<repo>` belongs
