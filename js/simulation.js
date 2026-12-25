/* ============================================================================
   SMART ECO-FRIENDLY CLASSROOM — IoT SIMULATION & AUTOMATION ENGINE
   Simulates PIR Motion Sensor, LDR Light Sensor, DHT11 Temp Sensor,
   Automatic/Manual Relay Control, Energy Metering, CO2 Impact, and Demo Mode.
   ============================================================================ */

(function (global) {
  'use strict';

  const CONSTANTS = {
    MAX_CAPACITY: 12,
    LIGHT_WATTS: 80,      // 4 x 20W LED Tube Lights
    FAN_WATTS: 150,       // 2 x 75W Ceiling Fans
    TOTAL_WATTS: 230,     // Normal classroom continuous load
    CO2_PER_KWH: 0.82,    // kg CO2 per kWh (India CEA grid emission factor)
    TARIFF_INR: 8.0,      // ₹8.00 per kWh institutional electricity rate
    TREE_CO2_PER_YEAR: 21 // ~21 kg CO2 absorbed by one mature tree per year
  };

  class SmartClassroomSimulation {
    constructor() {
      this.listeners = [];
      this.demoTimer = null;
      this.demoStepIndex = -1;
      this.pirResetTimeout = null;
      this.resetState();
    }

    resetState() {
      this.stopDemo();
      this.state = {
        // Occupancy & PIR
        students: 0,
        maxCapacity: CONSTANTS.MAX_CAPACITY,
        pirMotionDetected: false,
        pirLastTrigger: 'Standby',

        // Environment Sensors
        temperature: 25.0,      // °C (DHT11)
        sunlightLux: 300,       // Lux (0 - 1000, LDR sensor)
        dynamicDrift: true,     // Subtle realistic sensor fluctuations

        // Control Panel & Thresholds
        mode: 'AUTO',           // 'AUTO' | 'MANUAL'
        tempThreshold: 26.0,    // °C
        lightThreshold: 500,    // Lux
        manualLightsOn: false,
        manualFansOn: false,

        // Actual Appliance States
        lightsOn: false,
        fansOn: false,
        lightReason: 'Room Empty',
        fanReason: 'Room Empty',

        // Energy Metering (Simulated Time)
        simSpeed: 60,           // 1 real second = 60 simulated seconds (1 min) by default so kWh visibly updates in demos
        elapsedSimHours: 0,
        smartPowerW: 0,
        normalPowerW: CONSTANTS.TOTAL_WATTS,
        smartEnergyKwh: 0,
        normalEnergyKwh: 0,
        savedEnergyKwh: 0,
        savingsPercent: 0,
        co2AvoidedKg: 0,
        costSavedInr: 0,

        // Chart History (ring buffer up to 24 samples)
        historyLabels: ['0m'],
        historySmartKwh: [0],
        historyNormalKwh: [0],
        historySavedKwh: [0],
        tickCounter: 0,

        // Demo Mode
        demoRunning: false,
        demoStep: 0,
        demoTotalSteps: 6,
        demoTitle: '',
        demoDescription: '',

        // Event Logs
        logs: []
      };

      this.addLog('System initialized in AUTOMATIC eco-saving mode.', 'info');
      this.evaluateAutomation();
      this.emit('reset', this.state);
    }

    subscribe(fn) {
      this.listeners.push(fn);
    }

    emit(eventType, payload) {
      for (const fn of this.listeners) {
        try {
          fn(eventType, this.state, payload);
        } catch (err) {
          console.error('Simulation listener error:', err);
        }
      }
    }

    addLog(message, type = 'info') {
      const now = new Date();
      const timeStr = now.toTimeString().slice(0, 8);
      this.state.logs.unshift({ time: timeStr, message, type });
      if (this.state.logs.length > 30) {
        this.state.logs.pop();
      }
    }

    triggerPIR(label) {
      this.state.pirMotionDetected = true;
      this.state.pirLastTrigger = label;
      if (this.pirResetTimeout) clearTimeout(this.pirResetTimeout);
      this.pirResetTimeout = setTimeout(() => {
        this.state.pirMotionDetected = false;
        this.emit('update');
      }, 2200);
    }

    // ---- Student Entry & Exit ----
    addStudent(count = 1) {
      const added = Math.min(count, this.state.maxCapacity - this.state.students);
      if (added <= 0) {
        this.addLog('Classroom is at full capacity (12 students).', 'warn');
        this.emit('update');
        return 0;
      }
      this.state.students += added;
      this.triggerPIR(`Entry detected (+${added})`);
      this.addLog(
        `PIR Sensor: ${added === 1 ? '1 student entered' : added + ' students entered'}. Occupancy: ${this.state.students}/${this.state.maxCapacity}.`,
        'pir'
      );
      this.evaluateAutomation();
      this.emit('student_enter', { count: added });
      return added;
    }

    removeStudent(count = 1) {
      const removed = Math.min(count, this.state.students);
      if (removed <= 0) return 0;
      this.state.students -= removed;
      this.triggerPIR(`Exit detected (-${removed})`);
      this.addLog(
        `PIR Sensor: ${removed === 1 ? '1 student left' : removed + ' students left'}. Occupancy: ${this.state.students}/${this.state.maxCapacity}.`,
        'pir'
      );
      this.evaluateAutomation();
      this.emit('student_exit', { count: removed });
      return removed;
    }

    emptyClassroom() {
      if (this.state.students === 0) return;
      const prev = this.state.students;
      this.state.students = 0;
      this.triggerPIR(`All ${prev} students exited`);
      this.addLog(`PIR Sensor: Classroom vacated (${prev} students exited). Auto-shutdown check triggered.`, 'pir');
      this.evaluateAutomation();
      this.emit('student_exit', { count: prev, all: true });
    }

    // ---- Sensor & Threshold Controls ----
    setTemperature(val) {
      const clamped = Math.max(18, Math.min(42, Number(val)));
      this.state.temperature = Math.round(clamped * 10) / 10;
      this.evaluateAutomation();
      this.emit('update');
    }

    setSunlight(val) {
      const clamped = Math.max(0, Math.min(1000, Math.round(Number(val))));
      this.state.sunlightLux = clamped;
      this.evaluateAutomation();
      this.emit('update');
    }

    setTempThreshold(val) {
      this.state.tempThreshold = Math.round(Number(val) * 10) / 10;
      this.addLog(`Teacher Panel: Fan temperature threshold set to ${this.state.tempThreshold.toFixed(1)}°C.`, 'config');
      this.evaluateAutomation();
      this.emit('update');
    }

    setLightThreshold(val) {
      this.state.lightThreshold = Math.round(Number(val));
      this.addLog(`Teacher Panel: Light sensor threshold set to ${this.state.lightThreshold} Lux.`, 'config');
      this.evaluateAutomation();
      this.emit('update');
    }

    setMode(mode) {
      if (mode !== 'AUTO' && mode !== 'MANUAL') return;
      this.state.mode = mode;
      if (mode === 'MANUAL') {
        this.state.manualLightsOn = this.state.lightsOn;
        this.state.manualFansOn = this.state.fansOn;
        this.addLog('Switched to MANUAL Teacher Override mode.', 'warn');
      } else {
        this.addLog('Switched to AUTOMATIC Smart Sensor mode.', 'eco');
      }
      this.evaluateAutomation();
      this.emit('update');
    }

    toggleManualLights(forceVal) {
      if (this.state.mode !== 'MANUAL') {
        this.state.mode = 'MANUAL';
        this.state.manualFansOn = this.state.fansOn;
        this.addLog('Auto-switched to MANUAL mode for teacher light override.', 'warn');
      }
      this.state.manualLightsOn = typeof forceVal === 'boolean' ? forceVal : !this.state.manualLightsOn;
      this.addLog(`Manual Control: Lights turned ${this.state.manualLightsOn ? 'ON' : 'OFF'}.`, 'config');
      this.evaluateAutomation();
      this.emit('update');
    }

    toggleManualFans(forceVal) {
      if (this.state.mode !== 'MANUAL') {
        this.state.mode = 'MANUAL';
        this.state.manualLightsOn = this.state.lightsOn;
        this.addLog('Auto-switched to MANUAL mode for teacher fan override.', 'warn');
      }
      this.state.manualFansOn = typeof forceVal === 'boolean' ? forceVal : !this.state.manualFansOn;
      this.addLog(`Manual Control: Fans turned ${this.state.manualFansOn ? 'ON' : 'OFF'}.`, 'config');
      this.evaluateAutomation();
      this.emit('update');
    }

    setDynamicDrift(enabled) {
      this.state.dynamicDrift = !!enabled;
      this.emit('update');
    }

    setSimSpeed(multiplier) {
      this.state.simSpeed = Number(multiplier) || 60;
      this.emit('update');
    }

    // ---- Core IoT Automation Logic ----
    evaluateAutomation() {
      const prevLights = this.state.lightsOn;
      const prevFans = this.state.fansOn;

      if (this.state.mode === 'AUTO') {
        if (this.state.students === 0) {
          this.state.lightsOn = false;
          this.state.fansOn = false;
          this.state.lightReason = 'OFF — Classroom Empty';
          this.state.fanReason = 'OFF — Classroom Empty';
        } else {
          // Automatic Light Control
          if (this.state.sunlightLux < this.state.lightThreshold) {
            this.state.lightsOn = true;
            this.state.lightReason = `ON — Low Sunlight (< ${this.state.lightThreshold} Lux)`;
          } else {
            this.state.lightsOn = false;
            this.state.lightReason = `OFF — Sufficient Daylight (≥ ${this.state.lightThreshold} Lux)`;
          }

          // Automatic Fan Control
          if (this.state.temperature > this.state.tempThreshold) {
            this.state.fansOn = true;
            this.state.fanReason = `ON — Warm (> ${this.state.tempThreshold.toFixed(1)}°C)`;
          } else {
            this.state.fansOn = false;
            this.state.fanReason = `OFF — Cool Temp (≤ ${this.state.tempThreshold.toFixed(1)}°C)`;
          }
        }
      } else {
        // Manual Teacher Override
        this.state.lightsOn = this.state.manualLightsOn;
        this.state.fansOn = this.state.manualFansOn;
        this.state.lightReason = this.state.lightsOn ? 'ON — Manual Override' : 'OFF — Manual Override';
        this.state.fanReason = this.state.fansOn ? 'ON — Manual Override' : 'OFF — Manual Override';
      }

      // Log state transitions
      if (prevLights !== this.state.lightsOn) {
        this.addLog(
          `Relay [Lights]: Switched ${this.state.lightsOn ? 'ON' : 'OFF'} (${this.state.lightReason}).`,
          this.state.lightsOn ? 'warn' : 'eco'
        );
      }
      if (prevFans !== this.state.fansOn) {
        this.addLog(
          `Relay [Fans]: Switched ${this.state.fansOn ? 'ON' : 'OFF'} (${this.state.fanReason}).`,
          this.state.fansOn ? 'warn' : 'eco'
        );
      }

      // Compute instantaneous power draw (Watts)
      this.state.smartPowerW =
        (this.state.lightsOn ? CONSTANTS.LIGHT_WATTS : 0) +
        (this.state.fansOn ? CONSTANTS.FAN_WATTS : 0);
      this.state.normalPowerW = CONSTANTS.TOTAL_WATTS;
    }

    // ---- Periodic 1-second Simulation Tick ----
    tick(dtSeconds = 1) {
      // Subtle dynamic sensor drift when enabled and not in middle of a demo ramp
      if (this.state.dynamicDrift && !this.state.demoRunning) {
        const tempJitter = (Math.random() - 0.5) * 0.25;
        const luxJitter = Math.round((Math.random() - 0.5) * 14);
        this.state.temperature = Math.max(18, Math.min(42, Math.round((this.state.temperature + tempJitter) * 10) / 10));
        this.state.sunlightLux = Math.max(0, Math.min(1000, this.state.sunlightLux + luxJitter));
        this.evaluateAutomation();
      }

      // Energy integration (kWh = kW * hours)
      const simHours = (dtSeconds * this.state.simSpeed) / 3600;
      this.state.elapsedSimHours += simHours;

      const smartKw = this.state.smartPowerW / 1000;
      const normalKw = this.state.normalPowerW / 1000;

      this.state.smartEnergyKwh += smartKw * simHours;
      this.state.normalEnergyKwh += normalKw * simHours;
      this.state.savedEnergyKwh = Math.max(0, this.state.normalEnergyKwh - this.state.smartEnergyKwh);

      this.state.savingsPercent =
        this.state.normalEnergyKwh > 0
          ? (this.state.savedEnergyKwh / this.state.normalEnergyKwh) * 100
          : 0;

      this.state.co2AvoidedKg = this.state.savedEnergyKwh * CONSTANTS.CO2_PER_KWH;
      this.state.costSavedInr = this.state.savedEnergyKwh * CONSTANTS.TARIFF_INR;

      // Record chart data point every 2 ticks
      this.state.tickCounter += 1;
      if (this.state.tickCounter % 2 === 0) {
        const mins = Math.round(this.state.elapsedSimHours * 60);
        const label = mins >= 60 ? `${(mins / 60).toFixed(1)}h` : `${mins}m`;
        this.state.historyLabels.push(label);
        this.state.historySmartKwh.push(Number(this.state.smartEnergyKwh.toFixed(4)));
        this.state.historyNormalKwh.push(Number(this.state.normalEnergyKwh.toFixed(4)));
        this.state.historySavedKwh.push(Number(this.state.savedEnergyKwh.toFixed(4)));

        if (this.state.historyLabels.length > 20) {
          this.state.historyLabels.shift();
          this.state.historySmartKwh.shift();
          this.state.historyNormalKwh.shift();
          this.state.historySavedKwh.shift();
        }
      }

      this.emit('tick');
    }

    // ---- Dedicated 6-Step Demonstration Mode ----
    startDemo() {
      this.stopDemo();
      this.resetState();
      this.state.demoRunning = true;
      this.state.dynamicDrift = false;
      this.state.simSpeed = 120; // Fast-forward 1s = 2 sim mins so savings grow clearly during demo
      this.state.mode = 'AUTO';
      this.state.tempThreshold = 26.0;
      this.state.lightThreshold = 500;

      const steps = [
        {
          duration: 3800,
          title: 'Step 1 of 6: Empty Classroom Baseline',
          desc: 'Classroom starts empty (0 students), 24°C, dim sunlight (240 Lux). Smart system keeps all lights & fans OFF (0 W), while a normal classroom wastes 230 W.',
          action: () => {
            this.state.temperature = 24.0;
            this.state.sunlightLux = 240;
            this.evaluateAutomation();
          }
        },
        {
          duration: 5800,
          title: 'Step 2 of 6: 5 Students Enter (PIR Triggered)',
          desc: '5 students walk into the classroom. The PIR motion sensor detects presence. Because natural sunlight is low (240 Lux < 500 Lux), LED lights turn ON automatically!',
          action: () => {
            // Stagger 5 students entering visually
            for (let i = 0; i < 5; i++) {
              setTimeout(() => {
                if (this.state.demoRunning) this.addStudent(1);
              }, i * 650);
            }
          }
        },
        {
          duration: 5200,
          title: 'Step 3 of 6: Temperature Rises → Auto Fan Control',
          desc: 'Room temperature rises from 24°C to 31.5°C. Crossing the 26°C threshold automatically powers ON both ceiling fans to maintain student comfort.',
          action: () => {
            this.animateValue(24.0, 31.5, 3200, (v) => this.setTemperature(v));
          }
        },
        {
          duration: 5200,
          title: 'Step 4 of 6: Sunlight Increases → Auto Light Saving',
          desc: 'Morning sun brightens the windows from 240 Lux to 840 Lux. Crossing the 500 Lux threshold automatically switches OFF the classroom lights to harvest free daylight!',
          action: () => {
            this.animateValue(240, 840, 3200, (v) => this.setSunlight(v));
          }
        },
        {
          duration: 5500,
          title: 'Step 5 of 6: All Students Leave → Auto Shutdown',
          desc: 'Class ends and all 5 students exit. Occupancy drops to 0, PIR returns to standby, and the system automatically switches OFF all electrical appliances.',
          action: () => {
            this.emptyClassroom();
          }
        },
        {
          duration: 6000,
          title: 'Step 6 of 6: Energy Savings & Eco Impact Summary',
          desc: 'Demo complete! Notice the energy saved compared to a normal classroom, along with avoided CO₂ emissions. Try manual overrides or sliders to explore further.',
          action: () => {
            this.addLog(
              `Demo Summary: Saved ${this.state.savedEnergyKwh.toFixed(3)} kWh (${this.state.savingsPercent.toFixed(0)}%) and avoided ${(this.state.co2AvoidedKg * 1000).toFixed(0)}g CO₂!`,
              'eco'
            );
          }
        }
      ];

      const runStep = (idx) => {
        if (!this.state.demoRunning) return;
        if (idx >= steps.length) {
          this.state.demoRunning = false;
          this.state.dynamicDrift = true;
          this.emit('demo_complete');
          return;
        }

        const step = steps[idx];
        this.state.demoStep = idx + 1;
        this.state.demoTitle = step.title;
        this.state.demoDescription = step.desc;
        this.addLog(`DEMO — ${step.title}`, 'eco');
        step.action();
        this.emit('demo_step');

        this.demoTimer = setTimeout(() => runStep(idx + 1), step.duration);
      };

      runStep(0);
    }

    animateValue(from, to, durationMs, setter) {
      const steps = 20;
      const interval = durationMs / steps;
      let current = 0;
      const timer = setInterval(() => {
        if (!this.state.demoRunning) {
          clearInterval(timer);
          return;
        }
        current += 1;
        const progress = current / steps;
        const val = from + (to - from) * progress;
        setter(val);
        if (current >= steps) clearInterval(timer);
      }, interval);
    }

    stopDemo() {
      if (this.demoTimer) {
        clearTimeout(this.demoTimer);
        this.demoTimer = null;
      }
      if (this.state && this.state.demoRunning) {
        this.state.demoRunning = false;
        this.addLog('Demonstration mode stopped.', 'info');
        this.emit('update');
      }
    }
  }

  global.ECO_CONSTANTS = CONSTANTS;
  global.SmartClassroomSimulation = SmartClassroomSimulation;
})(window);
