import { writeFileSync } from 'node:fs'
import { renderSceneModule } from './scene-svg-builder.ts'

// Draws the four reef scenes into `features/ocean/scenes/scene-svg.generated.ts`.
// The compositions and the piece drawings in `assets/onda/my-ocean/` are the only source. A unit test fails when the module and they differ.
writeFileSync('features/ocean/scenes/scene-svg.generated.ts', renderSceneModule())
