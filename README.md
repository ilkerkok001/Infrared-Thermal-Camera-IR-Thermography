# Infrared Thermal Camera and IR Thermography | Virtual Measurement Laboratory

A browser-based, bilingual (**TR / EN**) interactive radiometric thermal camera laboratory, developed as the final project for **AEE 203 – Measurement Techniques and Instrumentation** (2026–2027 Fall Semester).

The virtual lab is built on measurements from a **1/4-scale 3D-printed Aachen axial turbine** test rig and a **Testo 872** (ε = 0.95) thermal camera. It lets users experience and analytically verify Stefan-Boltzmann radiation physics, emissivity (ε) and reflected-temperature errors, color-scale (*Level & Span*) illusions, and spatial-resolution (*IFOV*) limits in real time.

> **Live Demo (GitHub Pages):** [https://ilkerkok001.github.io/Infrared Thermal Camera & IR Thermography/](https://ilkerkok001.github.io/Infrared-Thermal-Camera-IR-Thermography/)

---

## Key Features

* **Radiometric Thermal Camera Simulator (`#sim`)**
  * **Live Thermal Image and Cursor Analysis:** An interactive thermal scene consisting of a 1/4-scale 3D-printed PLA+ turbine casing, a vacuum motor connection, a shiny aluminum reference plate (ε = 0.15), a small hot bearing spot, and an optional −5 °C ice pack. Hover or click to lock the cursor and inspect the true and apparent temperature of every pixel.
  * **Full Radiometric and Imaging Controls:** Nominal rotor speed (1500–3000 rpm), experiment progress (Start → End), camera emissivity setting (ε_cam), true/set reflected ambient temperature (T_refl), measurement distance (0.3–6.0 m), thermal noise (*NETD*), 4 color palettes (*Ironbow, Rainbow, White Hot, Arctic*), 3 detector resolutions (320×240, 160×120, 64×48), *Auto/Manual Span*, and a *Shutter NUC* button.
  * **Practical Laboratory Tools:** Switches to apply black electrical tape (ε ≈ 0.95) to the shiny aluminum, show a K-type contact thermocouple reference, and add a cold ice pack to the field of view.
  * **8 Ready-Made Lesson Presets:** 3000 rpm end state, 1500 rpm end state, shiny-metal emissivity trap, hot-lamp reflection, Auto-Span color illusion, long-distance IFOV averaging, high-NETD noise, and IR vs. thermocouple comparison.
* **8-Section Structured Educational Content**
  1. What Does a Thermal Camera Actually Measure? (LWIR 8–14 μm band and radiation balance)
  2. The Measurement Chain and Thermal Camera Internals (germanium lens, microbolometer, NUC, ADC)
  3. Emissivity (ε) and Reflected-Temperature Errors (material table and the black-tape method)
  4. Color Palettes and Scale (*Level & Span*) Reading Discipline
  5. Spatial Resolution (*IFOV*), Thermal Noise (*NETD*), and the Live Emissivity Error Curve (HTML5 Canvas)
  6. Contact (Thermocouple / RTD) vs. Non-Contact (IR Camera) Comparison
  7. 1/4-Scale Aachen Turbine Experimental Data, Independent Analytical Verification, and Model Limitations
  8. 6-Question IR Thermography and Error Analysis Quiz with Feedback
* **Bilingual Support (TR / EN):** The `TR | EN` button in the top menu instantly translates all educational text, thermal scene labels, chart axes, the warning banner, and the quiz.
* **Zero Dependencies:** Requires no external libraries or build tools; runs offline with pure HTML5, CSS3, and Vanilla JavaScript.

---

## Physical and Mathematical Model

For an opaque surface (τ = 0, ε + ρ = 1), the simulator solves the Stefan-Boltzmann total radiation balance at every pixel in real time:

```text
W_total = ε_true · σ · T_obj^4 + (1 − ε_true) · σ · T_refl,true^4
```

The camera processor inverts the total radiation reaching the sensor using the user-set ε_cam and T_refl,cam values to compute the apparent temperature (T_apparent):

```text
T_apparent = [ (W_total / σ − (1 − ε_cam) · T_refl,cam^4) / ε_cam ]^(1/4) − 273.15
```

Here σ = 5.6704 × 10⁻⁸ W/(m²·K⁴), and all temperatures in the equations are absolute temperatures in kelvin (K). In addition:

* **Thermal Noise (*NETD*):** Random Gaussian noise, scaled to the selected mK value, is added to every pixel.
* **Spatial Resolution (*IFOV*):** As measurement distance increases or detector resolution decreases, pixel averaging (box blur) is applied, modeling how small hot targets read lower than their true temperature.

---

## Experimental Calibration and Independent Verification

The simulator's turbine scene is calibrated against start–end data recorded with a **Testo 872** (ε = 0.95) on the 1/4-scale 3D-printed Aachen turbine test rig. The **"Verify with Simulator"** tool in Section 7 tests the physics engine live against 4 independent reference cases:

| Case | Inputs | Analytical / Experimental Reference | Concept Verified |
| :--- | :--- | :--- | :--- |
| **V1** | T_obj = 51.2 °C, ε_true = ε_cam = 0.95 | T_apparent = 51.20 °C (ΔT = 0.00 °C) | Matched emissivity (ideal reading) |
| **V2** | T_obj = 75.0 °C, ε_true = 0.15, ε_cam = 0.95, T_refl = 22.0 °C | T_apparent = 32.35 °C (ΔT = −42.65 °C) | Shiny-metal emissivity error |
| **V3** | T_obj = 25.0 °C, ε_true = 0.20, T_refl,true = 50 °C, ε_cam = 0.95, T_refl,cam = 22 °C | T_apparent = 46.55 °C (ΔT = +21.55 °C) | Hot-reflection disturbance |
| **V4** | Testo 872, ε = 0.95, 3000 rpm steady end state | Casing: 17.5 °C · Motor max: 51.2 °C | Agreement with real lab data |

---

## Model Assumptions and Limitations

* **Gray-Body and Broadband Approximation:** Real LWIR (8–14 μm) microbolometers work with a narrow-band integral of Planck's law, whereas the simulator uses the total-radiation Stefan-Boltzmann (T⁴) law for educational simplicity.
* **Opaque Surface Assumption:** All surfaces are assumed to have transmittance τ = 0; semi-transparent plastic films and measurements through glass are not modeled.
* **Atmospheric Attenuation:** Over short laboratory distances (0.3–6 m), humidity and CO₂ absorption are neglected; the main effect of distance is modeled as IFOV pixel averaging.

---

## File Structure

```text
ir-thermography-lab/
├── index.html   # Page skeleton, thermal camera display, controls, and 8 educational sections
├── style.css    # Dark thermal-lab panel and light academic content theme
├── sim.js       # Stefan-Boltzmann physics engine, color palettes, IFOV/NETD, verification, and quiz
├── i18n.js      # Instant Turkish / English (TR / EN) language-switching module
└── README.md    # Project documentation
```

---

## Installation and Usage

### Running Locally
1. Clone the repository or download the files into the same folder:
   ```bash
   git clone https://github.com/<your-username>/<your-repo>.git
   cd <your-repo>
   ```
2. Open `index.html` directly in a browser **or** run it with the **Live Server** extension in VS Code.

### Publishing with GitHub Pages
1. Upload all files to the root of the GitHub repository (`main` branch).
2. Under **Settings → Pages → Build and deployment**, select **Deploy from a branch** and choose **`main` / `(root)`**, then save.
3. The live link will be active within 1–2 minutes.

---

## AI Use Record

In accordance with the AEE 203 course guidelines, generative AI tools were used to support the design of the web interface, the HTML5 Canvas thermal imaging and palette coding, and the bilingual translation infrastructure of this project. The Stefan-Boltzmann radiometric equations, the integration of the Testo 872 experimental data, and the 4 independent verification cases in Section 7 were checked and verified by the team members through hand calculations and laboratory records.

---

## References

* Morris, A. S., & Langari, R. (2021). *Measurement and Instrumentation: Theory and Application* (3rd ed.). Academic Press / Elsevier.
* Öymen, S., Öztürk, A., Kök, İ., & Önel, M. N. *Aerodynamic, Vibration, Acoustic, and Thermal Experimental Characterization of a 1/4-Scale Single-Stage Aachen Turbine at Different Rotor Speeds* (Testo 872, ε = 0.95).

---

## Course and Team Information

* **University / Department:** Sivas University of Science and Technology – Department of Aeronautical Engineering
* **Course:** AEE 203 Measurement Techniques and Instrumentation
* **Instructor:** Asst. Prof. H. Amiri
* **Prepared by:** İlker Kök
