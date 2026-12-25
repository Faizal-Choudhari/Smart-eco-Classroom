/* ============================================================================
   SMART ECO-FRIENDLY CLASSROOM — DASHBOARD UI & CHART CONTROLLER
   Connects DOM controls, real-time KPI cards, Chart.js comparison charts,
   Teacher Control Panel, Eco Impact Calculator, and EVS Presentation Guide.
   ============================================================================ */

(function (global) {
  'use strict';

  class ClassroomDashboard {
    constructor(sim, classroom3d) {
      this.sim = sim;
      this.classroom3d = classroom3d;
      this.energyChart = null;
      this.compareChart = null;
      this.tickInterval = null;

      this.cacheElements();
      this.initCharts();
      this.bindEvents();
      this.sim.subscribe((evt) => this.render(evt));
      this.render('init');

      // Start 1-second simulation tick loop
      this.tickInterval = setInterval(() => this.sim.tick(1), 1000);
    }

    cacheElements() {
      const $ = (id) => document.getElementById(id);
      this.el = {
        // Header & Demo Banner
        btnStartDemo: $('btn-start-demo'),
        btnStopDemo: $('btn-stop-demo'),
        btnResetAll: $('btn-reset-all'),
        btnEvsGuide: $('btn-evs-guide'),
        demoBanner: $('demo-banner'),
        demoTitle: $('demo-title'),
        demoDesc: $('demo-desc'),
        demoProgressBar: $('demo-progress-bar'),

        // Camera presets
        camButtons: document.querySelectorAll('[data-cam-preset]'),

        // Student Detection / PIR
        studentCountVal: $('val-student-count'),
        occupancyBar: $('bar-occupancy'),
        pirStatusDot: $('pir-status-dot'),
        pirStatusText: $('pir-status-text'),
        pirLastTrigger: $('pir-last-trigger'),
        btnAdd1: $('btn-add-1'),
        btnRemove1: $('btn-remove-1'),
        btnAdd5: $('btn-add-5'),
        btnClearAll: $('btn-clear-all'),

        // Appliance Cards
        lightCard: $('card-lights'),
        lightStatusBadge: $('badge-lights'),
        lightReasonText: $('reason-lights'),
        lightWattsText: $('watts-lights'),
        lightIconWrap: $('icon-wrap-lights'),

        fanCard: $('card-fans'),
        fanStatusBadge: $('badge-fans'),
        fanReasonText: $('reason-fans'),
        fanWattsText: $('watts-fans'),
        fanIconEl: $('icon-fans'),

        // Environmental Sensors
        tempVal: $('val-temp'),
        tempSlider: $('slider-temp'),
        sunVal: $('val-sunlight'),
        sunPercent: $('val-sunlight-pct'),
        sunSlider: $('slider-sunlight'),
        toggleDrift: $('toggle-drift'),

        // Teacher Control Panel
        btnModeAuto: $('btn-mode-auto'),
        btnModeManual: $('btn-mode-manual'),
        modeBadge: $('badge-mode'),
        switchManualLights: $('switch-manual-lights'),
        switchManualFans: $('switch-manual-fans'),
        tempThreshVal: $('val-temp-thresh'),
        tempThreshSlider: $('slider-temp-thresh'),
        lightThreshVal: $('val-light-thresh'),
        lightThreshSlider: $('slider-light-thresh'),
        simSpeedSelect: $('select-sim-speed'),

        // Energy & Eco KPIs
        valSmartPower: $('val-smart-power'),
        valNormalPower: $('val-normal-power'),
        valSmartKwh: $('val-smart-kwh'),
        valNormalKwh: $('val-normal-kwh'),
        valSavedKwh: $('val-saved-kwh'),
        valSavingsPct: $('val-savings-pct'),
        valCostSaved: $('val-cost-saved'),
        valSimTime: $('val-sim-time'),

        // Eco Impact
        valCo2Avoided: $('val-co2-avoided'),
        valTreesEq: $('val-trees-eq'),
        valAnnualRoomKwh: $('val-annual-room-kwh'),
        valAnnualCampusCo2: $('val-annual-campus-co2'),

        // Event Log
        logContainer: $('iot-event-log'),

        // EVS Explanation Modal
        evsModal: $('evs-modal'),
        btnCloseModal: $('btn-close-modal'),
        btnCloseModalFooter: $('btn-close-modal-footer')
      };
    }

    initCharts() {
      if (typeof Chart === 'undefined') return;

      // 1. Live Energy Timeline (Smart vs Normal kWh)
      const ctxLine = document.getElementById('chart-energy-timeline');
      if (ctxLine) {
        this.energyChart = new Chart(ctxLine.getContext('2d'), {
          type: 'line',
          data: {
            labels: ['0m'],
            datasets: [
              {
                label: 'Normal Classroom (kWh)',
                data: [0],
                borderColor: '#ef4444',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                borderWidth: 2,
                borderDash: [5, 4],
                fill: true,
                tension: 0.3,
                pointRadius: 2
              },
              {
                label: 'Smart Eco Classroom (kWh)',
                data: [0],
                borderColor: '#059669',
                backgroundColor: 'rgba(5, 150, 105, 0.16)',
                borderWidth: 2.5,
                fill: true,
                tension: 0.3,
                pointRadius: 2.5
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 250 },
            plugins: {
              legend: {
                position: 'top',
                labels: { boxWidth: 12, font: { family: 'Inter', size: 11 } }
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                title: { display: true, text: 'kWh', font: { size: 11 } },
                grid: { color: '#eaf5ef' }
              },
              x: {
                grid: { display: false }
              }
            }
          }
        });
      }

      // 2. Instantaneous Power Comparison Bar Chart (Watts)
      const ctxBar = document.getElementById('chart-power-compare');
      if (ctxBar) {
        this.compareChart = new Chart(ctxBar.getContext('2d'), {
          type: 'bar',
          data: {
            labels: ['Normal Classroom', 'Smart Eco Classroom', 'Power Saved Now'],
            datasets: [
              {
                label: 'Power (Watts)',
                data: [230, 0, 230],
                backgroundColor: ['#f87171', '#059669', '#34d399'],
                borderRadius: 8,
                barThickness: 36
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 250 },
            plugins: {
              legend: { display: false }
            },
            scales: {
              y: {
                beginAtZero: true,
                max: 260,
                title: { display: true, text: 'Watts (W)', font: { size: 11 } },
                grid: { color: '#eaf5ef' }
              },
              x: {
                grid: { display: false },
                ticks: { font: { family: 'Inter', size: 11 } }
              }
            }
          }
        });
      }
    }

    bindEvents() {
      const e = this.el;

      // Student entry / exit
      e.btnAdd1.addEventListener('click', () => this.sim.addStudent(1));
      e.btnRemove1.addEventListener('click', () => this.sim.removeStudent(1));
      e.btnAdd5.addEventListener('click', () => this.sim.addStudent(5));
      e.btnClearAll.addEventListener('click', () => this.sim.emptyClassroom());

      // Environmental sliders
      e.tempSlider.addEventListener('input', (ev) => this.sim.setTemperature(ev.target.value));
      e.sunSlider.addEventListener('input', (ev) => this.sim.setSunlight(ev.target.value));
      e.toggleDrift.addEventListener('click', () => this.sim.setDynamicDrift(!this.sim.state.dynamicDrift));

      // Teacher control panel
      e.btnModeAuto.addEventListener('click', () => this.sim.setMode('AUTO'));
      e.btnModeManual.addEventListener('click', () => this.sim.setMode('MANUAL'));
      e.switchManualLights.addEventListener('click', () => this.sim.toggleManualLights());
      e.switchManualFans.addEventListener('click', () => this.sim.toggleManualFans());

      e.tempThreshSlider.addEventListener('input', (ev) => this.sim.setTempThreshold(ev.target.value));
      e.lightThreshSlider.addEventListener('input', (ev) => this.sim.setLightThreshold(ev.target.value));
      e.simSpeedSelect.addEventListener('change', (ev) => this.sim.setSimSpeed(ev.target.value));

      // Demo & Reset
      e.btnStartDemo.addEventListener('click', () => this.sim.startDemo());
      e.btnStopDemo.addEventListener('click', () => this.sim.stopDemo());
      e.btnResetAll.addEventListener('click', () => this.sim.resetState());

      // Camera Presets
      e.camButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = btn.getAttribute('data-cam-preset');
          this.classroom3d.setCameraPreset(preset);
          e.camButtons.forEach((b) => {
            b.classList.remove('bg-emerald-600', 'text-white');
            b.classList.add('bg-white/90', 'text-emerald-900');
          });
          btn.classList.remove('bg-white/90', 'text-emerald-900');
          btn.classList.add('bg-emerald-600', 'text-white');
        });
      });

      // EVS Guide Modal
      const openModal = () => e.evsModal.classList.remove('hidden');
      const closeModal = () => e.evsModal.classList.add('hidden');
      e.btnEvsGuide.addEventListener('click', openModal);
      e.btnCloseModal.addEventListener('click', closeModal);
      e.btnCloseModalFooter.addEventListener('click', closeModal);
      e.evsModal.addEventListener('click', (ev) => {
        if (ev.target === e.evsModal) closeModal();
      });
    }

    render() {
      const s = this.sim.state;
      const e = this.el;

      // 1. Demo Banner
      if (s.demoRunning) {
        e.demoBanner.classList.remove('hidden');
        e.demoTitle.textContent = s.demoTitle;
        e.demoDesc.textContent = s.demoDescription;
        const pct = Math.round((s.demoStep / s.demoTotalSteps) * 100);
        e.demoProgressBar.style.width = `${pct}%`;
        e.btnStartDemo.classList.add('hidden');
        e.btnStopDemo.classList.remove('hidden');
      } else {
        e.demoBanner.classList.add('hidden');
        e.btnStartDemo.classList.remove('hidden');
        e.btnStopDemo.classList.add('hidden');
      }

      // 2. Occupancy & PIR Sensor
      e.studentCountVal.textContent = `${s.students} / ${s.maxCapacity}`;
      e.occupancyBar.style.width = `${(s.students / s.maxCapacity) * 100}%`;
      e.pirLastTrigger.textContent = s.pirLastTrigger;
      if (s.pirMotionDetected) {
        e.pirStatusDot.className = 'w-3 h-3 rounded-full bg-emerald-500 pir-active-dot';
        e.pirStatusText.textContent = 'MOTION DETECTED';
        e.pirStatusText.className = 'text-xs font-bold tracking-wide text-emerald-700';
      } else if (s.students > 0) {
        e.pirStatusDot.className = 'w-3 h-3 rounded-full bg-emerald-400';
        e.pirStatusText.textContent = 'OCCUPIED (MONITORING)';
        e.pirStatusText.className = 'text-xs font-semibold tracking-wide text-emerald-700';
      } else {
        e.pirStatusDot.className = 'w-3 h-3 rounded-full bg-slate-300';
        e.pirStatusText.textContent = 'IDLE — NO PRESENCE';
        e.pirStatusText.className = 'text-xs font-semibold tracking-wide text-slate-500';
      }

      // 3. Lights Card
      e.lightStatusBadge.textContent = s.lightsOn ? 'ON' : 'OFF';
      e.lightStatusBadge.className = s.lightsOn
        ? 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300'
        : 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200';
      e.lightReasonText.textContent = s.lightReason;
      e.lightWattsText.textContent = s.lightsOn ? `${global.ECO_CONSTANTS.LIGHT_WATTS} W` : '0 W';
      if (s.lightsOn) {
        e.lightIconWrap.classList.add('bg-amber-100', 'text-amber-600', 'light-glow-active');
        e.lightIconWrap.classList.remove('bg-slate-100', 'text-slate-400');
      } else {
        e.lightIconWrap.classList.remove('bg-amber-100', 'text-amber-600', 'light-glow-active');
        e.lightIconWrap.classList.add('bg-slate-100', 'text-slate-400');
      }

      // 4. Fans Card
      e.fanStatusBadge.textContent = s.fansOn ? 'ON' : 'OFF';
      e.fanStatusBadge.className = s.fansOn
        ? 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300'
        : 'px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200';
      e.fanReasonText.textContent = s.fanReason;
      e.fanWattsText.textContent = s.fansOn ? `${global.ECO_CONSTANTS.FAN_WATTS} W` : '0 W';
      if (s.fansOn) {
        e.fanIconEl.classList.add('fan-icon-spinning', 'text-emerald-600');
        e.fanIconEl.classList.remove('text-slate-400');
      } else {
        e.fanIconEl.classList.remove('fan-icon-spinning', 'text-emerald-600');
        e.fanIconEl.classList.add('text-slate-400');
      }

      // 5. Environmental Sliders & Readouts
      e.tempVal.textContent = `${s.temperature.toFixed(1)} °C`;
      e.tempSlider.value = s.temperature;
      e.sunVal.textContent = `${s.sunlightLux} Lux`;
      e.sunPercent.textContent = `${Math.round((s.sunlightLux / 1000) * 100)}%`;
      e.sunSlider.value = s.sunlightLux;
      e.toggleDrift.classList.toggle('checked', s.dynamicDrift);

      // 6. Teacher Control Panel
      const isAuto = s.mode === 'AUTO';
      e.btnModeAuto.className = isAuto
        ? 'flex-1 py-2 text-xs font-bold rounded-lg bg-emerald-600 text-white shadow-sm transition'
        : 'flex-1 py-2 text-xs font-semibold rounded-lg text-emerald-800 hover:bg-emerald-100 transition';
      e.btnModeManual.className = !isAuto
        ? 'flex-1 py-2 text-xs font-bold rounded-lg bg-amber-500 text-white shadow-sm transition'
        : 'flex-1 py-2 text-xs font-semibold rounded-lg text-emerald-800 hover:bg-emerald-100 transition';
      e.modeBadge.textContent = isAuto ? 'AUTO ECO MODE' : 'MANUAL OVERRIDE';
      e.modeBadge.className = isAuto
        ? 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800'
        : 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800';

      e.switchManualLights.classList.toggle('checked', s.lightsOn);
      e.switchManualFans.classList.toggle('checked', s.fansOn);
      e.tempThreshVal.textContent = `${s.tempThreshold.toFixed(1)} °C`;
      e.tempThreshSlider.value = s.tempThreshold;
      e.lightThreshVal.textContent = `${s.lightThreshold} Lux`;
      e.lightThreshSlider.value = s.lightThreshold;
      e.simSpeedSelect.value = String(s.simSpeed);

      // 7. Energy & Eco Metrics
      e.valSmartPower.textContent = `${s.smartPowerW} W`;
      e.valNormalPower.textContent = `${s.normalPowerW} W`;
      e.valSmartKwh.textContent = `${s.smartEnergyKwh.toFixed(3)} kWh`;
      e.valNormalKwh.textContent = `${s.normalEnergyKwh.toFixed(3)} kWh`;
      e.valSavedKwh.textContent = `${s.savedEnergyKwh.toFixed(3)} kWh`;
      e.valSavingsPct.textContent = `${s.savingsPercent.toFixed(1)}%`;
      e.valCostSaved.textContent = `₹${s.costSavedInr.toFixed(2)}`;

      const totalMins = Math.floor(s.elapsedSimHours * 60);
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      e.valSimTime.textContent = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

      // Eco Impact
      const co2Grams = s.co2AvoidedKg * 1000;
      e.valCo2Avoided.textContent =
        s.co2AvoidedKg >= 1 ? `${s.co2AvoidedKg.toFixed(2)} kg` : `${co2Grams.toFixed(0)} g`;

      // Projected annual savings assuming 8 hrs/day * 220 college days/yr = 1760 hrs/yr
      // Use observed savings ratio (or 55% baseline if just started)
      const effectiveRatio = s.elapsedSimHours > 0.05 ? s.savingsPercent / 100 : 0.55;
      const annualRoomKwh = (global.ECO_CONSTANTS.TOTAL_WATTS / 1000) * 1760 * effectiveRatio;
      const annualCampusCo2 = annualRoomKwh * 30 * global.ECO_CONSTANTS.CO2_PER_KWH; // 30 classrooms
      const treesEq = annualCampusCo2 / global.ECO_CONSTANTS.TREE_CO2_PER_YEAR;

      e.valAnnualRoomKwh.textContent = `${Math.round(annualRoomKwh)} kWh/yr`;
      e.valAnnualCampusCo2.textContent = `${Math.round(annualCampusCo2).toLocaleString()} kg/yr`;
      e.valTreesEq.textContent = `${Math.max(1, Math.round(treesEq))} Trees`;

      // 8. Update Charts
      if (this.energyChart) {
        this.energyChart.data.labels = s.historyLabels;
        this.energyChart.data.datasets[0].data = s.historyNormalKwh;
        this.energyChart.data.datasets[1].data = s.historySmartKwh;
        this.energyChart.update('none');
      }
      if (this.compareChart) {
        const savedNowW = Math.max(0, s.normalPowerW - s.smartPowerW);
        this.compareChart.data.datasets[0].data = [s.normalPowerW, s.smartPowerW, savedNowW];
        this.compareChart.update('none');
      }

      // 9. Update IoT Event Log
      const badgeStyles = {
        pir: 'bg-sky-100 text-sky-800',
        eco: 'bg-emerald-100 text-emerald-800',
        warn: 'bg-amber-100 text-amber-800',
        config: 'bg-indigo-100 text-indigo-800',
        info: 'bg-slate-100 text-slate-700'
      };
      e.logContainer.innerHTML = s.logs
        .slice(0, 12)
        .map((item) => {
          const cls = badgeStyles[item.type] || badgeStyles.info;
          return `<div class="flex items-start gap-2 text-xs py-1.5 border-b border-emerald-50 last:border-0">
            <span class="font-mono text-[10px] px-1.5 py-0.5 rounded ${cls} shrink-0">${item.time}</span>
            <span class="text-slate-700 leading-snug">${item.message}</span>
          </div>`;
        })
        .join('');
    }
  }

  global.ClassroomDashboard = ClassroomDashboard;
})(window);
