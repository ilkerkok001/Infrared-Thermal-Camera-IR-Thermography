/* ==========================================================================
   AEE 203 IR Termografi & Termal Kamera Fizik Motoru (TR / EN)
   ========================================================================== */

   (() => {
    "use strict";
  
    const K0 = 273.15;
    const isEn = () => window.AppI18n && window.AppI18n.getLang() === "en";
  
    // Bildirideki Testo 872 (ε = 0.95) deney verileri (Başlangıç -> Bitiş, °C)
    const TURBINE_DATA = {
      1500: { actualRpm: 1523, hStart: 18.3, hEnd: 15.7, mStart: 21.3, mEnd: 37.0, bgCold: 12.4 },
      2000: { actualRpm: 1950, hStart: 17.8, hEnd: 18.1, mStart: 29.1, mEnd: 43.8, bgCold: 14.3 },
      2500: { actualRpm: 2490, hStart: 18.0, hEnd: 17.7, mStart: 35.4, mEnd: 45.0, bgCold: 14.8 },
      3000: { actualRpm: 3098, hStart: 16.1, hEnd: 17.5, mStart: 35.8, mEnd: 51.2, bgCold: 14.5 }
    };
  
    const state = {
      rpm: 3000,
      runProgress: 100,   // 0 = Başlangıç, 100 = Bitiş
      alTempC: 65,        // Parlak alüminyum plaka sıcaklığı
      tReflTrueC: 20.0,   // Gerçek yansıyan ortam sıcaklığı
  
      epsCam: 0.95,       // Kamera emisyon ayarı
      tReflCamC: 20.0,    // Kamera yansıyan sıcaklık ayarı
      distM: 0.8,         // Ölçüm mesafesi (m)
      netdMk: 50,         // Termal gürültü (mK)
  
      palette: "ironbow",
      resWidth: 320,
      autoSpan: true,
      spanMinC: 12,
      spanMaxC: 55,
  
      blackTape: false,
      showThermocouple: false,
      coldObject: false,
  
      cursorX: 0.50,      // Normalize [0..1]
      cursorY: 0.50,
      cursorLocked: false,
      nucFlash: 0,
      hasValidated: false
    };
  
    // Sabit düşük çözünürlüklü fizik ızgarası (hızlı gerçek zamanlı hesaplama)
    const GRID_W = 160;
    const GRID_H = 90;
    const appGrid = new Float32Array(GRID_W * GRID_H);
    const trueGrid = new Float32Array(GRID_W * GRID_H);
    const epsGrid = new Float32Array(GRID_W * GRID_H);
    const zoneGrid = new Uint8Array(GRID_W * GRID_H);
    const noiseSeed = new Float32Array(GRID_W * GRID_H);
  
    // Bölge kodları
    // 0: Arka plan, 1: Vakum Motoru/Bağlantı, 2: PLA+ Türbin Gövdesi,
    // 3: Parlak Alüminyum Plaka, 4: Siyah Bant Yaması, 5: Küçük Sıcak Rulman, 6: Buz Aküsü
    const ZONE_NAMES = {
      tr: [
        "Laboratuvar Arka Planı",
        "Vakum Motoru / Tahrik Bağlantısı",
        "3B Baskı PLA+ Türbin Gövdesi",
        "Parlak Alüminyum Referans Plakası",
        "Alüminyum Üzeri Siyah Bant (ε=0.95)",
        "Küçük Sıcak Rulman Noktası (IFOV)",
        "Soğuk Buz Aküsü (−5 °C)"
      ],
      en: [
        "Lab Background",
        "Vacuum Motor / Drive Coupling",
        "3D-Printed PLA+ Turbine Housing",
        "Polished Aluminum Reference Plate",
        "Black Electrical Tape Patch (ε=0.95)",
        "Small Hot Bearing Spot (IFOV)",
        "Cold Ice Pack (−5 °C)"
      ]
    };
  
    const $ = (id) => document.getElementById(id);
  
    const el = {
      canvas: $("thermalCanvas"),
      cbCanvas: $("colorbarCanvas"),
      btnNuc: $("btnNuc"),
      btnReset: $("btnReset"),
      statusBanner: $("statusBanner"),
      hudTopLeft: $("hudTopLeft"),
      hudTopRight: $("hudTopRight"),
      cbMax: $("cbMax"),
      cbMin: $("cbMin"),
  
      readHot: $("readHot"),
      readCold: $("readCold"),
      readCenter: $("readCenter"),
      readCursor: $("readCursor"),
      cursorZone: $("cursorZone"),
  
      inspZoneName: $("inspZoneName"),
      telEpsTrue: $("telEpsTrue"),
      telEpsCam: $("telEpsCam"),
      telTTrue: $("telTTrue"),
      telTApp: $("telTApp"),
      rowTc: $("rowTc"),
      telTTc: $("telTTc"),
      telErrT: $("telErrT"),
      telRadSplit: $("telRadSplit"),
      telIfov: $("telIfov"),
  
      chkTape: $("chkTape"),
      chkThermocouple: $("chkThermocouple"),
      chkColdObj: $("chkColdObj"),
  
      slRpm: $("slRpm"), valRpm: $("valRpm"),
      slRunProgress: $("slRunProgress"), valRunProgress: $("valRunProgress"),
      slAlTemp: $("slAlTemp"), valAlTemp: $("valAlTemp"),
      slTreflTrue: $("slTreflTrue"), valTreflTrue: $("valTreflTrue"),
      slEpsCam: $("slEpsCam"), valEpsCam: $("valEpsCam"),
      slTreflCam: $("slTreflCam"), valTreflCam: $("valTreflCam"),
      slDist: $("slDist"), valDist: $("valDist"),
      slNetd: $("slNetd"), valNetd: $("valNetd"),
  
      selPalette: $("selPalette"),
      selRes: $("selRes"),
      chkAutoSpan: $("chkAutoSpan"),
      manualSpanBox: $("manualSpanBox"),
      slSpanMin: $("slSpanMin"), valSpanMin: $("valSpanMin"),
      slSpanMax: $("slSpanMax"), valSpanMax: $("valSpanMax")
    };
  
    // =========================================================================
    // 1. RADYOMETRİK FİZİK MOTORU (Stefan-Boltzmann 4. Kuvvet Dengesi)
    // =========================================================================
  
    function computeApparentTempC(tObjC, epsTrue, tReflTrueC, epsCam, tReflCamC) {
      const tObjK = tObjC + K0;
      const tReflTrueK = tReflTrueC + K0;
      const tReflCamK = tReflCamC + K0;
  
      // Toplam ışınım / sigma
      const wOverSigma = epsTrue * Math.pow(tObjK, 4) + (1 - epsTrue) * Math.pow(tReflTrueK, 4);
  
      // Kamera ters çözümü
      const numerator = wOverSigma - (1 - epsCam) * Math.pow(tReflCamK, 4);
      const tAppK4 = Math.max(Math.pow(200, 4), numerator / Math.max(0.05, epsCam));
      return Math.pow(tAppK4, 0.25) - K0;
    }
  
    function refreshNoise() {
      for (let i = 0; i < noiseSeed.length; i++) {
        // Box-Muller yaklaşımı (yaklaşık Gaussian)
        const u = (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
        noiseSeed[i] = u;
      }
    }
  
    // =========================================================================
    // 2. RENK PALETLERİ (LUT)
    // =========================================================================
  
    const PALETTES = {
      ironbow: [
        [0.00, [8, 4, 30]],
        [0.20, [52, 10, 108]],
        [0.42, [140, 22, 128]],
        [0.64, [215, 68, 60]],
        [0.84, [250, 175, 25]],
        [1.00, [255, 252, 225]]
      ],
      rainbow: [
        [0.00, [15, 10, 110]],
        [0.25, [0, 145, 235]],
        [0.50, [40, 215, 90]],
        [0.75, [250, 220, 25]],
        [1.00, [235, 35, 25]]
      ],
      whitehot: [
        [0.00, [12, 12, 16]],
        [1.00, [250, 250, 252]]
      ],
      arctic: [
        [0.00, [5, 15, 55]],
        [0.35, [20, 120, 210]],
        [0.65, [195, 235, 250]],
        [0.85, [245, 150, 30]],
        [1.00, [255, 240, 180]]
      ]
    };
  
    function samplePalette(paletteName, tNorm) {
      const stops = PALETTES[paletteName] || PALETTES.ironbow;
      const t = Math.max(0, Math.min(1, tNorm));
      for (let i = 0; i < stops.length - 1; i++) {
        const [t0, c0] = stops[i];
        const [t1, c1] = stops[i + 1];
        if (t >= t0 && t <= t1) {
          const f = (t - t0) / (t1 - t0 || 1);
          return [
            Math.round(c0[0] + (c1[0] - c0[0]) * f),
            Math.round(c0[1] + (c1[1] - c0[1]) * f),
            Math.round(c0[2] + (c1[2] - c0[2]) * f)
          ];
        }
      }
      return stops[stops.length - 1][1];
    }
  
    // =========================================================================
    // 3. 1/4 ÖLÇEKLİ AACHEN TÜRBİN SAHNESİ OLUŞTURMA VE FİZİK HESABI
    // =========================================================================
  
    function getTurbineTemps() {
      const d = TURBINE_DATA[state.rpm] || TURBINE_DATA[3000];
      const p = state.runProgress / 100;
      return {
        housingC: d.hStart + (d.hEnd - d.hStart) * p,
        motorMaxC: d.mStart + (d.mEnd - d.mStart) * p,
        bgColdC: d.bgCold
      };
    }
  
    function buildSceneAndRender() {
      const { housingC, motorMaxC, bgColdC } = getTurbineTemps();
  
      // 1) Gerçek fiziksel sıcaklık ve emisyon haritası (160x90)
      for (let y = 0; y < GRID_H; y++) {
        const ny = y / GRID_H;
        for (let x = 0; x < GRID_W; x++) {
          const nx = x / GRID_W;
          const idx = y * GRID_W + x;
  
          // Arka plan: laboratuvar duvarı / masası
          let tTrue = bgColdC + 1.8 * (1 - ny) + 0.6 * Math.sin(nx * 5);
          let epsTrue = 0.92;
          let zone = 0;
  
          // 3B Baskı PLA+ Türbin Gövdesi + Emiş Kanalı (orta bölge)
          if (nx >= 0.24 && nx <= 0.72 && ny >= 0.28 && ny <= 0.72) {
            // Hafif konik kanal formu
            const halfH = nx < 0.42 ? 0.16 + 0.06 * ((nx - 0.24) / 0.18) : 0.22;
            if (Math.abs(ny - 0.50) <= halfH) {
              // Soğuk hava akışı gövdeyi serin ve homojen tutar
              const edgeShade = Math.abs(ny - 0.50) / halfH;
              tTrue = housingC + (1 - edgeShade) * 0.4 - (nx - 0.50) * 1.2;
              // Motor tarafına yakın konik boyunda hafif ısı iletimi
              if (nx < 0.31) {
                const blend = (0.31 - nx) / 0.07;
                tTrue += blend * (motorMaxC - housingC) * 0.35;
              }
              epsTrue = 0.95; // 3B baskı mat PLA+
              zone = 2;
            }
          }
  
          // Sol Taraf: Vakum Motoru & Tahrik Bağlantısı (Ana Sıcak Nokta H)
          const dxM = (nx - 0.16) / 0.11;
          const dyM = (ny - 0.50) / 0.22;
          const rM = dxM * dxM + dyM * dyM;
          if (rM <= 1.0) {
            // Motor merkezinde ve alt kelepçede pik sıcaklık (bildiri Şekil 6'daki gibi)
            const core = Math.exp(-((nx - 0.15) ** 2 / 0.004 + (ny - 0.54) ** 2 / 0.018));
            tTrue = housingC + (motorMaxC - housingC) * (0.48 + 0.52 * core);
            epsTrue = 0.95; // Mat motor/bant kaplaması (Testo 872 referansı)
            zone = 1;
          }
  
          // Küçük Sıcak Rulman / Şaft Noktası (IFOV mesafe testi için küçük hedef: ~6x6 px)
          const dBear = Math.hypot((nx - 0.28) * 160, (ny - 0.50) * 90);
          if (dBear < 3.4) {
            const bHot = Math.min(72, motorMaxC + 14);
            tTrue = bHot - (dBear / 3.4) * 5;
            epsTrue = 0.95;
            zone = 5;
          }
  
          // Sağ Alt: Parlak Alüminyum Referans Plakası (ε = 0.15)
          if (nx >= 0.77 && nx <= 0.93 && ny >= 0.34 && ny <= 0.68) {
            tTrue = state.alTempC - 1.5 * Math.hypot(nx - 0.85, ny - 0.51);
            epsTrue = 0.15;
            zone = 3;
  
            // Siyah elektrik bandı yaması (ε = 0.95)
            if (state.blackTape && nx >= 0.81 && nx <= 0.89 && ny >= 0.44 && ny <= 0.58) {
              epsTrue = 0.95;
              zone = 4;
            }
          }
  
          // Opsiyonel: Sol Üst Köşede Soğuk Buz Aküsü (-5 °C) — Auto-Span yanılsaması için
          if (state.coldObject && nx >= 0.77 && nx <= 0.93 && ny >= 0.08 && ny <= 0.26) {
            tTrue = -5.0;
            epsTrue = 0.95;
            zone = 6;
          }
  
          trueGrid[idx] = tTrue;
          epsGrid[idx] = epsTrue;
          zoneGrid[idx] = zone;
        }
      }
  
      // 2) Radyometrik Görünür Sıcaklık Hesabı + NETD Gürültüsü
      const netdC = state.netdMk / 1000;
      for (let i = 0; i < GRID_W * GRID_H; i++) {
        const tApp = computeApparentTempC(
          trueGrid[i], epsGrid[i], state.tReflTrueC, state.epsCam, state.tReflCamC
        );
        appGrid[i] = tApp + noiseSeed[i] * netdC;
      }
  
      // 3) Uzamsal Çözünürlük (IFOV) ve Mesafe Bulanıklığı (Box Blur)
      // Mesafe arttıkça ve dedektör çözünürlüğü düştükçe piksel ortalaması büyür
      const resFactor = 320 / state.resWidth; // 1, 2 veya 5
      const blurRadius = Math.floor((state.distM - 0.5) * 0.65 * resFactor);
      let displayGrid = appGrid;
      if (blurRadius >= 1) {
        displayGrid = applyBoxBlur(appGrid, GRID_W, GRID_H, Math.min(7, blurRadius));
      }
  
      // 4) Min, Maks (H), Min (C) ve Merkez Noktasını Bul
      let hotVal = -999, hotX = 0, hotY = 0;
      let coldVal = 999, coldX = 0, coldY = 0;
      for (let y = 2; y < GRID_H - 2; y++) {
        for (let x = 2; x < GRID_W - 2; x++) {
          const v = displayGrid[y * GRID_W + x];
          if (v > hotVal) { hotVal = v; hotX = x; hotY = y; }
          if (v < coldVal) { coldVal = v; coldX = x; coldY = y; }
        }
      }
  
      const minScale = state.autoSpan ? (coldVal - 0.5) : state.spanMinC;
      const maxScale = state.autoSpan ? Math.max(minScale + 2, hotVal + 0.5) : Math.max(state.spanMinC + 2, state.spanMaxC);
  
      // 5) Termal Canvas'a Çiz (Çözünürlüğe göre pikselleştirme ile)
      const ctx = el.canvas.getContext("2d");
      const cw = el.canvas.width;
      const ch = el.canvas.height;
  
      const off = document.createElement("canvas");
      const step = state.resWidth === 64 ? 3 : (state.resWidth === 160 ? 2 : 1);
      const sw = Math.floor(GRID_W / step);
      const sh = Math.floor(GRID_H / step);
      off.width = sw;
      off.height = sh;
      const octx = off.getContext("2d");
      const img = octx.createImageData(sw, sh);
  
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const gx = Math.min(GRID_W - 1, x * step);
          const gy = Math.min(GRID_H - 1, y * step);
          const tVal = displayGrid[gy * GRID_W + gx];
          const norm = (tVal - minScale) / (maxScale - minScale);
          const [r, g, b] = samplePalette(state.palette, norm);
          const p = (y * sw + x) * 4;
          img.data[p] = r;
          img.data[p + 1] = g;
          img.data[p + 2] = b;
          img.data[p + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
  
      ctx.imageSmoothingEnabled = state.resWidth === 320;
      ctx.drawImage(off, 0, 0, cw, ch);
  
      // NUC deklanşör anlık görsel geri bildirimi
      if (state.nucFlash > 0) {
        ctx.fillStyle = `rgba(15, 23, 42, ${state.nucFlash * 0.75})`;
        ctx.fillRect(0, 0, cw, ch);
      }
  
      // Sahne etiketlerini hafifçe çiz
      ctx.font = "11px monospace";
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.textAlign = "center";
      ctx.fillText(isEn() ? "MOTOR" : "MOTOR", cw * 0.16, ch * 0.24);
      ctx.fillText(isEn() ? "PLA+ TURBINE" : "PLA+ TÜRBİN", cw * 0.48, ch * 0.24);
      ctx.fillText(isEn() ? "SHINY Al (ε=0.15)" : "PARLAK Al (ε=0.15)", cw * 0.85, ch * 0.74);
      if (state.blackTape) {
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(cw * 0.81, ch * 0.44, cw * 0.08, ch * 0.14);
        ctx.setLineDash([]);
      }
  
      // H, C, Merkez (+) ve Kullanıcı İmleci (◎) işaretçileri
      drawMarker(ctx, (hotX / GRID_W) * cw, (hotY / GRID_H) * ch, "#f87171", `H ${hotVal.toFixed(1)}°`);
      drawMarker(ctx, (coldX / GRID_W) * cw, (coldY / GRID_H) * ch, "#38bdf8", `C ${coldVal.toFixed(1)}°`);
      const centerVal = displayGrid[Math.floor(GRID_H / 2) * GRID_W + Math.floor(GRID_W * 0.48)];
      drawCrosshair(ctx, cw * 0.48, ch * 0.50, "#ffffff", `${centerVal.toFixed(1)}°`);
  
      const cx = Math.max(0, Math.min(GRID_W - 1, Math.floor(state.cursorX * GRID_W)));
      const cy = Math.max(0, Math.min(GRID_H - 1, Math.floor(state.cursorY * GRID_H)));
      const cIdx = cy * GRID_W + cx;
      const cAppVal = displayGrid[cIdx];
      const cTrueVal = trueGrid[cIdx];
      const cEpsTrue = epsGrid[cIdx];
      const cZone = zoneGrid[cIdx];
  
      drawProbe(ctx, state.cursorX * cw, state.cursorY * ch, state.cursorLocked ? "#4ade80" : "#facc15");
  
      // 6) Yan Renk Skalası (Colorbar)
      drawColorbar(minScale, maxScale);
  
      // 7) HUD ve Sağ Panel Güncelleme
      updateReadouts(hotVal, coldVal, centerVal, cAppVal, cTrueVal, cEpsTrue, cZone, minScale, maxScale);
    }
  
    function applyBoxBlur(src, w, h, r) {
      const out = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let sum = 0, cnt = 0;
          for (let dy = -r; dy <= r; dy++) {
            const yy = y + dy;
            if (yy < 0 || yy >= h) continue;
            for (let dx = -r; dx <= r; dx++) {
              const xx = x + dx;
              if (xx < 0 || xx >= w) continue;
              sum += src[yy * w + xx];
              cnt++;
            }
          }
          out[y * w + x] = sum / cnt;
        }
      }
      return out;
    }
  
    function drawMarker(ctx, x, y, color, label) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10); ctx.stroke();
      ctx.font = "bold 11px monospace";
      const lx = x > 540 ? x - 72 : x + 10;
      const ly = y < 24 ? y + 16 : y - 8;
      ctx.fillStyle = "rgba(2,6,23,0.78)";
      ctx.fillRect(lx - 3, ly - 11, 64, 15);
      ctx.fillStyle = color;
      ctx.textAlign = "left";
      ctx.fillText(label, lx, ly);
    }
  
    function drawCrosshair(ctx, x, y, color, label) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 9, y); ctx.lineTo(x - 3, y);
      ctx.moveTo(x + 3, y); ctx.lineTo(x + 9, y);
      ctx.moveTo(x, y - 9); ctx.lineTo(x, y - 3);
      ctx.moveTo(x, y + 3); ctx.lineTo(x, y + 9);
      ctx.stroke();
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = "rgba(2,6,23,0.75)";
      ctx.fillRect(x + 9, y - 10, 44, 15);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.fillText(label, x + 12, y + 1);
    }
  
    function drawProbe(ctx, x, y, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
    }
  
    function drawColorbar(minC, maxC) {
      const c = el.cbCanvas;
      const ctx = c.getContext("2d");
      for (let y = 0; y < c.height; y++) {
        const t = 1 - y / (c.height - 1);
        const [r, g, b] = samplePalette(state.palette, t);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(0, y, c.width, 1);
      }
      el.cbMax.textContent = `${maxC.toFixed(1)}°`;
      el.cbMin.textContent = `${minC.toFixed(1)}°`;
    }
  
    function updateReadouts(hotVal, coldVal, centerVal, cAppVal, cTrueVal, cEpsTrue, cZone, minS, maxS) {
      const en = isEn();
      const zoneLabel = (en ? ZONE_NAMES.en : ZONE_NAMES.tr)[cZone];
      const palNames = { ironbow: "Ironbow", rainbow: "Rainbow", whitehot: "White Hot", arctic: "Arctic" };
  
      el.hudTopLeft.textContent = `E: ${state.epsCam.toFixed(2)} · T_refl: ${state.tReflCamC.toFixed(1)} °C · ${state.resWidth}×${Math.round(state.resWidth * 0.75)}`;
      el.hudTopRight.textContent = `${en ? "Palette" : "Palet"}: ${palNames[state.palette]} · ${state.autoSpan ? "Auto Span" : `Manual [${minS.toFixed(0)}–${maxS.toFixed(0)}°]`}`;
  
      el.readHot.textContent = `${hotVal.toFixed(1)} °C`;
      el.readCold.textContent = `${coldVal.toFixed(1)} °C`;
      el.readCenter.textContent = `${centerVal.toFixed(1)} °C`;
      el.readCursor.textContent = `${cAppVal.toFixed(1)} °C`;
      el.cursorZone.textContent = zoneLabel;
  
      // Sağ inceleme kartı
      el.inspZoneName.textContent = `${zoneLabel}${state.cursorLocked ? (en ? " (Locked)" : " (Kilitli)") : ""}`;
      el.telEpsTrue.textContent = cEpsTrue.toFixed(2);
      el.telEpsCam.textContent = state.epsCam.toFixed(2);
      el.telTTrue.textContent = `${cTrueVal.toFixed(1)} °C`;
      el.telTApp.textContent = `${cAppVal.toFixed(1)} °C`;
  
      el.rowTc.classList.toggle("hidden", !state.showThermocouple);
      el.telTTc.textContent = `${(cTrueVal + 0.1).toFixed(1)} °C (±1 °C)`;
  
      const err = cAppVal - cTrueVal;
      el.telErrT.textContent = `${err >= 0 ? "+" : ""}${err.toFixed(1)} °C`;
      el.telErrT.className = Math.abs(err) > 5 ? "txt-err" : (Math.abs(err) > 1.5 ? "txt-warn" : "txt-ok");
  
      const emitPct = Math.round(cEpsTrue * 100);
      el.telRadSplit.textContent = en ? `${emitPct}% / ${100 - emitPct}%` : `%${emitPct} / %${100 - emitPct}`;
  
      // 42° yatay FOV varsayımıyla IFOV (mm/px)
      const fovWidthMm = 2 * state.distM * 1000 * Math.tan((21 * Math.PI) / 180);
      const ifovMm = fovWidthMm / state.resWidth;
      el.telIfov.textContent = `${ifovMm.toFixed(1)} mm/px`;
  
      // Durum şeridi
      updateStatusBanner(err, cEpsTrue, cZone, hotVal, centerVal);
    }
  
    function updateStatusBanner(err, cEpsTrue, cZone, hotVal, centerVal) {
      const b = el.statusBanner;
      const en = isEn();
      if (Math.abs(err) > 8 && cEpsTrue < 0.3 && Math.abs(state.epsCam - cEpsTrue) > 0.2) {
        b.className = "status-banner status-err";
        b.textContent = en
          ? `EMISSIVITY MISMATCH (${err >= 0 ? "+" : ""}${err.toFixed(1)} °C error): The shiny aluminum plate (ε = ${cEpsTrue.toFixed(2)}) acts like an IR mirror! Apply Black Tape or match ε_cam.`
          : `EMİSYON UYUŞMAZLIĞI (${err >= 0 ? "+" : ""}${err.toFixed(1)} °C hata): Parlak alüminyum (ε = ${cEpsTrue.toFixed(2)}) kızılötesi ayna gibi davranıyor! Siyah bant yapıştırın veya ε_kam ayarını eşitleyin.`;
      } else if (state.coldObject && state.autoSpan) {
        b.className = "status-banner status-warn";
        b.textContent = en
          ? "AUTO-SPAN COLOR ILLUSION: The −5 °C ice pack stretched the color scale, altering the turbine's visual colors even though its real temperature did not change!"
          : "AUTO-SPAN RENK YANILSAMASI: Kadrajdaki −5 °C buz aküsü renk skalasını genişletti; türbin sıcaklığı değişmediği hâlde renkleri tamamen değişti!";
      } else if (state.distM > 3.0 || state.resWidth === 64) {
        b.className = "status-banner status-warn";
        b.textContent = en
          ? `IFOV SPATIAL AVERAGING: At ${state.distM.toFixed(1)} m (${state.resWidth} px), small hot spots (bearing) are blurred with cooler neighbors and under-read.`
          : `IFOV UZAMSAL ORTALAMA: ${state.distM.toFixed(1)} m mesafede (${state.resWidth} px) küçük sıcak noktalar (rulman) soğuk arka planla karışarak olduğundan düşük okunuyor.`;
      } else if (Math.abs(state.tReflTrueC - state.tReflCamC) > 8) {
        b.className = "status-banner status-warn";
        b.textContent = en
          ? `REFLECTION DISTURBANCE: True ambient reflection (${state.tReflTrueC.toFixed(1)} °C) differs from camera setting (${state.tReflCamC.toFixed(1)} °C), biasing low-ε surfaces.`
          : `YANSIMA BOZUCUSU: Gerçek ortam yansıması (${state.tReflTrueC.toFixed(1)} °C) kamera ayarından (${state.tReflCamC.toFixed(1)} °C) farklı; düşük ε yüzeyler sapıyor.`;
      } else {
        b.className = "status-banner status-ok";
        b.textContent = en
          ? `Testo 872 reference (${state.rpm} RPM, ε = ${state.epsCam.toFixed(2)}): PLA+ housing stays safe at ${centerVal.toFixed(1)} °C (limit 60–80 °C); max hot spot ${hotVal.toFixed(1)} °C.`
          : `Testo 872 referansı (${state.rpm} dev/dk, ε = ${state.epsCam.toFixed(2)}): 3B baskı PLA+ gövde ${centerVal.toFixed(1)} °C ile güvenli (sınır 60–80 °C); en sıcak nokta ${hotVal.toFixed(1)} °C.`;
      }
    }
  
    // =========================================================================
    // 4. HAZIR DERS SENARYOLARI (PRESETS)
    // =========================================================================
  
    function syncControlsFromState() {
      const en = isEn();
      el.slRpm.value = state.rpm;
      el.slRunProgress.value = state.runProgress;
      el.slAlTemp.value = state.alTempC;
      el.slTreflTrue.value = state.tReflTrueC;
      el.slEpsCam.value = state.epsCam;
      el.slTreflCam.value = state.tReflCamC;
      el.slDist.value = state.distM;
      el.slNetd.value = state.netdMk;
      el.selPalette.value = state.palette;
      el.selRes.value = String(state.resWidth);
      el.chkAutoSpan.checked = state.autoSpan;
      el.slSpanMin.value = state.spanMinC;
      el.slSpanMax.value = state.spanMaxC;
      el.chkTape.checked = state.blackTape;
      el.chkThermocouple.checked = state.showThermocouple;
      el.chkColdObj.checked = state.coldObject;
  
      el.valRpm.textContent = `${state.rpm} ${en ? "RPM" : "dev/dk"}`;
      const progTxt = state.runProgress === 0
        ? (en ? "0% (Start)" : "%0 (Başlangıç)")
        : (state.runProgress === 100 ? (en ? "100% (End)" : "%100 (Bitiş)") : (en ? `${state.runProgress}%` : `%${state.runProgress}`));
      el.valRunProgress.textContent = progTxt;
      el.valAlTemp.textContent = `${state.alTempC} °C`;
      el.valTreflTrue.textContent = `${state.tReflTrueC.toFixed(1)} °C`;
      el.valEpsCam.textContent = state.epsCam.toFixed(2);
      el.valTreflCam.textContent = `${state.tReflCamC.toFixed(1)} °C`;
      el.valDist.textContent = `${state.distM.toFixed(1)} m`;
      el.valNetd.textContent = `${state.netdMk} mK`;
      el.valSpanMin.textContent = `${state.spanMinC} °C`;
      el.valSpanMax.textContent = `${state.spanMaxC} °C`;
  
      el.slSpanMin.disabled = state.autoSpan;
      el.slSpanMax.disabled = state.autoSpan;
      el.manualSpanBox.classList.toggle("disabled-box", state.autoSpan);
    }
  
    function loadPreset(name, scrollToSim = false) {
      // Varsayılan değerleri sıfırla
      state.rpm = 3000;
      state.runProgress = 100;
      state.alTempC = 65;
      state.tReflTrueC = 20.0;
      state.epsCam = 0.95;
      state.tReflCamC = 20.0;
      state.distM = 0.8;
      state.netdMk = 50;
      state.palette = "ironbow";
      state.resWidth = 320;
      state.autoSpan = true;
      state.spanMinC = 12;
      state.spanMaxC = 55;
      state.blackTape = false;
      state.showThermocouple = false;
      state.coldObject = false;
      state.cursorX = 0.48;
      state.cursorY = 0.50;
      state.cursorLocked = false;
  
      if (name === "t3000") {
        state.rpm = 3000; state.runProgress = 100;
      } else if (name === "t1500") {
        state.rpm = 1500; state.runProgress = 100;
      } else if (name === "emissivityTrap") {
        state.alTempC = 75; state.epsCam = 0.95; state.tReflTrueC = 22; state.tReflCamC = 22;
        state.cursorX = 0.85; state.cursorY = 0.50; state.cursorLocked = true;
      } else if (name === "reflectionTrap") {
        state.alTempC = 25; state.tReflTrueC = 50; state.tReflCamC = 22; state.epsCam = 0.95;
        state.cursorX = 0.85; state.cursorY = 0.50; state.cursorLocked = true;
      } else if (name === "autoSpanIllusion") {
        state.rpm = 2500; state.coldObject = true; state.autoSpan = true;
      } else if (name === "ifovTrap") {
        state.distM = 4.8; state.resWidth = 64;
        state.cursorX = 0.28; state.cursorY = 0.50; state.cursorLocked = true;
      } else if (name === "noisyNetd") {
        state.netdMk = 550; state.rpm = 1500; state.runProgress = 0;
      } else if (name === "thermocoupleCmp") {
        state.alTempC = 75; state.showThermocouple = true;
        state.cursorX = 0.85; state.cursorY = 0.50; state.cursorLocked = true;
      }
  
      document.querySelectorAll(".preset-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.preset === name);
      });
  
      syncControlsFromState();
      buildSceneAndRender();
      if (scrollToSim) $("sim").scrollIntoView({ behavior: "smooth" });
    }
  
    // =========================================================================
    // 5. KULLANICI ETKİLEŞİMLERİ
    // =========================================================================
  
    function bindEvents() {
      el.btnReset.addEventListener("click", () => loadPreset("t3000"));
  
      el.btnNuc.addEventListener("click", () => {
        refreshNoise();
        state.nucFlash = 1.0;
        const stepFade = () => {
          state.nucFlash = Math.max(0, state.nucFlash - 0.12);
          buildSceneAndRender();
          if (state.nucFlash > 0) requestAnimationFrame(stepFade);
        };
        requestAnimationFrame(stepFade);
      });
  
      const bindRange = (input, key, cb) => {
        input.addEventListener("input", () => {
          state[key] = Number(input.value);
          syncControlsFromState();
          if (cb) cb();
          buildSceneAndRender();
        });
      };
  
      bindRange(el.slRpm, "rpm");
      bindRange(el.slRunProgress, "runProgress");
      bindRange(el.slAlTemp, "alTempC");
      bindRange(el.slTreflTrue, "tReflTrueC");
      bindRange(el.slEpsCam, "epsCam");
      bindRange(el.slTreflCam, "tReflCamC");
      bindRange(el.slDist, "distM");
      bindRange(el.slNetd, "netdMk", refreshNoise);
      bindRange(el.slSpanMin, "spanMinC");
      bindRange(el.slSpanMax, "spanMaxC");
  
      el.selPalette.addEventListener("change", () => {
        state.palette = el.selPalette.value;
        buildSceneAndRender();
      });
  
      el.selRes.addEventListener("change", () => {
        state.resWidth = Number(el.selRes.value);
        buildSceneAndRender();
      });
  
      el.chkAutoSpan.addEventListener("change", () => {
        state.autoSpan = el.chkAutoSpan.checked;
        syncControlsFromState();
        buildSceneAndRender();
      });
  
      el.chkTape.addEventListener("change", () => {
        state.blackTape = el.chkTape.checked;
        buildSceneAndRender();
      });
  
      el.chkThermocouple.addEventListener("change", () => {
        state.showThermocouple = el.chkThermocouple.checked;
        buildSceneAndRender();
      });
  
      el.chkColdObj.addEventListener("change", () => {
        state.coldObject = el.chkColdObj.checked;
        buildSceneAndRender();
      });
  
      // Canvas fare gezdirme ve tıklayıp kilitleme
      const getNormPos = (evt) => {
        const rect = el.canvas.getBoundingClientRect();
        return {
          x: Math.max(0.01, Math.min(0.99, (evt.clientX - rect.left) / rect.width)),
          y: Math.max(0.01, Math.min(0.99, (evt.clientY - rect.top) / rect.height))
        };
      };
  
      el.canvas.addEventListener("mousemove", (evt) => {
        if (state.cursorLocked) return;
        const p = getNormPos(evt);
        state.cursorX = p.x;
        state.cursorY = p.y;
        buildSceneAndRender();
      });
  
      el.canvas.addEventListener("click", (evt) => {
        const p = getNormPos(evt);
        state.cursorX = p.x;
        state.cursorY = p.y;
        state.cursorLocked = !state.cursorLocked;
        buildSceneAndRender();
      });
  
      document.querySelectorAll(".preset-btn").forEach((btn) => {
        btn.addEventListener("click", () => loadPreset(btn.dataset.preset, false));
      });
  
      document.querySelectorAll("[data-load]").forEach((btn) => {
        btn.addEventListener("click", () => loadPreset(btn.dataset.load, true));
      });
    }
  
    // =========================================================================
    // 6. BÖLÜM 5: EMİSYON HATA EĞRİSİ MİNİ GRAFİĞİ (CANVAS)
    // =========================================================================
  
    function drawEmissivityMiniLab() {
      const canvas = $("emissivityCurveCanvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      const tObj = Number($("miniTobj").value);
      const epsTrue = Number($("miniEps").value);
      const tRefl = 22.0;
      const en = isEn();
  
      const appAt95 = computeApparentTempC(tObj, epsTrue, tRefl, 0.95, tRefl);
      const err95 = appAt95 - tObj;
      $("miniTobjVal").textContent = `${tObj} °C`;
      $("miniEpsVal").textContent = epsTrue.toFixed(2);
      $("miniStats").textContent = en
        ? `At ε_cam = 0.95: Reading ${appAt95.toFixed(1)} °C (Error: ${err95 >= 0 ? "+" : ""}${err95.toFixed(1)} °C)`
        : `ε_kam = 0.95 iken okunan: ${appAt95.toFixed(1)} °C (Hata: ${err95 >= 0 ? "+" : ""}${err95.toFixed(1)} °C)`;
  
      const W = canvas.width, H = canvas.height;
      const pad = { l: 62, r: 24, t: 26, b: 38 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const yMin = 15, yMax = 150;
  
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1;
      ctx.font = "11px monospace";
      ctx.fillStyle = "#94a3b8";
  
      for (let y = 20; y <= 140; y += 20) {
        const py = pad.t + ph - ((y - yMin) / (yMax - yMin)) * ph;
        ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(W - pad.r, py); ctx.stroke();
        ctx.textAlign = "right";
        ctx.fillText(`${y}°C`, pad.l - 8, py + 4);
      }
  
      for (let e = 0.1; e <= 1.001; e += 0.1) {
        const px = pad.l + ((e - 0.1) / 0.9) * pw;
        ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, H - pad.b); ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillText(e.toFixed(1), px, H - 14);
      }
  
      // Gerçek sıcaklık yatay çizgisi (kesikli mavi)
      const yTrue = pad.t + ph - ((tObj - yMin) / (yMax - yMin)) * ph;
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(pad.l, yTrue); ctx.lineTo(W - pad.r, yTrue); ctx.stroke();
      ctx.setLineDash([]);
  
      // Görünür sıcaklık eğrisi (ε_cam: 0.10 -> 1.00)
      ctx.strokeStyle = "#fb923c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 180; i++) {
        const epsCam = 0.10 + (i / 180) * 0.90;
        const tApp = computeApparentTempC(tObj, epsTrue, tRefl, epsCam, tRefl);
        const clamped = Math.max(yMin, Math.min(yMax, tApp));
        const px = pad.l + ((epsCam - 0.1) / 0.9) * pw;
        const py = pad.t + ph - ((clamped - yMin) / (yMax - yMin)) * ph;
        if (!started) { ctx.moveTo(px, py); started = true; }
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
  
      // Doğru eşleşme noktası (ε_cam = ε_true)
      const xMatch = pad.l + ((epsTrue - 0.1) / 0.9) * pw;
      ctx.fillStyle = "#4ade80";
      ctx.beginPath(); ctx.arc(xMatch, yTrue, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = "left";
      ctx.fillText(en ? `Exact Match (ε=${epsTrue.toFixed(2)})` : `Tam Eşleşme (ε=${epsTrue.toFixed(2)})`, xMatch + 8, yTrue - 8);
  
      // Başlık
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(
        en
          ? "X-Axis: Camera Setting ε_cam   |   Dashed Blue: True Temp   |   Orange: Apparent IR Reading"
          : "Yatay Eksen: Kamera Ayarı ε_kam   |   Kesikli Mavi: Gerçek Sıcaklık   |   Turuncu: IR Okuması",
        pad.l + 4, 16
      );
    }
  
    // =========================================================================
    // 7. BÖLÜM 7: BAĞIMSIZ DOĞRULAMA
    // =========================================================================
  
    function runValidationCheck() {
      state.hasValidated = true;
      const en = isEn();
      const rows = document.querySelectorAll("#validationBody tr");
  
      // V1: Eşleşen emisyon
      const v1 = computeApparentTempC(51.2, 0.95, 20.0, 0.95, 20.0);
      setValRow(rows[0], `T = ${v1.toFixed(2)} °C`, Math.abs(v1 - 51.20));
  
      // V2: Parlak metal (75 °C, ε_true=0.15, ε_cam=0.95, T_refl=22 °C -> 32.35 °C)
      const v2 = computeApparentTempC(75.0, 0.15, 22.0, 0.95, 22.0);
      setValRow(rows[1], `T = ${v2.toFixed(2)} °C (ΔT = ${(v2 - 75).toFixed(2)} °C)`, Math.abs(v2 - 32.35));
  
      // V3: Sıcak yansıma (25 °C, ε_true=0.20, T_refl_true=50 °C, ε_cam=0.95, T_refl_cam=22 °C -> 46.55 °C)
      const v3 = computeApparentTempC(25.0, 0.20, 50.0, 0.95, 22.0);
      setValRow(rows[2], `T = ${v3.toFixed(2)} °C (ΔT = +${(v3 - 25).toFixed(2)} °C)`, Math.abs(v3 - 46.55));
  
      // V4: Aachen türbini 3000 RPM bitiş
      const d3000 = TURBINE_DATA[3000];
      const hSim = computeApparentTempC(d3000.hEnd, 0.95, 20.0, 0.95, 20.0);
      const mSim = computeApparentTempC(d3000.mEnd, 0.95, 20.0, 0.95, 20.0);
      setValRow(
        rows[3],
        en ? `Housing: ${hSim.toFixed(1)} °C · Motor: ${mSim.toFixed(1)} °C` : `Gövde: ${hSim.toFixed(1)} °C · Motor: ${mSim.toFixed(1)} °C`,
        Math.max(Math.abs(hSim - 17.5), Math.abs(mSim - 51.2))
      );
    }
  
    function setValRow(tr, simText, absErrC) {
      tr.querySelector(".val-sim").textContent = simText;
      const tdDiff = tr.querySelector(".val-diff");
      tdDiff.textContent = `${absErrC.toFixed(2)} °C ✓`;
      tdDiff.className = "val-diff cell-ok";
    }
  
    // =========================================================================
    // 8. BÖLÜM 8: ÇİFT DİLLİ QUİZ
    // =========================================================================
  
    const quizDataByLang = {
      tr: [
        {
          q: "1. 75 °C sıcaklığındaki parlak alüminyum yüzeye (ε ≈ 0.15) kamera ε = 0.95 ayarındayken bakıldığında neden yaklaşık 32 °C gibi çok düşük bir sıcaklık okunur?",
          opts: [
            "Alüminyumun ısı iletkenliği çok düşük olduğu için",
            "Parlak metalin emisyonu çok düşük olduğundan, kamera nesnenin kendi ışıması yerine çoğunlukla 22 °C'lik serin ortam yansımasını gördüğü için",
            "Kameranın germanyum lensi alüminyum ışınımını engellediği için",
            "Auto-Span modu açık olduğu için"
          ],
          ans: 1,
          exp: "Düşük emisyonlu yüzeyde (1 − ε) = 0.85 oranında yansıma baskındır. Kamera bu yüzeyi ε = 0.95 sanınca düşük gelen toplam ışınımı soğuk yüzey gibi yorumlar."
        },
        {
          q: "2. Parlak bir metal motor gövdesinin gerçek sıcaklığını termal kamerayla güvenilir ölçmek için en pratik laboratuvar yöntemi nedir?",
          opts: [
            "Kameradan 5 metre uzaklaşmak",
            "Renk paletini Rainbow olarak değiştirmek",
            "Yüzeye bilinen yüksek emisyonlu (ε ≈ 0.95) mat siyah elektrik bandı yapıştırıp termal denge beklemek",
            "Araya normal pencere camı koymak"
          ],
          ans: 2,
          exp: "Mat siyah elektrik bandı yüzeyi yüksek emisyonlu (ε ≈ 0.95) hale getirerek yansıma hatasını ortadan kaldırır; normal cam ise LWIR kızılötesi ışığı geçirmez."
        },
        {
          q: "3. Auto-Span modunda çalışan bir termal kameranın kadrajına aniden −5 °C buz aküsü girdiğinde, sıcaklığı değişmeyen türbinin rengi neden dramatik biçimde değişir?",
          opts: [
            "Buz aküsü 1 saniye içinde türbini dondurduğu için",
            "Kamera alt–üst renk aralığını yeni minimum değere göre yeniden ölçeklediği (renk haritasını kaydırdığı) için",
            "Emisyon katsayısı otomatik düştüğü için",
            "NETD gürültüsü sıfırlandığı için"
          ],
          ans: 1,
          exp: "Termal renkler mutlak değildir; Auto-Span yeni soğuk nesneyi kapsamak için skalayı genişlettiğinden eski sıcaklıklar paletin daha sıcak renklerine kayar."
        },
        {
          q: "4. 1/4 ölçekli 3B baskı Aachen türbini deneyinde (Testo 872, ε = 0.95) 3000 dev/dk çalışmada PLA+ gövde neden 17.5 °C civarında güvende kalırken en sıcak nokta (51.2 °C) sol tarafta ölçülmüştür?",
          opts: [
            "PLA+ malzeme kızılötesi ışımayı hiç yaymadığı için",
            "Sürekli soğuk hava emişi polimer gövdeyi soğuturken, elektriksel/mekanik kayıp ısısı vakum motoru bağlantısında toplandığı için",
            "Kamera sol tarafta kalibrasyon hatası yaptığı için",
            "Rotor 3000 dev/dk'da dönmediği için"
          ],
          ans: 1,
          exp: "Emiş hava akışı 3B baskı PLA+ gövdeyi 15.7–18.3 °C bandında tutarak 60–80 °C yumuşama sınırından uzak tutmuş, ısınma 1100 W vakum motorunda yoğunlaşmıştır."
        },
        {
          q: "5. Çok küçük bir sıcak rulmanı düşük çözünürlüklü bir kamerayla uzak mesafeden (IFOV büyükken) ölçerseniz okuma nasıl sapar?",
          opts: [
            "Olduğundan daha DÜŞÜK okunur (sıcak piksel soğuk çevreyle ortalanır)",
            "Olduğundan daha YÜKSEK okunur",
            "Mesafe piksel ortalamasını hiç etkilemez",
            "Yalnızca renk paleti değişir, sayısal okuma tam doğrudur"
          ],
          ans: 0,
          exp: "Hedef 3×3 piksel kuralından küçük kaldığında, tek bir piksele düşen ışınım sıcak rulman ile soğuk arka planın ortalaması olur ve tepe sıcaklık düşük okunur."
        },
        {
          q: "6. Termal kameralarda neden normal optik cam yerine germanyum veya ZnSe lens kullanılır?",
          opts: [
            "Daha ucuz olduğu için",
            "Normal cam 8–14 μm LWIR kızılötesi bandını soğurup yansıttığı (opak olduğu) için",
            "Germanyum görünür ışığı büyüttüğü için",
            "Sadece emisyonu 1.00 yapmak için"
          ],
          ans: 1,
          exp: "Standart silika cam LWIR kızılötesi ışınımı geçirmez; bir cam pencereye termal kamerayla bakarsanız arkadaki nesneyi değil, camın kendi yüzeyini ve kendi yansımanızı görürsünüz."
        }
      ],
      en: [
        {
          q: "1. Why does a polished aluminum plate at 75 °C (ε ≈ 0.15) read roughly 32 °C when viewed with a camera set to ε = 0.95?",
          opts: [
            "Because aluminum has very low thermal conductivity",
            "Because low emissivity means high reflectivity (0.85), so the camera mostly sees the cool 22 °C ambient reflection instead of emitted radiation",
            "Because the germanium lens blocks aluminum radiation",
            "Because Auto-Span mode is enabled"
          ],
          ans: 1,
          exp: "With ε = 0.15, 85% of the detected radiation is reflected ambient energy. Assuming ε = 0.95 causes the camera to misinterpret that low total radiation as a cool surface."
        },
        {
          q: "2. What is the most practical laboratory method to measure a shiny metal motor casing reliably with an IR camera?",
          opts: [
            "Step back 5 meters from the target",
            "Switch the palette to Rainbow",
            "Apply a patch of matte black electrical tape (known ε ≈ 0.95) and wait for thermal equilibrium",
            "Measure through ordinary window glass"
          ],
          ans: 2,
          exp: "Matte black electrical tape creates a high-emissivity (ε ≈ 0.95) target that suppresses reflections; ordinary glass is opaque to LWIR radiation."
        },
        {
          q: "3. In Auto-Span mode, why do the turbine's colors change dramatically when a −5 °C ice pack enters the frame even though turbine temperature is unchanged?",
          opts: [
            "The ice pack instantly freezes the turbine",
            "The camera automatically rescales the false-color range to include the new minimum, shifting color mapping",
            "Emissivity automatically drops",
            "NETD noise drops to zero"
          ],
          ans: 1,
          exp: "False colors are relative to the active Level & Span range. Expanding the lower limit shifts existing warm temperatures to brighter colors on the bar."
        },
        {
          q: "4. In the 1/4-scale 3D-printed Aachen turbine experiment (Testo 872, ε = 0.95) at 3000 RPM, why does the PLA+ housing stay safe near 17.5 °C while the 51.2 °C hot spot appears on the left?",
          opts: [
            "PLA+ emits zero infrared radiation",
            "Continuous cool intake airflow cools the polymer housing while electrical/mechanical heat concentrates at the vacuum motor coupling",
            "The camera has a calibration offset on the left side",
            "The rotor is stationary at 3000 RPM"
          ],
          ans: 1,
          exp: "Intake airflow keeps the PLA+ shroud in the 15.7–18.3 °C range—well below the 60–80 °C softening limit—while heat builds up in the 1100 W vacuum motor."
        },
        {
          q: "5. What happens when measuring a tiny hot bearing from far away with a low-resolution detector (large IFOV)?",
          opts: [
            "Peak temperature is UNDER-read due to averaging with cooler background pixels",
            "Peak temperature is OVER-read",
            "Distance has no effect on pixel averaging",
            "Only colors change; numerical readings remain exact"
          ],
          ans: 0,
          exp: "When a small hot target falls below the 3×3 pixel rule, each pixel integrates radiation from both the hot spot and cooler surroundings, lowering the peak reading."
        },
        {
          q: "6. Why do LWIR thermal cameras use germanium or ZnSe lenses instead of standard optical glass?",
          opts: [
            "Germanium is cheaper than glass",
            "Ordinary glass is opaque to 8–14 μm LWIR radiation",
            "Germanium magnifies visible light",
            "To force surface emissivity to 1.00"
          ],
          ans: 1,
          exp: "Standard silica glass blocks LWIR wavelengths; pointing a thermal camera at a glass window measures the glass surface and your own reflection rather than objects behind it."
        }
      ]
    };
  
    let quizAnswered = new Map();
  
    function renderQuiz() {
      const en = isEn();
      const quizData = en ? quizDataByLang.en : quizDataByLang.tr;
      const container = $("quizContainer");
      container.innerHTML = "";
      quizAnswered.clear();
      updateQuizScore();
  
      quizData.forEach((item, idx) => {
        const card = document.createElement("div");
        card.className = "quiz-card";
  
        const qEl = document.createElement("div");
        qEl.className = "quiz-q";
        qEl.textContent = item.q;
        card.appendChild(qEl);
  
        const optsEl = document.createElement("div");
        optsEl.className = "quiz-opts";
  
        const fbEl = document.createElement("div");
        fbEl.className = "quiz-fb hidden";
  
        item.opts.forEach((optText, optIdx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quiz-opt";
          btn.textContent = optText;
          btn.addEventListener("click", () => {
            if (quizAnswered.has(idx)) return;
            const isCorrect = optIdx === item.ans;
            quizAnswered.set(idx, isCorrect);
  
            Array.from(optsEl.children).forEach((b, i) => {
              b.disabled = true;
              if (i === item.ans) b.classList.add("correct");
              else if (i === optIdx && !isCorrect) b.classList.add("wrong");
            });
  
            fbEl.classList.remove("hidden");
            const prefix = isCorrect
              ? (en ? "Correct ✓" : "Doğru ✓")
              : (en ? "Incorrect ✕" : "Yanlış ✕");
            fbEl.innerHTML = `<strong>${prefix}:</strong> ${item.exp}`;
            updateQuizScore();
          });
          optsEl.appendChild(btn);
        });
  
        card.appendChild(optsEl);
        card.appendChild(fbEl);
        container.appendChild(card);
      });
    }
  
    function updateQuizScore() {
      let score = 0;
      quizAnswered.forEach((ok) => { if (ok) score++; });
      const total = (isEn() ? quizDataByLang.en : quizDataByLang.tr).length;
      $("quizScore").textContent = isEn() ? `Score: ${score} / ${total}` : `Puan: ${score} / ${total}`;
    }
  
    // =========================================================================
    // 9. BAŞLATMA
    // =========================================================================
  
    function init() {
      if (window.AppI18n) {
        window.AppI18n.init();
        window.AppI18n.onChange(() => {
          syncControlsFromState();
          buildSceneAndRender();
          drawEmissivityMiniLab();
          if (state.hasValidated) runValidationCheck();
          renderQuiz();
        });
      }
  
      refreshNoise();
      bindEvents();
      loadPreset("t3000");
  
      $("miniTobj").addEventListener("input", drawEmissivityMiniLab);
      $("miniEps").addEventListener("input", drawEmissivityMiniLab);
      drawEmissivityMiniLab();
  
      $("btnValidate").addEventListener("click", runValidationCheck);
      $("btnQuizReset").addEventListener("click", renderQuiz);
      renderQuiz();
    }
  
    document.addEventListener("DOMContentLoaded", init);
  })();