# Smart Eco-Friendly Classroom – Automatic Energy Saving System

An interactive 3D web application and simulated IoT system built for Environmental Studies (EVS). It demonstrates how automated occupancy detection (PIR sensor), daylight harvesting (LDR light sensor), and temperature-based fan control (DHT11 sensor) eliminate electricity wastage and lower CO₂ emissions in college classrooms.

## Project Folder Structure

```text
smart-eco-classroom/
├── index.html          # Main application entry point & dashboard layout
├── package.json        # Project metadata & local dev script
├── vercel.json         # Vercel static deployment configuration
├── README.md           # Documentation, setup & deployment guide
├── css/
│   └── styles.css      # Green & white eco-theme, animations, sliders, switches
└── js/
    ├── simulation.js   # IoT sensor engine, automation logic, energy/CO2 math, Demo Mode
    ├── classroom3d.js  # Three.js interactive 3D classroom, animated students, lights, fans
    └── dashboard.js    # UI controls, Chart.js graphs, Teacher Control Panel, event logs
```

## Key Features

- **PIR Motion & Occupancy Detection**: Simulates student entry/exit with live student count (`0–12`), motion detection pulses, and animated 3D students walking through the classroom door to desks.
- **Automatic Light Control (LDR Sensor)**: Turns ON 4 LED tube lights (`80 W`) only when students are present **and** natural sunlight is below the configurable Lux threshold; turns OFF automatically in bright daylight or when empty.
- **Automatic Fan Control (DHT11 Sensor)**: Turns ON 2 ceiling fans (`150 W`) only when students are present **and** room temperature exceeds the configurable threshold; turns OFF automatically when cool or empty.
- **Smart Energy Monitoring**: Tracks live Wattage, cumulative kWh consumed vs. a Normal Classroom (appliances left ON), energy saved (kWh, %, and ₹ cost), and real-time Chart.js comparisons.
- **Teacher Control Panel**: Switch between **Automatic** and **Manual** modes, override lights/fans directly, and tune temperature/sunlight thresholds in real time.
- **Eco Impact Dashboard**: Calculates avoided CO₂ emissions (`0.82 kg CO₂/kWh` Indian grid average), tree-absorption equivalents, and annual campus-wide savings (30 classrooms).
- **Automated Demonstration Mode**: One-click guided 6-stage presentation script designed for live college EVS demos.

## Installation & Local Execution

No build tools, bundlers, or paid APIs are required. All 3D textures are generated procedurally and external libraries load via versioned CDNs.

### Option 1: Using Node.js (Recommended)
```bash
cd smart-eco-classroom
npm start
```
Open `http://localhost:3000` in your browser.

### Option 2: Using Python 3
```bash
cd smart-eco-classroom
python3 -m http.server 3000
```
Open `http://localhost:3000` in your browser.

### Option 3: VS Code Live Server
Open the `smart-eco-classroom` folder in VS Code, right-click `index.html`, and select **Open with Live Server**.

## Deploying to Vercel

### Method A: Vercel CLI
```bash
npm install -g vercel
cd smart-eco-classroom
vercel --prod
```

### Method B: GitHub + Vercel Dashboard (Zero CLI)
1. Push the `smart-eco-classroom` folder to a GitHub repository.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Keep **Framework Preset** as `Other` and leave **Build Command** empty.
4. Click **Deploy**. Your live HTTPS URL will be ready in seconds.

## Energy & Eco Impact Formulas

- **Classroom Electrical Load**:
  - 4 × LED Tube Lights = `80 W` (`0.08 kW`)
  - 2 × Ceiling Fans = `150 W` (`0.15 kW`)
  - Total Load = `230 W` (`0.23 kW`)
- **Energy Consumed (kWh)**: `Power (kW) × Time (hours)`
- **Energy Saved (kWh)**: `Normal Classroom kWh − Smart Classroom kWh`
- **CO₂ Avoided (kg)**: `Energy Saved (kWh) × 0.82 kg CO₂/kWh` (Central Electricity Authority of India average grid emission factor)
- **Electricity Cost Saved (₹)**: `Energy Saved (kWh) × ₹8.00/kWh`
