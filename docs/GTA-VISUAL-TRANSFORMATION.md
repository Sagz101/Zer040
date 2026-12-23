# ZERO40 GTA-style visual transformation

## First implementation milestone: make authored hero assets appear in gameplay

The repository already contains procedural city and character systems, PBR vehicle materials, a GLB loader, and authored Blender hero models. The first priority is to ensure those assets are generated and actually selected by the runtime.

### Changes in this milestone

- The development server and production build generate the Three.js GLB pack before starting Vite.
- When Blender is installed, the hero-asset script exports and installs the authored Malawi Police 990, Directorate 040, Gazelle helicopter, and Lilongwe landmark GLBs.
- Running the Blender hero-asset pipeline installs the authored Gazelle export as `public/models/heli_light.glb`, alongside the Police 990, Directorate 040 and Lilongwe landmark assets.
- Police 990 and Directorate 040 upgrades prefer their dedicated authored GLBs and retain generic GLBs as fallbacks.
- Failed model requests produce development-console warnings instead of silently hiding the asset-loading failure.
- The visual-quality GitHub Actions workflow runs for this branch and installs Blender before the production build.

### Visual scope

The target is a grounded, detailed open-world police pursuit game inspired by GTA V, adapted to Malawi rather than copying GTA assets:

1. **Vehicles:** distinctive silhouettes, detailed body panels, glazing, wheels, fleet markings, emergency lights, damage and weather response.
2. **Aircraft:** detailed fixed-wing aircraft, cockpit glazing, engines, landing gear and airport context.
3. **Helicopters:** Gazelle/Puma silhouettes, rotor hubs, skids, cockpit detail and pursuit lighting.
4. **People:** varied Malawian pedestrians, believable proportions, police and Directorate uniforms, Chitenje clothing and readable movement.
5. **Buildings:** locally grounded homes, shops, offices, government buildings, warehouses and landmarks with authored facade detail.
6. **City:** a connected Lilongwe-inspired road network with neighbourhoods, commercial areas, signal-controlled crossroads, realistic traffic and recognisable civic landmarks.

### Acceptance checks before merge

- CI typecheck, gameplay verification suite, production build and browser smoke tests pass.
- Build output contains valid GLBs for the authored Police 990, Directorate 040, Gazelle and Lilongwe landmark pack.
- In-game inspection confirms the dedicated models are visible in their intended gameplay roles and are not merely present in the repository.
- Inspect day/night and wet-weather materials, model scale, glass, wheel/rotor alignment, landmark placement, shadow quality and desktop/mobile performance.
- Do not describe the result as GTA V-equivalent or production-final until visual review has been completed in the running game.

### Current validation boundary

GitHub Actions can validate generated assets, code compatibility and browser smoke tests. It cannot by itself establish that the models look correct at normal gameplay distance on the user's hardware. A visual review with screenshots is still required before merge.
