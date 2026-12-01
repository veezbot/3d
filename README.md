# VeezBot 3D

3D models of the robot, made with [replicad](https://replicad.xyz) (the OpenCascade CAD kernel in JavaScript):
sketches extruded or revolved, parts built on the hardware they hold. Units are millimeters.

**View them in 3D, with the hardware they hold, and measure them, at [3d.veezbot.com](https://3d.veezbot.com).**

- `parts/`: printed parts. Ready to print STL in `stl/`.
- `hardware/`: bought parts (electronics, servos, fasteners), modeled to design and render around them.
- `assemblies/`: parts and hardware put together.

## Models

<!-- models:start -->
### Printed parts

| Preview | Model | STL |
|---|---|---|
| <img src="images/parts/camera-mount.png" width="240"> | [camera-mount](parts/camera-mount.js) | [camera-mount.stl](stl/camera-mount.stl) |
| <img src="images/parts/camera-u.png" width="240"> | [camera-u](parts/camera-u.js) | [camera-u.stl](stl/camera-u.stl) |
| <img src="images/parts/extension-base.png" width="240"> | [extension-base](parts/extension-base.js) | [extension-base.stl](stl/extension-base.stl) |
| <img src="images/parts/extension-camera.png" width="240"> | [extension-camera](parts/extension-camera.js) | [extension-camera.stl](stl/extension-camera.stl) |
| <img src="images/parts/motor-mount.png" width="240"> | [motor-mount](parts/motor-mount.js) | [motor-mount.stl](stl/motor-mount.stl) |
| <img src="images/parts/plate-bottom.png" width="240"> | [plate-bottom](parts/plate-bottom.js) | [plate-bottom.stl](stl/plate-bottom.stl) |
| <img src="images/parts/plate-top.png" width="240"> | [plate-top](parts/plate-top.js) | [plate-top.stl](stl/plate-top.stl) |

### Assemblies

| Preview | Model |
|---|---|
| <img src="images/assemblies/robot.png" width="240"> | [robot](assemblies/robot.js) |

### Hardware

| Preview | Model |
|---|---|
| <img src="images/hardware/battery-holder-18650.png" width="240"> | [battery-holder-18650](hardware/battery-holder-18650.js) |
| <img src="images/hardware/camera-ir-175.png" width="240"> | [camera-ir-175](hardware/camera-ir-175.js) |
| <img src="images/hardware/fasteners.png" width="240"> | [fasteners](hardware/fasteners.js) |
| <img src="images/hardware/l298n-mini.png" width="240"> | [l298n-mini](hardware/l298n-mini.js) |
| <img src="images/hardware/n20-motor.png" width="240"> | [n20-motor](hardware/n20-motor.js) |
| <img src="images/hardware/rpi-3a-plus.png" width="240"> | [rpi-3a-plus](hardware/rpi-3a-plus.js) |
| <img src="images/hardware/rpi-3b-plus.png" width="240"> | [rpi-3b-plus](hardware/rpi-3b-plus.js) |
| <img src="images/hardware/rpi-zero-2w.png" width="240"> | [rpi-zero-2w](hardware/rpi-zero-2w.js) |
| <img src="images/hardware/servo-sg90.png" width="240"> | [servo-sg90](hardware/servo-sg90.js) |
| <img src="images/hardware/servo-sg90-horns.png" width="240"> | [servo-sg90-horns](hardware/servo-sg90-horns.js) |
| <img src="images/hardware/wheel-28.png" width="240"> | [wheel-28](hardware/wheel-28.js) |
<!-- models:end -->

## Build

```sh
pnpm install
pnpm build          # every model -> public/models/ (GLB), images/, stl/ and the tables above
pnpm build camera-ir-175   # a single model
pnpm dev            # live viewer on http://localhost:4312, reloads on every code change; M: measure (snaps to hole centers), H: held hardware see-through, X: x-ray, D: dimensions, T: through the part
pnpm build:site     # the viewer site (reads public/models/), then: pnpm start
```
