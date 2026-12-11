# ZERO40 operational mission debrief

The game-over screen now reports a deterministic operational grade from 0 to 100.

| Category | Maximum | Rule |
| --- | ---: | --- |
| Mission objective | 40 | Awarded when the player's faction is the recorded winner. |
| Vehicle condition | 25 | 25 points multiplied by remaining vehicle condition percentage. |
| Rules and procedure | 20 | Starts at 20; deducts 4 points for each recorded offence. |
| Tactical discipline | 15 | Starts at 15; deducts 3 points for each recorded enemy hit. |

Grades: A+ (95–100), A (90–94), B (80–89), C (70–79), D (60–69), F (0–59).

The calculation is deterministic and clamps invalid numeric inputs. It does not use style points to cancel unsafe conduct. The current implementation applies to game-over results that carry run details; the separate successful air-escape reward screen is not yet included in this debrief.

The score is an initial balancing model, not a final simulation of civilian safety or mission quality. In-game review should confirm that offence and damage deductions feel proportionate across driver, police and Directorate roles.
