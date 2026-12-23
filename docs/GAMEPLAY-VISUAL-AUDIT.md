# ZERO40 gameplay and visual audit — 12 December 2026

## Scope

This audit examines the merged changes in PRs #1–#19 on `main`, the existing verification scripts, the Playwright browser suite, and the latest successful PR #19 workflow results.

## Findings

### Automated checks that exist

- TypeScript compilation and production bundling.
- Campaign, progression, save migration/recovery, achievement, collectible and unlock assertions.
- Deterministic ground-vehicle and fixed-wing flight simulation checks, including invalid-input guards.
- Collision geometry and vehicle component-damage unit tests.
- Mission debrief, award, civilian-collision outcome and air-escape scoring tests.
- Multiplayer motion/outcome validation and server health endpoint smoke test.
- Deterministic procedural generation and core regression checks.

### Confirmed integration from the merged changes

- PR #11 includes the Police 990 / Directorate role unlock after Chapter 1; the progression test covers the unlock condition.
- PR #12–#13 add streetlight and time-of-day lighting changes.
- PR #14 adds pedestrian rig and animation changes.
- PR #15 adds street infrastructure and road visual detail.
- PR #16 updates aircraft/helicopter GLB asset generation and rig integration.
- PR #17 updates onboarding, controls and the world map.
- PR #18 adds facade detail and seeded district greenery.
- PR #19 added road-scale visual geometry, bridge details, lane guidance, signs and a civic landmark. PR #164 subsequently replaces the Capital Roundabout with a signal-controlled four-arm intersection.

### Important limitations and risks

1. **The previous browser test did not enter the game.** It only checked that the React shell/title screen mounted, plus the multiplayer health endpoint. It could not catch a broken game-start path, a missing WebGL canvas or runtime errors after deployment.
2. **PR #19 road details were explicitly decorative.** The road-detail module did not change driving physics or navigation. PR #164 addresses that earlier gap by updating the central junction geometry, road graph, AI navigation, signal control and player red-light enforcement together.
3. **The visual workflow is not a visual-quality benchmark.** It builds assets, type-checks, runs regression tests and captures a title-screen screenshot. It does not compare in-world image quality, inspect building silhouettes, test material realism, or measure frame rate.
4. **Traffic and collision tests are primarily unit/simulation tests.** They do not establish realistic signal phases, yielding, intersection conflict resolution, congestion or traffic behaviour under sustained gameplay.
5. **The aircraft test coverage is narrower than the asset list.** The determinism suite exercises fixed-wing flight physics; a successful asset build does not prove that every aircraft and helicopter model loads and behaves correctly in the browser.
6. **Civilian-safety scoring is coarse.** The debrief awards the safety category based on the terminal pedestrian-collision reason; it does not evaluate near misses or a complete incident history.
7. **Visual quality remains a human-playtest question.** Automated success does not prove that buildings look convincingly detailed, vehicles have realistic proportions, pedestrians animate naturally, or the city resembles a finished open-world game.

## New browser test added

A second Playwright test now starts Chapter 1 from the title screen, waits for the 3D canvas, checks that the canvas has non-zero dimensions, waits for initial rendering, saves an in-game screenshot, and fails on uncaught browser runtime errors.

This closes the most obvious gap in the previous browser smoke suite. It is still a startup/render smoke test, not a full mission-completion or visual-regression test.

## Validation status

- PR #19 CI, core-systems and visual-quality workflows were successful.
- The title-screen screenshot artifact was inspected. It confirms the redesigned title screen, but it is not an in-game world capture.
- The new in-game browser test must pass in GitHub Actions before its result can be treated as verified.
- Manual driving, flight, police-role, traffic-junction and performance checks remain necessary.
