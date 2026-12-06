/* ==========================================================================
   TR / EN Dil Yönetimi — IR Termografi Laboratuvarı (i18n.js)
   ========================================================================== */

   (() => {
    "use strict";
  
    let currentLang = "tr";
    try {
      currentLang = localStorage.getItem("irLabLang") || "tr";
    } catch (_) {}
  
    const listeners = [];
    const trSnapshots = new Map();
  
    function setEl(el, enValue, mode = "text") {
      if (!el) return;
      if (!trSnapshots.has(el)) {
        if (mode === "firstText") {
          trSnapshots.set(el, el.firstChild ? el.firstChild.nodeValue : "");
        } else if (mode === "html") {
          trSnapshots.set(el, el.innerHTML);
        } else {
          trSnapshots.set(el, el.textContent);
        }
      }
      const val = currentLang === "en" ? enValue : trSnapshots.get(el);
      if (mode === "firstText") {
        if (el.firstChild) el.firstChild.nodeValue = val;
      } else if (mode === "html") {
        el.innerHTML = val;
      } else {
        el.textContent = val;
      }
    }
  
    function setList(selector, enArray, mode = "text") {
      const nodes = document.querySelectorAll(selector);
      nodes.forEach((node, i) => {
        if (enArray[i] !== undefined) setEl(node, enArray[i], mode);
      });
    }
  
    function applyStaticTranslations() {
      document.documentElement.lang = currentLang;
      document.title = currentLang === "en"
        ? "Infrared Thermal Camera & IR Thermography | AEE 203 Virtual Lab"
        : "Kızılötesi Termal Kamera ve IR Termografi | AEE 203 Sanal Laboratuvarı";
  
      // Üst Menü & Hero
      setEl(document.querySelector(".brand"), "AEE 203 · IR Thermography Lab");
      setList(".nav-links a", [
        "Simulator", "1 What It Measures", "2 Inside", "3 Emissivity",
        "4 Scale", "5 IFOV & NETD", "6 IR vs TC", "7 Validation", "8 Quiz"
      ]);
      setEl(document.querySelector(".hero .badge"),
        "AEE 203 Measurement Techniques & Instrumentation");
      setEl(document.querySelector(".hero h1"), "Infrared Thermal Camera & IR Thermography");
      setEl(document.querySelector(".hero .lead"),
        "Explore Stefan-Boltzmann radiation physics, emissivity (ε) and reflected temperature errors, false-color scale illusions, and IFOV spatial resolution limits on the 1/4-scale 3D-printed Aachen turbine test rig.");
  
      // Simülatör Başlığı & Hazır Senaryolar
      setEl(document.querySelector(".sim-header h2"), "Radiometric Thermal Camera Simulator (Testo 872 Model)");
      setEl(document.querySelector(".sim-sub"),
        "Hover or click anywhere on the thermal frame to lock the probe; adjust emissivity, reflection, and distance to observe real radiometric measurement errors.");
      setEl(document.getElementById("btnReset"), "↺ Default (3000 RPM)");
      setEl(document.querySelector(".preset-label"), "Lesson Preset:");
      setList(".preset-btn", [
        "3000 RPM Turbine (End)",
        "1500 RPM Turbine (End)",
        "Trap: Shiny Metal (Wrong ε)",
        "Trap: Hot Lamp Reflection",
        "Auto-Span Color Illusion",
        "Distance & IFOV Averaging",
        "High Thermal Noise (NETD)",
        "IR vs. Contact Thermocouple"
      ]);
  
      // Alt HUD Sabit Metinleri
      const bottomSpans = document.querySelectorAll(".viewport-bottom > span");
      if (bottomSpans[0]) setEl(bottomSpans[0].childNodes[1], " Max: ");
      if (bottomSpans[1]) setEl(bottomSpans[1].childNodes[1], " Min: ");
      if (bottomSpans[2]) setEl(bottomSpans[2].childNodes[1], " Housing Center: ");
      if (bottomSpans[3]) setEl(bottomSpans[3].childNodes[1], " Cursor: ");
  
      // Sağ Nokta Analizi Kartı
      setEl(document.querySelector(".inspector-card h3"), "Selected Point Radiometric Analysis");
      setEl(document.querySelector(".insp-hint"), "Click on the thermal frame to lock or unlock the measurement probe.");
      setList(".inspector-card .tele-table tbody tr td:first-child", [
        "True Surface Emissivity (ε<sub>true</sub>)",
        "Camera Emissivity Setting (ε<sub>cam</sub>)",
        "True Surface Temperature (T<sub>true</sub>)",
        "Camera IR Reading (T<sub>apparent</sub>)",
        "K-Type Thermocouple (Contact)",
        "Radiometric Error (ΔT)",
        "Emitted / Reflected Share",
        "Target Pixel Size (IFOV)"
      ], "html");
      setList(".quick-toggles .switch-row span", [
        "Apply Black Electrical Tape to Shiny Aluminum (ε ≈ 0.95)",
        "Show Contact K-Type Thermocouple Reference",
        "Place Cold Ice Pack (−5 °C) in Frame"
      ]);
  
      // 3 Sütunlu Kontrol Paneli
      setList(".ctrl-panel h3", [
        "Turbine Test Rig (True Scene)",
        "Camera Radiometric Settings",
        "Display, Palette & Resolution"
      ]);
      setList(".controls-grid .ctrl-row label", [
        "Nominal Rotor Speed ",
        "Run Progress (Start → End) ",
        "Shiny Aluminum Plate (ε = 0.15) ",
        "True Ambient Reflection (T_refl,true) ",
        "Camera Emissivity Setting (ε_cam) ",
        "Camera Reflected Temp Setting ",
        "Measurement Distance (IFOV Effect) ",
        "Thermal Noise / NETD ",
        "Color Palette",
        "Detector Resolution (Pixels)",
        "Manual Lower Limit ",
        "Manual Upper Limit "
      ], "firstText");
      setList("#selPalette option", [
        "Ironbow (Testo 872 Default)",
        "Rainbow (High Contrast)",
        "White Hot (Grayscale)",
        "Arctic (Cold–Hot)"
      ]);
      setList("#selRes option", [
        "320 × 240 px (Testo 872)",
        "160 × 120 px (Entry Level)",
        "64 × 48 px (Low Resolution)"
      ]);
      setEl(document.querySelector(".controls-grid .switch-row span"), "Auto Scale (Auto Level & Span)");
  
      // --- BÖLÜM 1 ---
      setEl(document.querySelector("#sec1 h2"), "1. What Does a Thermal Camera Actually Measure?");
      setList("#sec1 > p", [
        'An infrared thermal camera is not a simple "temperature photograph." Every object above absolute zero (0 K = −273.15 °C) emits electromagnetic radiation proportional to the fourth power of its absolute temperature. Thermal cameras sense total radiant power in the atmospheric window of <strong>8–14 μm (LWIR)</strong>.',
        "However, the total radiation reaching the detector from an opaque surface (transmittance τ = 0) consists of two distinct components:",
        "The camera processor inverts this total incoming radiation using the user-supplied <strong>ε<sub>cam</sub></strong> and <strong>T<sub>refl,cam</sub></strong> values to calculate an apparent temperature. If either setting is wrong, even a perfectly calibrated camera outputs large systematic bias."
      ], "html");
      setEl(document.querySelector("#sec1 .eq-box"),
        '<strong>Stefan-Boltzmann Total Radiation Balance:</strong> &nbsp; W<sub>total</sub> = ε · σ · T<sub>obj</sub><sup>4</sup> + (1 − ε) · σ · T<sub>refl</sub><sup>4</sup><span class="eq-note">(σ = 5.6704 × 10⁻⁸ W/m²·K⁴, temperatures in Kelvin [K]; ε + ρ = 1)</span>', "html");
  
      // --- BÖLÜM 2 ---
      setEl(document.querySelector("#sec2 h2"), "2. Measurement Chain & Inside a Thermal Camera");
      setEl(document.querySelector("#sec2 > p"),
        "Under AEE 203 instrument classification, an IR thermal camera is an <strong>active</strong> (battery-powered), <strong>digital</strong> (discrete pixel ADC levels), <strong>smart</strong> (microprocessor radiometric correction), and <strong>non-invasive</strong> (no physical heat sink contact) measurement system.", "html");
      setList("#sec2 .chain-step strong", [
        "Germanium Lens", "Microbolometer Array", "NUC & Radiometric Processor", "False-Color Display"
      ]);
      setList("#sec2 .chain-step p", [
        "Ordinary glass blocks LWIR radiation; infrared-transparent germanium/ZnSe optics focus energy onto the sensor.",
        "Grid of microscopic VOx / a-Si resistors whose resistance shifts as each pixel absorbs IR radiation.",
        "Internal NUC shutter corrects zero drift; ADC digitizes pixels and solves Stefan-Boltzmann equations.",
        "Temperature matrix is mapped onto a chosen palette (e.g., Ironbow) and Level/Span window."
      ]);
  
      // --- BÖLÜM 3 ---
      setEl(document.querySelector("#sec3 h2"), "3. Emissivity (ε) & Reflected Temperature Errors");
      setEl(document.querySelector("#sec3 > p"),
        "The most severe <strong>modifying input</strong> (environmental disturbance) in IR thermography arises on low-emissivity bare metals. Low emissivity implies high reflectivity (ρ = 1 − ε), turning the surface into an <strong>infrared mirror</strong>.", "html");
      setList("#sec3 .data-table th", ["Material / Surface", "Typical Emissivity (ε)", "Reflectivity (1 − ε)", "Measurement Reliability"]);
      setList("#sec3 .data-table tbody td", [
        "<strong>3D-Printed Matte PLA+ / Black Electrical Tape</strong>", "0.94 – 0.96", "0.04 – 0.06", "Very High (Testo 872: ε = 0.95)",
        "<strong>Matte Painted Metal / Human Skin / Water</strong>", "0.92 – 0.98", "0.02 – 0.08", "High",
        "<strong>Oxidized Steel / Rough Aluminum</strong>", "0.55 – 0.80", "0.20 – 0.45", "Moderate (verify ε)",
        "<strong>Polished Aluminum / Bare Stainless Steel</strong>", "0.05 – 0.20", "0.80 – 0.95", "Very Low (Reflects surroundings!)"
      ], "html");
      setEl(document.querySelector("#sec3 .callout"),
        '<strong>Practical Lab Workaround (Black Tape Method):</strong> To measure a shiny metal part accurately, stick a piece of matte black electrical tape (known ε ≈ 0.95) onto the surface and wait for thermal equilibrium. Toggle <em>"Apply Black Electrical Tape"</em> in the simulator to watch the apparent reading snap to the true temperature.', "html");
      setList("#sec3 .btn-load", [
        "↗ Load on Simulator: Shiny Metal Emissivity Trap",
        "↗ Load on Simulator: Hot Reflection Illusion"
      ]);
  
      // --- BÖLÜM 4 ---
      setEl(document.querySelector("#sec4 h2"), "4. Color Palettes & Scale (Level & Span) Reading Discipline");
      setEl(document.querySelector("#sec4 > p"),
        "Colors such as bright yellow or dark purple carry no fixed temperature meaning—they are mapped dynamically to the active <strong>Level &amp; Span</strong> window. In <strong>Auto Span</strong> mode, introducing a very cold object (−5 °C ice pack) or hot lamp stretches the scale and visually changes the color of the turbine even when its true temperature is unchanged.", "html");
      setList("#sec4 ul li", [
        "<strong>Engineering Rule:</strong> When visually comparing two test runs (e.g., 1500 RPM vs. 3000 RPM), always inspect the numerical color bar or lock a <strong>Manual Span</strong>.",
        "<strong>Palette Choice:</strong> <em>Ironbow</em> highlights hot spots (H) intuitively; <em>White Hot</em> preserves structural geometry; <em>Rainbow</em> exaggerates small gradients."
      ], "html");
      setEl(document.querySelector("#sec4 .btn-load"), "↗ Load on Simulator: Auto-Span Color Illusion");
  
      // --- BÖLÜM 5 ---
      setEl(document.querySelector("#sec5 h2"), "5. Spatial Resolution (IFOV), Thermal Noise (NETD) & Emissivity Error Curve");
      setList("#sec5 > p", [
        "Two core detector specifications bound real-world thermal camera performance:",
        "Use the interactive plot below to change true object temperature and true emissivity, and observe how entering the wrong <strong>ε<sub>cam</sub></strong> nonlinearly distorts the apparent temperature:"
      ], "html");
      setList("#sec5 ul li", [
        "<strong>IFOV (Instantaneous Field of View):</strong> Physical spot width covered by a single pixel, growing linearly with distance. If a small hot spot covers fewer than <strong>3×3 pixels</strong>, its peak temperature is averaged with cooler neighbors and <strong>under-read</strong>.",
        "<strong>NETD (Noise Equivalent Temperature Difference):</strong> Smallest temperature difference resolvable above random sensor noise (&lt; 50 mK = 0.05 °C on the Testo 872)."
      ], "html");
      setList("#sec5 .mini-controls label", [
        "True T_obj: ",
        "True ε_true: "
      ], "firstText");
      setEl(document.querySelector("#sec5 .btn-load"), "↗ Load on Simulator: Long-Distance IFOV Error");
  
      // --- BÖLÜM 6 ---
      setEl(document.querySelector("#sec6 h2"), "6. Contact (Thermocouple / RTD) vs. Non-Contact (IR Camera)");
      setEl(document.querySelector("#sec6 > p"),
        "Contact sensors studied in AEE 203 Week 6 (thermocouples, RTDs, thermistors) and infrared thermography complement each other; proper selection depends on thermal mass, motion, and accuracy requirements:");
      setList("#sec6 .data-table th", ["Criterion", "Contact (Thermocouple / RTD)", "Non-Contact (IR Thermal Camera)"]);
      setList("#sec6 .data-table tbody td", [
        "<strong>Measurement Area</strong>", "Single physical point", "Thousands of points simultaneously (2D map)",
        "<strong>System Disturbance</strong>", "Can draw heat from low-mass parts; unusable on spinning rotors", "Zero physical contact; safe for rotating or high-voltage hardware",
        "<strong>Dynamic Response</strong>", "1st-order thermal time constant (τ ≈ 0.5–15 s; sheath-dependent)", "Fast (microbolometer τ ≈ 10 ms; 9–30 Hz frame rate)",
        "<strong>Main Systematic Errors</strong>", "Cold-junction error (CJC), lead resistance, stem conduction", "Wrong emissivity (ε), ambient reflections, IFOV averaging, glass blockage",
        "<strong>Typical Accuracy</strong>", "High (±0.1 °C RTD; ±1 °C Thermocouple)", "Moderate (±2 °C or ±2% of reading)"
      ], "html");
      setEl(document.querySelector("#sec6 .btn-load"), "↗ Load on Simulator: IR vs. K-Type Thermocouple Comparison");
  
      // --- BÖLÜM 7 ---
      setEl(document.querySelector("#sec7 h2"), "7. Experimental Comparison (Aachen Turbine), Validation & Limitations");
      setList("#sec7 h3", [
        "1/4-Scale 3D-Printed Aachen Turbine Lab Data (Testo 872, ε = 0.95)",
        "Independent Analytical Validation (Hand Calculation vs. Simulator Engine)",
        "Model Assumptions & Limitations"
      ]);
      setList("#sec7 > p", [
        "The default turbine scene is calibrated against actual start-to-end <strong>Testo 872</strong> (ε = 0.95) measurements across 1500–3000 RPM. Continuous cool intake airflow keeps the 3D-printed PLA+ housing safely at <strong>15.7–18.3 °C</strong>—far below the 60–80 °C polymer softening zone—while heat concentrates exclusively on the vacuum motor coupling:",
        'The four reference cases below were solved independently using the 4th-power Stefan-Boltzmann balance and lab measurements. Click <strong>"Validate Against Simulator"</strong> to check the live radiometric engine:'
      ], "html");
      const tables7 = document.querySelectorAll("#sec7 .data-table");
      if (tables7[0]) {
        setList("#sec7 .data-table:first-of-type th", [
          "Nominal Speed", "Actual Speed", "3D-Printed Housing (Start → End)", "Vacuum Motor Max H (Start → End)", "Thermal Assessment"
        ]);
        const t0Cells = tables7[0].querySelectorAll("tbody td");
        const enT0 = [
          "<strong>1500 RPM</strong>", "1523 RPM", "18.3 °C → 15.7 °C", "21.3 °C → 37.0 °C", "Safe · Low motor heating",
          "<strong>2000 RPM</strong>", "1950 RPM", "17.8 °C → 18.1 °C", "29.1 °C → 43.8 °C", "Safe · Stable housing",
          "<strong>2500 RPM</strong>", "2490 RPM", "18.0 °C → 17.7 °C", "35.4 °C → 45.0 °C", "Most balanced operating point",
          "<strong>3000 RPM</strong>", "3098 RPM", "16.1 °C → 17.5 °C", "35.8 °C → 51.2 °C", "Cooldown interval needed between runs"
        ];
        t0Cells.forEach((td, i) => setEl(td, enT0[i], "html"));
      }
  
      setEl(document.getElementById("btnValidate"), "✓ Validate 4 Reference Cases Against Simulator");
      if (tables7[1]) {
        setList("#sec7 .data-table:last-of-type th", [
          "Validation Case", "Inputs", "Analytical / Experimental Reference", "Simulator Output", "Deviation"
        ]);
        const valEn = [
          ["<strong>V1 · Matched Emissivity (Ideal)</strong>", "T<sub>obj</sub> = 51.2 °C, ε<sub>true</sub> = ε<sub>cam</sub> = 0.95", "T<sub>app</sub> = 51.20 °C (Error: 0.00 °C)"],
          ["<strong>V2 · Shiny Metal Emissivity Error</strong>", "T<sub>obj</sub> = 75.0 °C, ε<sub>true</sub> = 0.15, ε<sub>cam</sub> = 0.95, T<sub>refl</sub> = 22.0 °C", "T<sub>app</sub> = 32.35 °C (ΔT = −42.65 °C)"],
          ["<strong>V3 · Hot Reflection Disturbance</strong>", "T<sub>obj</sub> = 25.0 °C, ε<sub>true</sub> = 0.20, T<sub>refl,true</sub> = 50 °C, ε<sub>cam</sub> = 0.95, T<sub>refl,cam</sub> = 22 °C", "T<sub>app</sub> = 46.55 °C (ΔT = +21.55 °C)"],
          ["<strong>V4 · Aachen Turbine 3000 RPM (End)</strong>", "Testo 872, ε = 0.95, 3000 RPM steady end", "Housing: 17.5 °C · Motor Max: 51.2 °C"]
        ];
        document.querySelectorAll("#validationBody tr").forEach((tr, r) => {
          const tds = tr.querySelectorAll("td");
          for (let c = 0; c < 3; c++) setEl(tds[c], valEn[r][c], "html");
        });
      }
  
      setList("#sec7 ul li", [
        "<strong>Graybody Broad-Band Approximation:</strong> The simulator uses the total-radiation Stefan-Boltzmann (T⁴) law; actual LWIR (8–14 μm) bolometers integrate Planck's law over a finite band, though error direction and magnitude closely match across 0–120 °C.",
        "<strong>Opaque Surface Assumption:</strong> All target surfaces are assumed opaque (transmittance τ = 0); semi-transparent films or glass windows are not modeled.",
        "<strong>Atmospheric Attenuation:</strong> Over short lab distances (0.3–6 m), humidity and CO₂ absorption are neglected; distance primarily impacts spatial IFOV averaging."
      ], "html");
  
      // --- BÖLÜM 8 & FOOTER ---
      setEl(document.querySelector("#sec8 h2"), "8. Check Yourself (IR Thermography & Error Analysis Quiz)");
      setEl(document.querySelector("#sec8 > p"), "Select an answer for each question to see whether it is correct and why.");
      setEl(document.getElementById("btnQuizReset"), "↺ Restart Quiz");
  
      setList(".footer p", [
        "<strong>AEE 203 Measurement Techniques &amp; Instrumentation</strong> · Infrared Thermal Camera Virtual Measurement Laboratory",
        "References: Morris &amp; Langari (3rd ed.), 1/4-Scale Aachen Turbine Experimental Characterization Study (Testo 872, ε = 0.95). Educational radiometric model computed in real time."
      ], "html");
  
      document.querySelectorAll(".lang-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.lang === currentLang);
      });
    }
  
    function setLang(lang) {
      if (lang !== "tr" && lang !== "en") return;
      currentLang = lang;
      try { localStorage.setItem("irLabLang", lang); } catch (_) {}
      applyStaticTranslations();
      listeners.forEach((fn) => fn(currentLang));
    }
  
    let initialized = false;
    function initI18n() {
      if (initialized) return;
      initialized = true;
      document.querySelectorAll(".lang-btn").forEach((btn) => {
        btn.addEventListener("click", () => setLang(btn.dataset.lang));
      });
      applyStaticTranslations();
    }
  
    window.AppI18n = {
      getLang: () => currentLang,
      setLang,
      onChange: (fn) => listeners.push(fn),
      init: initI18n
    };
  
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initI18n);
    } else {
      initI18n();
    }
  })();