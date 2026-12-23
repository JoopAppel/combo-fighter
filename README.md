# Combo Fighter — 3D Kickboxing & Boxing Combination Simulator

**Combo Fighter** is an interactive 3D striking simulator built for studying and practicing classic **Dutch Kickboxing** and **Boxing** combinations in front of a mirror or on a heavy bag.

Live demo (GitHub Pages): **https://joopappel.github.io/combo-fighter/**

## Features

- **80s Arcade Dojo Intro Screen**: Features a synthesized Web Audio API 80s MIDI-style synth theme and two animated waving cloth flags (**Dutch / NL** and **English / US**) to select your language and enter the 3D Dojo.
- **20 Iconic Combinations (10 Kickboxing + 10 Boxing)**:
  - Includes Dutch Kickboxing classics (*Ernesto Hoost Special*, *Bas Rutten Liver Trap*, *Ramon Dekkers Low-High Blitz*, *Rico Verhoeven Pressure Chain*, *Badr Hari Body-Snatcher*) and legendary Boxing combos (*Mike Tyson "6-4" Peek-a-Boo*, *Mayweather Pull Counter*, *Canelo Uppercut-to-Liver*, *Sugar Ray Robinson 5-Punch Symphony*, *Gazelle Hook Blitz*).
  - Every combination includes tactical theory, opponent reaction breakdown, famous fighters, and historical/coaching sources in both **Dutch** and **English**.
- **Programmed Defender Reactions**: See *why* each setup works—for example, a jab forces the defender's guard high, visibly exposing the ribs for a left liver hook, or shifts weight onto the lead leg before a low kick.
- **Full Fighter Customization & Real Physics**:
  - Customize **Attacker (Red Corner)** and **Defender (Blue Corner)** in a dedicated **Fighters / Vechters** tab: **Height (155–205 cm)**, **Weight Class (Flyweight to Heavyweight)**, **Male / Female**, **Stance (Orthodox / Southpaw)**, **Hair Style & Color**, **Skin Tone**, **Glove Color**, and **Shorts Color**.
  - **Height & Weight Physics**: Taller vs. shorter matchups dynamically adjust strike angles and fighting range; weight class differences scale strike speed, knockback/recoil distance, impact sound depth, and visual hit sparks.
- **Mirror & Heavy Bag Training Tools**:
  - **Mirror Mode** (horizontal flip so you can shadowbox straight toward the screen)
  - **Free 3D Orbit Camera** + quick camera presets (*Ring Side*, *Over Shoulder*, *Mirror Front*, *Low Dynamic*)
  - **Play / Pause**, **Loop Mode** with countdown pause, and **Step-by-Step** strike inspection
  - **Intensity Slider** (Technical Light → Full KO Power) and **Playback Speed Slider** (0.25× slow motion → 1.50×)
  - **Visual Strike Trails & Impact Sparks** + toggleable **Web Audio Sound Effects**

## Running Locally

Because `Combo Fighter` uses pure ES modules with a locally bundled Three.js (`lib/three.module.js`), no build step is required—just serve the directory with any static web server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
