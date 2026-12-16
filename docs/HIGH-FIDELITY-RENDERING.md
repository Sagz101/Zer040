# High-fidelity rendering pass

## Graphics tiers

- High now uses a 1024×512 procedural sky/environment source, a 4096 shadow map where the GPU supports it, a 16-sample SSAO kernel and a higher-quality bloom profile.
- Medium uses the existing 512×256 environment source, a 2048 shadow map, and an 8-sample SSAO kernel.
- Low keeps post-processing contact shading disabled and uses the existing reduced render resolution.
- Shadow map allocation is clamped to the device's reported maximum texture size.
- The sky dome uses a denser sphere mesh to reduce horizon faceting.
- Environment exposure and bloom are adjusted for day, dawn, night, rain and fog. Switching graphics presets rebuilds the environment probe so the selected sky resolution takes effect immediately.
- The existing performance governor remains responsible for stepping down resolution, post-processing and shadows when GPU frame time is persistently over budget.

## Validation

The visual-quality regression script verifies that High exceeds Medium in shadow-map resolution, sky texture resolution and SSAO sample count, and that night/rain exposure profiles differ from clear daylight.
