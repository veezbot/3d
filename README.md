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
| <img src="images/parts/body-floor.png" width="240"> | [body-floor](parts/body-floor.js) | [body-floor.stl](stl/body-floor.stl) |
| <img src="images/parts/body-floor-guard.png" width="240"> | [body-floor-guard](parts/body-floor-guard.js) | [body-floor-guard.stl](stl/body-floor-guard.stl) |
| <img src="images/parts/body-lid.png" width="240"> | [body-lid](parts/body-lid.js) | [body-lid.stl](stl/body-lid.stl) |
| <img src="images/parts/body-lid-cap.png" width="240"> | [body-lid-cap](parts/body-lid-cap.js) | [body-lid-cap.stl](stl/body-lid-cap.stl) |
| <img src="images/parts/body-panel-back.png" width="240"> | [body-panel-back](parts/body-panel-back.js) | [body-panel-back.stl](stl/body-panel-back.stl) |
| <img src="images/parts/body-panel-front.png" width="240"> | [body-panel-front](parts/body-panel-front.js) | [body-panel-front.stl](stl/body-panel-front.stl) |
| <img src="images/parts/body-panel-left.png" width="240"> | [body-panel-left](parts/body-panel-left.js) | [body-panel-left.stl](stl/body-panel-left.stl) |
| <img src="images/parts/body-panel-right.png" width="240"> | [body-panel-right](parts/body-panel-right.js) | [body-panel-right.stl](stl/body-panel-right.stl) |
| <img src="images/parts/body-zero-adapter.png" width="240"> | [body-zero-adapter](parts/body-zero-adapter.js) | [body-zero-adapter.stl](stl/body-zero-adapter.stl) |
| <img src="images/parts/camera-mount.png" width="240"> | [camera-mount](parts/camera-mount.js) | [camera-mount.stl](stl/camera-mount.stl) |
| <img src="images/parts/grab-head.png" width="240"> | [grab-head](parts/grab-head.js) | [grab-head.stl](stl/grab-head.stl) |
| <img src="images/parts/grab-jaws.png" width="240"> | [grab-jaws](parts/grab-jaws.js) | [grab-jaws.stl](stl/grab-jaws.stl) |
| <img src="images/parts/grab-neck.png" width="240"> | [grab-neck](parts/grab-neck.js) | [grab-neck.stl](stl/grab-neck.stl) |
| <img src="images/parts/head-neck.png" width="240"> | [head-neck](parts/head-neck.js) | [head-neck.stl](stl/head-neck.stl) |
| <img src="images/parts/motor-mount.png" width="240"> | [motor-mount](parts/motor-mount.js) | [motor-mount.stl](stl/motor-mount.stl) |

### Assemblies

| Preview | Model |
|---|---|
| <img src="images/assemblies/compact/floor.png" width="240"> | [compact/floor](assemblies/compact/floor.js) |
| <img src="images/assemblies/compact/grab.png" width="240"> | [compact/grab](assemblies/compact/grab.js) |
| <img src="images/assemblies/compact/robot.png" width="240"> | [compact/robot](assemblies/compact/robot.js) |
| <img src="images/assemblies/compact/steps/camera.png" width="240"> | [compact/steps/camera](assemblies/compact/steps/camera.js) |
| <img src="images/assemblies/compact/steps/head.png" width="240"> | [compact/steps/head](assemblies/compact/steps/head.js) |
| <img src="images/assemblies/compact/steps/lid.png" width="240"> | [compact/steps/lid](assemblies/compact/steps/lid.js) |
| <img src="images/assemblies/compact/steps/motor.png" width="240"> | [compact/steps/motor](assemblies/compact/steps/motor.js) |
| <img src="images/assemblies/compact/steps/mounts.png" width="240"> | [compact/steps/mounts](assemblies/compact/steps/mounts.js) |
| <img src="images/assemblies/compact/steps/stack.png" width="240"> | [compact/steps/stack](assemblies/compact/steps/stack.js) |
| <img src="images/assemblies/compact/steps/standoffs.png" width="240"> | [compact/steps/standoffs](assemblies/compact/steps/standoffs.js) |
| <img src="images/assemblies/compact/steps/tilt.png" width="240"> | [compact/steps/tilt](assemblies/compact/steps/tilt.js) |
| <img src="images/assemblies/compact/steps/ups.png" width="240"> | [compact/steps/ups](assemblies/compact/steps/ups.js) |

### Hardware

| Preview | Model |
|---|---|
| <img src="images/hardware/buzzer.png" width="240"> | [buzzer](hardware/buzzer.js) |
| <img src="images/hardware/camera-ir-175.png" width="240"> | [camera-ir-175](hardware/camera-ir-175.js) |
| <img src="images/hardware/camera-ir-led.png" width="240"> | [camera-ir-led](hardware/camera-ir-led.js) |
| <img src="images/hardware/fasteners.png" width="240"> | [fasteners](hardware/fasteners.js) |
| <img src="images/hardware/l298n-mini.png" width="240"> | [l298n-mini](hardware/l298n-mini.js) |
| <img src="images/hardware/mecanum-50.png" width="240"> | [mecanum-50](hardware/mecanum-50.js) |
| <img src="images/hardware/n20-motor.png" width="240"> | [n20-motor](hardware/n20-motor.js) |
| <img src="images/hardware/rpi-3a-plus.png" width="240"> | [rpi-3a-plus](hardware/rpi-3a-plus.js) |
| <img src="images/hardware/rpi-3b-plus.png" width="240"> | [rpi-3b-plus](hardware/rpi-3b-plus.js) |
| <img src="images/hardware/rpi-zero-2w.png" width="240"> | [rpi-zero-2w](hardware/rpi-zero-2w.js) |
| <img src="images/hardware/servo-sg90.png" width="240"> | [servo-sg90](hardware/servo-sg90.js) |
| <img src="images/hardware/servo-sg90-horns.png" width="240"> | [servo-sg90-horns](hardware/servo-sg90-horns.js) |
| <img src="images/hardware/terminal-block.png" width="240"> | [terminal-block](hardware/terminal-block.js) |
| <img src="images/hardware/ups-2s.png" width="240"> | [ups-2s](hardware/ups-2s.js) |
| <img src="images/hardware/usb-microphone.png" width="240"> | [usb-microphone](hardware/usb-microphone.js) |
| <img src="images/hardware/wheel-28.png" width="240"> | [wheel-28](hardware/wheel-28.js) |
<!-- models:end -->

## Build

```sh
pnpm install
pnpm build          # every model -> public/models/ (GLB), images/, stl/ and the tables above
pnpm build camera-ir-175   # a single model
pnpm dev            # live viewer on http://localhost:4312, reloads on every code change; M: measure (snaps to hole centers), I: inspect (copies a line naming the clicked point), left button held + W A S D Q E: move, the drag then looks around from the camera (the wheel moves at the same pace), H: held hardware see-through, X: x-ray, D: dimensions, T: through the part; Display: the options (choices, parts, exploded) and the printed parts' colors; the address holds it all (options, colors, display, joints, camera) to share a view
pnpm build:site     # the viewer site (reads public/models/), then: pnpm start
```

## Contributing

Pull requests on the models are not accepted for now. Ideas, bugs and requests are welcome as issues; you're free
to fork and adapt the models under CC BY 4.0.

## License

The designs (`parts/`, `assemblies/`, `hardware/`, `lib/`, the STL files, images and models) are under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): copy, modify, print and sell them, crediting "VeezBot,
veezbot.com". The viewer and the build tooling are under MIT. The VeezBot name is not covered: see [LICENSE](LICENSE).
