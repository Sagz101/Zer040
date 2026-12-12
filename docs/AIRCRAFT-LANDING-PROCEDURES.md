# Aircraft landing procedure framework

## Helicopters
The helicopter procedure supports preflight, take-off, cruise, approach, flare and touchdown. Approach assessment checks speed, descent rate, lateral alignment and hover drift. Controlled touchdown is scored against these conditions.

## Fixed-wing aircraft
The fixed-wing procedure adds taxi, take-off, approach, flare, touchdown and runway rollout. It evaluates approach speed, descent rate, runway alignment, landing gear and runway availability. An unsafe touchdown cannot be reported as a completed landing; a successful rollout is required.

## Safety and gameplay
Both aircraft types support go-around and abort paths. Procedure sequencing errors are recorded. Touchdown quality is classified as excellent, safe, hard or unsafe.

## Validation and integration boundary
The verification suite tests stable and unstable approaches, helicopter touchdown, fixed-wing rollout, go-around and gear-up landing rejection. This PR provides deterministic procedure logic and tests; it does not yet bind every phase to cockpit controls, flight HUD prompts, aircraft-specific gear/flap animations or mission rewards in the live 3D scene.
