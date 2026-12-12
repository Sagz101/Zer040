# ZERO40 visual quality pass

This branch extends the original interface and presentation work with a second, geometry-focused pass across the Lilongwe 2063 environment, vehicles, aircraft and characters.

## Environment and architecture

- Instanced road markings, double amber centre lines, edge lines, zebra crossings and capital-centre streetlights along the M1 corridor.
- Southgate homes gain pitched corrugated roof planes, ridge caps, gutters, framed windows, sills and timber entrance doors.
- Capital-centre office blocks gain instanced curtain-wall glazing, mullions, transoms, floor bands, structural fins and rooftop mechanical plant.
- West Rail warehouses gain instanced loading-bay frames, roller shutters, shutter slats, dock bumpers, safety bollards and loading lights.
- Eastbank residences gain finer glazing mullions, balcony fascia and rooftop plant detail.

The added architectural and road elements are decorative. Existing building footprints, static colliders, road collision geometry, navigation, missions and world streaming remain unchanged.

## Vehicles and aircraft

- Player vehicle paint now uses clear-coated physical materials across the normal and high-quality graphics paths.
- Police and player truck paint gain clearcoat and improved environment response.
- Player car, police vehicle, Gazelle, Puma and Dornier 228 glazing use clear-coated physical materials with reduced metallic response.
- Aircraft exterior paint uses clear-coated physical materials for more convincing highlights.

No vehicle or aircraft force coefficients, handling profiles, collision shapes, controls or animation callbacks were changed.

## Characters

- The shared skinned character geometry now includes more resolved eye detail: irises, pupils and small catchlights.
- Added subtle nostril and lip geometry to non-hero character variants.
- Existing shared skinned geometry cache, character material shader, bone layout, animation clips, outfits and pedestrian diversity remain in place.

## Performance approach

- Repeated architectural and warehouse elements use THREE.InstancedMesh to avoid one draw call per window, mullion, shutter slat or bollard.
- New facade passes do not add per-object update loops.
- Existing low-quality/software rendering fallback remains unchanged.

## Validation and remaining work

GitHub Actions runs dependency installation, TypeScript checking and the production build for this branch. A passing build confirms code-level compatibility, not visual correctness.

Before merging, manually inspect:
1. Southgate roof ridge/eave alignment and window placement.
2. Office and Eastbank facade detail at near and far camera distances.
3. Warehouse dock doors and bollards for clipping or overlap.
4. Road marking alignment on bends, junctions and intersections.
5. Character eye/lip details at normal gameplay camera distance.
6. Vehicle and aircraft paint/glass in daylight, dusk, night and rain.
7. Desktop and mobile performance, including low graphics/software fallback.

The generated landmark GLBs and dedicated Malawi fleet/Dornier models are authored in the project's Three.js asset pipeline, but remain prototype-quality geometry rather than studio-grade Blender assets. A later art-production phase should replace the highest-visibility prototypes with professionally modelled GLBs and authored PBR texture sets.


## Hero asset production phase

- The GLB build step now generates a named Lilongwe landmark pack containing the Civic Tower, Ministry complex, Chisamba hangar and Eastbank waterfront terminal. Geometry is merged by material within each landmark to keep static-scene draw calls bounded.
- The build step also emits dedicated Malawi Police 990, Directorate 040 and Dornier 228 hero models already authored in the GLB generator. The runtime prefers these named assets and retains existing generic GLBs as safe fallbacks.
- Landmark GLBs are attached to the matching streamed city sectors after the base city has been built; existing city footprints, colliders and mission triggers remain unchanged.
- The existing expression controls now apply to non-hero characters as well as the player character, so brow and mouth animation can be used across NPCs.
- GLB generation runs before both development and production builds, placing generated files in Vite's public asset directory without checking generated binaries into source control.

A passing build verifies asset generation, loader contracts and TypeScript compatibility; it does not replace visual review of placement, model scale, glass appearance or cockpit/gear alignment.

- Tree canopies, shrubs and grass use a lightweight instanced vertex-wind shader driven by the game clock; foliage remains instanced and does not introduce individual scene objects per leaf or blade.
- Police/Directorate uniforms gain bone-attached tailoring accents, while the existing expression system is enabled across hero and non-hero rigs.
- Aircraft GLB upgrades add restrained cockpit seating/instrument detail and rotor hub assemblies; the dedicated Dornier model includes its flight-deck furniture and landing gear.

## Blender hero-asset production pass

The build now has a Blender-authored GLB source pipeline for the highest-visibility prototypes:

- `scripts/buildHeroAssets.py` builds the Malawi Police 990 double-cab 4x4, Directorate 040 traffic SUV, SA 341 Gazelle helicopter and the Lilongwe landmark set. The vehicle assets include bevelled body panels, PBR fleet materials, glazing, wheel/hub assemblies, fleet identity and lighting details. The Gazelle includes cockpit furniture, instrument displays, skids, main rotor and tail rotor pivots. The Civic Tower uses a stepped podium/shaft, curtain-wall glazing, structural fins, floor bands and rooftop plant.
- `scripts/buildHeroAssets.mjs` invokes Blender in background mode. If Blender is unavailable on a developer workstation, the existing Three.js-generated GLBs remain as a fallback; set `BLENDER_BIN` to use a non-default Blender executable.
- CI installs Blender and runs the authored asset pipeline before the TypeScript check and production build. Generated GLBs are build artifacts rather than committed binaries, keeping the source repository reviewable.

These are bespoke, source-controlled Blender models with authored material assignments, not externally commissioned or hand-sculpted studio assets. They still require in-game art review for scale, livery placement, transparency, rotor clearance and silhouette fidelity before being treated as final production art.


## Procedural world facade expansion

The world-visual-expansion phase adds an instanced facade-detail pass to generated city buildings:

- Reflective window panes with perimeter frames and projecting sills on all four elevations.
- Ground-floor glazed shopfronts, projecting awnings and fascia signs on urban blocks and mid-rise buildings.
- Rooftop mechanical plant to create more varied roof silhouettes.
- Density limits on facade floors and window columns to bound instance counts in the large procedural city.

The pass is attached to the existing procedural city group after building generation. It does not alter building footprints, collision boxes, road geometry, mission triggers or traffic navigation. Existing authored hero vehicles, aircraft and skinned character rigs remain the current asset foundation; this phase does not claim to replace them with studio-grade art. In-game inspection is still required for facade alignment, clipping, draw-call cost and frame rate.


## GTA-inspired modernisation pass

This pass keeps the established campaign unlock structure but makes the law-enforcement side available after the first completed campaign round (Chapter 1). The title screen exposes role state to assistive technology and the selected/locked role cards have a clearer visual hierarchy.

- The Police 990 officer receives additional field equipment: a utility belt, pouches, radio, aerial and shoulder insignia.
- The generic procedural building generator now adds instanced glazing across all elevations, floor bands, corner piers, a roof parapet, rooftop plant/water storage and a glazed street-level entrance. Repeated facade elements use instancing to limit draw-call growth.
- The Blender-authored Police 990 pickup receives more tyre tread geometry, recovery hardware, mud flaps, roof equipment and a more legible emergency lightbar.
- The Gazelle hero asset receives additional aerials, pitot probes, a nose searchlight and tail warning detail. Existing named rotor pivots remain the animation hooks.
- The title, mission setup, role selection, garage and HUD presentation receive a more cinematic glass-panel treatment, improved hierarchy, responsive spacing and reduced-motion support.
- Existing ACES tone mapping, shadow mapping, dynamic daylight/dawn/night lighting and weather response remain active; this pass does not remove the lower-quality rendering fallback.

Validation still requires the automated typecheck, gameplay tests, production build, browser smoke tests and manual in-game review. Visual quality and performance must be checked on desktop and mobile, including the Police 990 model, all four building elevations, rotor animation and day/sunset/night conditions.


## Street-scene and urban lighting detail

The follow-on street-scene pass replaces the single centred lamp head with an instanced cantilever streetlight assembly: tapered steel poles, collars, outreach arms, separate luminaire housings and emissive diffuser lenses. Warm amber and cool cyan fixture treatments continue to follow the existing dawn/night intensity controller. Geometry remains instanced across the road network to avoid a per-lamp object explosion.


## Dynamic cinematic lighting pass

- Daylight now uses a clearer Malawi high-altitude blue sky, a more neutral high-energy sun and warmer ground bounce instead of the previous persistent golden-hour cast.
- Dawn has a distinct low, warm sun and rose-toned sky/ground response; night uses restrained blue moonlight and darker ambient fill so practical sources such as streetlights, vehicle lamps and illuminated signs can read more clearly.
- The directional light's shadow position changes with the time-of-day state. Dawn, daytime and night therefore produce different shadow directions as well as different colour and intensity values.
- The existing procedural sky/PMREM reflection probe, ACES tone mapping, weather blending, shadow-map quality governor and new instanced streetlight assemblies remain in place.

Automated checks validate code and build compatibility. Browser review is still required to judge exposure, shadow direction, reflective materials and streetlight intensity on real hardware across all three lighting states.


## Pedestrian and character realism pass

- Expanded the deterministic civilian appearance set with eight skin-tone values, four dark hair shades, a wider Chitenje print palette and more combinations of everyday clothing, school uniforms and workwear.
- Pedestrian rigs now receive occasional backpacks and sunglasses, plus restrained height variation (including shorter school-age silhouettes) so the streamed crowd does not read as a row of identical clones.
- Idle animation now includes subtle breathing/weight shifts, head movement and small arm/forearm motion. Walk and run clips add secondary chest and head motion to complement the existing articulated limb cycles and reaction poses.
- The existing skinned-mesh geometry cache and shared animation clips remain in use; deterministic variant selection avoids per-frame randomness and keeps the pedestrian pool reproducible.

Automated checks cover type safety and build compatibility. In-game review is still required to inspect clothing/accessory clipping, body proportions and animation blending at normal gameplay camera distance.


## Lilongwe urban street-environment pass

- The Capital Centre boulevard now has raised kerbs, continuous paved pedestrian verges and tactile warning pads at the established crossing points.
- Instanced street trees and planted verges add canopy variation and human scale along the central corridor.
- Physical three-aspect traffic-signal assemblies have been added at the Old Town, Capital Centre and West Rail junctions.
- Kerbside drainage grates add street-level infrastructure detail.
- Repeated trees, paving, kerbs and drains use shared geometries and instancing; the pass is decorative and does not change vehicle collision, road navigation, junction timing or mission logic.

The signal heads are currently visual fixtures rather than a simulated traffic-control system. Review tree placement, pavement alignment and signal visibility in-game, particularly at junction approaches and on lower graphics presets.


## Aircraft realism and rotorcraft detail pass

- The Blender-authored SA 341 Gazelle now uses swept, tapered composite main-rotor airfoils rather than plain rectangular blades.
- The Gazelle tail assembly is modelled as an enclosed Fenestron-style fan with eleven blades, a protective duct and stator vanes.
- Added blade grips, cockpit/door rails, landing-skid cross-tubes and abrasion shoes, windscreen framing and wiper arms, service panels, and port/starboard/tail navigation lights.
- The GLB aircraft loader now adds model-scale main-rotor swashplates, blade grips, pitch links and dampers, plus tail-rotor hubs and pitch links. Blade counts are inferred from source node names so the detail kit follows each aircraft's rotor configuration.
- The detail kit remains parented to the discovered rotor pivots, preserving the existing engine-start, rotor-spin, tail-rotor and propeller animation paths. Existing flight physics, handling, collision volumes, aircraft controls and mission logic are unchanged.

Validation covers the Blender asset-generation path, TypeScript checks, gameplay regression tests, production build and browser smoke tests. Visual review is still required for Fenestron alignment, rotor clearance, hub proportions, cockpit visibility and performance on desktop/mobile graphics presets. These improvements increase model fidelity but do not claim studio-grade AAA aircraft art.


## Open-world environment and district identity pass

- Procedural building facades now vary beyond window grids: mixed-use and mid-rise blocks receive selective balconies, visible external air-conditioning units and ground-floor shopfronts; warehouse roofs gain skylights; rooftops receive solar arrays and water-storage tanks.
- Added a deterministic instanced landscape pass across vacant Lilongwe parcels and verge pockets. Broad-canopy trees and low shrubs create green breaks between dense blocks and give streets a more believable scale.
- Landscape placement uses the active road network, road-surface classification, river/stream centre-lines, railway alignment, runway/lake exclusion zones and the generated static-collider set. Trees are decorative and do not alter vehicle handling, collision or mission navigation.
- Shared geometries, instanced meshes, deterministic placement and spatially bucketed obstruction checks keep the additional environment detail bounded and reproducible.
- The procedural district road graph, established mission routes, runway aprons, river bridges and player spawn coordinates remain unchanged.

Automated validation must cover typechecking, gameplay regression tests and production build. Manual browser review should check tree clearance at road edges, rooftop intersections, canopy silhouette, district transitions, distant LOD and frame rate on low/medium/high graphics presets.
