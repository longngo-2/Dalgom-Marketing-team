# Gấu webapp engineering guidance

Read and follow `CLAUDE.md` and the brand facts before editing. Preserve the approved newspaper and existing UI, Vietnamese copy, lowercase **dalgom coffee**, and the current vanilla JavaScript/HTML/CSS architecture. Never expose private FABi reports, credentials, tokens, or secrets; use synthetic fixtures and local-only tests.

## UI quality and performance
- Reference [Motion AI Kit](https://github.com/motiondivision/ai-kit), [AffectUI](https://github.com/flohoeller/affectui), and [Anime.js](https://github.com/juliangarnier/anime) for interaction patterns. Apply the smallest relevant technique; prefer short transform/opacity transitions, avoid repeated layout and painting, and respect reduced motion.
- [Remotion Skills](https://github.com/remotion-dev/skills) are for authored motion/video work where appropriate; do not introduce React, a duplicate animation engine, or a paid runtime into this webapp. For [Lottie](https://github.com/airbnb/lottie-web), use only real authored/validated animations; do not invent JSON motion assets.
- Show only true agent request states from the existing API lifecycle. Maintain drafts and attachments on error; never fabricate progress, activity, or success.
- Keep the iPhone/Safari visual viewport and article scroll position stable as toolbars change. Avoid rerendering unrelated content or stealing scrolling/zoom gestures; retain desktop and reduced-motion behavior.

## Verification and scope
- Reuse existing code, assets, and APIs. Do not change providers, auth, live data, approved design, or deployment configuration to fix an unrelated UI issue.
- Before deployment, run relevant regression tests and exercise the actual served entry point at mobile and desktop sizes with synthetic data. Verify inline bundled source matches its standalone counterpart. Report physical-device or other untested limitations honestly.
