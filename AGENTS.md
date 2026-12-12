# Motion Foundry

Open [the project workflow](skills/motion-foundry/SKILL.md) for design and render tasks. Use the user's language. Read the current profile, confirm the engine is available, preserve past renders, and keep local brand data out of Git. No cloud keys are needed.

For installation inspect README.md and docs/setup.md. Run npm ci, npm run setup, npm test and npm run smoke for a basic headless test. Use npm run setup -- --full for a requested full installation after noting the Remotion terms. Never run two installations concurrently. Use npm run connect -- codex only for a requested local integration.

For a recurring series, read docs/stories.md. Verify locked world IDs and keep the original artwork source for previous versions. Never put private worlds or exported project bundles in Git. Run npm run smoke:stories after changing the timeline or renderer.

For development extend engines/scene.js, engines/visual and the typed fields in src/projects.js together. Keep Studio, CLI, MCP and export validation in sync. Every change must work from a checkout with spaces in its path. Never bake a user's machine paths into tracked files.
