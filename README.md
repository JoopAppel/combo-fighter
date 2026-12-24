# Combo Fighter — 3D Kickboxing & Boxing Combination Simulator

**Combo Fighter** is an interactive 3D striking simulator built for studying and practicing classic **Dutch Kickboxing** and **Boxing** combinations in front of a mirror or on a heavy bag.

Live demo (GitHub Pages): **https://joopappel.github.io/combo-fighter/**

## Features

- **80s Arcade Dojo Intro Screen**: Features a synthesized Web Audio API 80s MIDI-style synth theme and two animated waving cloth flags (**Dutch / NL** and **English / US**) to select your language and enter the 3D Dojo.
- **20 Iconic Combinations (10 Kickboxing + 10 Boxing)**:
  - Includes Dutch Kickboxing classics (*Ernesto Hoost Special*, *Bas Rutten Liver Trap*, *Ramon Dekkers Low-High Blitz*, *Rico Verhoeven Pressure Chain*, *Badr Hari Body-Snatcher*) and legendary Boxing combos (*Mike Tyson "6-4" Peek-a-Boo*, *Mayweather Pull Counter*, *Canelo Uppercut-to-Liver*, *Sugar Ray Robinson 5-Punch Symphony*, *Gazelle Hook Blitz*).
  - Every combination includes tactical theory, opponent reaction breakdown, famous fighters, and historical/coaching sources in both **Dutch** and **English**.
- **Programmed Defender Reactions**: See *why* each setup works—for example, a jab forces the defender's guard high, visibly exposing the ribs for a left liver hook, or shifts weight onto the lead leg before a low kick.
- **Photorealistic 3D Fighters (`SkinnedMesh`) + Custom Procedural Builder**:
  - Choose between 3 lightweight MIT-licensed **Microsoft Rocketbox Sports** `SkinnedMesh` human fighters (*Kickboxer Male*, *Boxer Male*, *Fighter Female*) with WebP color/normal maps and mounted PBR leather boxing gloves, OR switch to the **Custom Builder (Anatomy v2)** mode in the **Fighters / Vechters** tab.
  - Real-time 80-bone skeleton retargeting drives every realistic avatar directly from our 2-bone IK, swept-sphere glove blocking, `Y = 0` grounding, height/weight scaling, and **Verlet Active Ragdoll** directional hit reactions!
- **Full Fighter Customization & Real Physics**:
  - Customize **Attacker (Red Corner)** and **Defender (Blue Corner)** in a dedicated **Fighters / Vechters** tab: **3D Fighter Model**, **Height (155–205 cm)**, **Weight Class (Flyweight to Heavyweight)**, **Male / Female**, **Stance (Orthodox / Southpaw)**, **Hair Style & Color**, **Skin Tone**, **Glove Color**, and **Shorts Color**.
  - **Height & Weight Physics**: Taller vs. shorter matchups dynamically adjust strike angles and fighting range; weight class differences scale strike speed, knockback/recoil distance, impact sound depth, and visual hit sparks.
- **3D Collision Engine & Floor Grounding**:
  - Real-time swept-sphere/capsule 3D hitbox collision detection between attacking gloves/shins/knees and defender guard gloves, forearms, face, liver, body, and thighs—blocking cleanly leather-on-leather, retracting on contact, and triggering directional Verlet recoil without clipping.
  - Real `Y = 0` floor contact solver monitoring heel and toe sensors on both feet every frame so fighters' feet stay firmly planted on the ring canvas and never sink through the floor.
- **2-Bone Analytical IK Aiming & "Show Aim Targets" ("Laat mikpunten zien")**:
  - Analytical 3D Inverse Kinematics dynamically aims every jab, cross, hook, uppercut, and liver shot straight at the defender's exact anatomical target regardless of height differences or crouches.
  - Toggle **Show Aim Targets** to illuminate a glowing yellow target spot directly on the defender's body (face/chin, jaw/temple, right liver ribs, solar plexus, or lead thigh).
- **Mirror & Heavy Bag Training Tools**:
  - **Mirror Mode** (horizontal flip so you can shadowbox straight toward the screen)
  - **Free 3D Orbit Camera** + quick camera presets (*Ring Side*, *Over Shoulder*, *Mirror Front*, *Low Dynamic*)
  - **Play / Pause**, **Loop Mode** with countdown pause, and **Step-by-Step** strike inspection
  - **Intensity Slider** (Technical Light → Full KO Power) and **Ultra Slow-Motion Speed Slider** (`0.05×` – `1.50×` with `0.10×`, `0.25×`, `0.50×`, `1.00×` quick buttons)
  - **Visual Strike Trails & Impact Sparks** + toggleable **Web Audio Sound Effects**

## Running Locally

Because `Combo Fighter` uses pure ES modules with a locally bundled Three.js (`lib/three.module.js`), no build step is required—just serve the directory with any static web server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Credits & Licenses

- 3D human character models in `art/fighters/` are derived from the [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (MIT License; see `art/fighters/LICENSE_Rocketbox.txt`).
- 3D boxing gloves model in `art/gloves/` is derived from ["boxing gloves"](https://sketchfab.com/3d-models/boxing-gloves-9d244a5bfaf84ea398cff99154e99eab) by [ayumi ikeda](https://sketchfab.com/rxf10240) on Sketchfab, licensed under [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).

