# TrustShield IoT — Sensor Trust, Equipment Monitoring & Cybersecurity System

TrustShield IoT is an industrial-grade IoT telemetry platform designed for multi-sensor trust scoring, adaptive baseline modeling, electro-mechanical equipment correlation, and cryptographic telemetry integrity verification.

---

## 1. System Architecture

```
[ ESP32 Hardware Bench ]
  ├── DHT22 #1 (GPIO 4) & DHT22 #2 (GPIO 16)
  ├── BMP280 (I2C: 0x76/0x77)
  ├── INA219 (I2C: 0x40)
  ├── MPU6050 (I2C: 0x68)
  ├── SH1106 OLED (I2C: 0x3C)
  ├── Status LEDs (18, 19, 23) & Buzzer (5)
  └── GA12-N20 12V Motor via L293D (25, 26, 27)
          │
          │  Authenticated HTTP POST & WebSockets
          │  HMAC-SHA256 Signature + Monotonic Sequence Check
          ▼
[ TrustShield Backend API & Intelligence Engine (Port 3001) ]
  ├── SQLite Database (`backend/trustshield.db`) [WAL Mode]
  ├── Cybersecurity Engine: Anti-Replay + HMAC-SHA256 Verification
  ├── Adaptive Baseline Learner: Rolling EWMA (α=0.05) & 3-Sigma Bounds
  ├── Cross-Sensor Consistency Matrix: Peer Temp/Humidity Check
  ├── SensorTrust Engine: 4-State Machine (NORMAL, SUSPECT, UNTRUSTED, REVALIDATING)
  ├── Explainable Anomaly Detector: Physical vs Cyber Differentiation
  └── Actuator Safety Interlock Guard: GA12-N20 Arming Verification
          │
          │  WebSocket & REST API
          ▼
[ Industrial Dashboard Frontend (Port 5173) ]
  ├── Overview (KPI Cards, Sensor Matrix, Live Trends, Risk Score)
  ├── Live Sensors (High-Density Sparklines, Real-Time Readouts)
  ├── SensorTruth (Confidence Gauges, Explanations, Baseline Envelopes)
  ├── PowerShield (Current vs Vibration Correlation, Motor Stall Detector)
  ├── Anomaly Detection (Evidence Log, Severity Filters, Ack Workflow)
  ├── Security Events (HMAC Failures, Replay Attacks, Audit Logs)
  ├── Device Health (WiFi RSSI, SRAM Free Heap, Loop Latency, I2C Roster)
  ├── History & Reports (Time-Series Query, 1-Click CSV Export)
  └── Settings & Safety (Thresholds, HMAC Key, Motor Interlock, Test Injector)
```

---

## 2. Quickstart Guide

### Prerequisites
- Node.js v18+ (tested on Node v24)
- Arduino IDE (for physical ESP32 flashing)

### Running the Services

1. **Install Dependencies** (already installed in workspace):
   ```powershell
   npm install
   npm --prefix frontend install
   ```

2. **Start Backend & Database**:
   ```powershell
   npm run backend
   ```
   *Runs Express & WebSocket server on `http://localhost:3001` with SQLite `backend/trustshield.db`.*

3. **Start Industrial Frontend**:
   ```powershell
   npm run frontend
   ```
   *Serves Vite React application at `http://localhost:5173`.*

---

## 3. Physical ESP32 Hardware Setup

The complete Arduino sketch is located at:
[`firmware/esp32_trustshield/esp32_trustshield.ino`](file:///c:/Users/DELL/OneDrive/Desktop/edi%20website%20final/firmware/esp32_trustshield/esp32_trustshield.ino)

Full wiring schematics, library installation instructions, and hardware notes are documented in:
[`firmware/README_HARDWARE.md`](file:///c:/Users/DELL/OneDrive/Desktop/edi%20website%20final/firmware/README_HARDWARE.md)

### Quick Wiring Summary:
- **I2C Bus (SDA = GPIO 21, SCL = GPIO 22)**:
  - BMP280 (`0x76` or `0x77`)
  - INA219 (`0x40`)
  - MPU6050 (`0x68`)
  - SH1106 OLED (`0x3C`)
- **One-Wire**:
  - DHT22 #1: **GPIO 4** (with 4.7kΩ pull-up to 3.3V)
  - DHT22 #2: **GPIO 16** (with 4.7kΩ pull-up to 3.3V)
- **Status Indicators**:
  - Green LED: **GPIO 18** (Normal trust)
  - Yellow LED: **GPIO 19** (Suspect / warning)
  - Red LED: **GPIO 23** (Untrusted / critical alert)
  - Buzzer: **GPIO 5** (Piezo acoustic alert)
- **GA12-N20 12V Motor & L293D**:
  - ENA: **GPIO 27**
  - IN1: **GPIO 25**
  - IN2: **GPIO 26**

---

## 4. Hardware Safety Verification Checklist

> [!CAUTION]
> **Motor Safety Requirement**:
> Motor control is locked by default in both firmware and backend.
> 1. Power the GA12-N20 motor exclusively using an external **12V DC power supply**.
> 2. Ensure common ground between the 12V supply GND and ESP32 GND.
> 3. Verify L293D flyback diodes are present.
> 4. To energize the motor, toggle **Armed Verification** in `Settings & Safety` and provide confirmation code `SAFETY_OVERRIDE_ARMED`.

---

## 5. Core Intelligence & Security Highlights

1. **Sensor Trust States**:
   - `NORMAL`: Consistent with peer sensors and learned baseline.
   - `SUSPECT`: Minor deviation or statistical outlier.
   - `UNTRUSTED`: Physical impossibility or persistent peer contradiction.
   - `REVALIDATING`: Recovering sensor undergoing 5 consecutive clean cycles before promotion.
2. **Explainable Risk Scoring**:
   - Explicitly explains *why* each anomaly was detected without automatically classifying physical wear or sensor drift as cyberattacks.
3. **Electro-Mechanical Coupling**:
   - Cross-analyzes INA219 current draw against MPU6050 vibration RMS to detect motor stall/jam conditions or external structural tampering.
4. **Cybersecurity Anti-Replay & Integrity**:
   - Monotonic 64-bit sequence counters reject duplicate or backwards telemetry.
   - Telemetry packets are cryptographically signed with HMAC-SHA256.
