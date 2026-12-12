# ZERO40 operational mission debrief

The game-over screen reports a deterministic operational score out of 100.

| Category | Maximum | Rule |
| --- | ---: | --- |
| Mission objective | 35 | Awarded when the player's faction is the recorded winner. |
| Vehicle condition | 20 | 20 points multiplied by remaining vehicle condition percentage. |
| Rules and procedure | 15 | Starts at 15; deducts 4 points for each recorded offence. |
| Tactical discipline | 10 | Starts at 10; deducts 2 points for each recorded enemy hit. |
| Civilian safety | 20 | Currently zero for the explicit terminal pedestrian-collision outcome; otherwise 20. |

Grades: A+ (95–100), A (90–94), B (80–89), C (70–79), D (60–69), F (0–59).

Mission awards: Platinum (95–100), Gold (85–94), Silver (70–84), Bronze (50–69), and no award below 50.

The calculation is deterministic and clamps invalid numeric inputs. Unsafe conduct cannot be offset by style points. The civilian-safety measure is deliberately limited: the current result model exposes a terminal pedestrian-collision reason, not a complete count of every civilian near miss or incident. This score must not be interpreted as a comprehensive civilian-harm model.

The score is an initial balancing model. It requires in-game review across driver, police and Directorate roles. The separate successful air-escape reward screen is not yet connected to this debrief.
