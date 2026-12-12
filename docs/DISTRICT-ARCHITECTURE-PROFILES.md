# District-specific architecture

The procedural city now assigns every generated building a district architecture profile using the existing seven-district map boundaries.

| District | Architectural direction |
|---|---|
| Southgate | Low-rise residential compounds, warm plaster palettes and larger footprints |
| Old Town | Dense market blocks, warm shopfront palettes and compact heights |
| Capital Centre | Taller civic/commercial towers, cool glass-and-stone palettes |
| West Rail | Industrial sheds, loading/logistics blocks and amber detailing |
| Eastbank | Mid-rise waterfront commercial blocks, cool river palettes and lighter footprints |
| Northern Gateway | Motorway services, logistics and mixed low-rise commercial blocks |
| Chisamba | Low airfield utility buildings, hangars and maintenance-yard palette |

Profiles control archetype probabilities, facade and trim palettes, building height and footprint scales. Each procedural building records its district style. Existing road, runway, water, railway, landmark and collider avoidance remains in place.

## Validation and limits
The verification suite checks that all seven districts have unique styles, valid archetype distributions, distinct palettes and positive scale factors. This is a procedural architecture pass, not a claim that every signature feature (market awnings, compound walls, hangar doors, civic fins, etc.) has already been modelled as a separate 3D mesh. Those feature-specific facade kits are a subsequent art pass.
