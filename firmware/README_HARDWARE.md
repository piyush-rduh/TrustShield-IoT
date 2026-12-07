# TrustShield IoT — Hardware Wiring & Firmware Setup Guide

This guide details the physical hardware integration for the **TrustShield IoT** monitoring and cybersecurity system with an ESP32-WROOM-32.

---

## 1. Physical Pinout & Wiring Table

| Peripheral / Sensor | Protocol | ESP32 Pin | Notes |
|---|---|---|---|
| **DHT22 #1 (Data)** | One-Wire | **GPIO 4** | Requires 4.7kΩ pull-up to 3.3V |
| **DHT22 #2 (Data)** | One-Wire | **GPIO 16** | Peer redundancy; 4.7kΩ pull-up to 3.3V |
| **BMP280 (SDA)** | I2C | **GPIO 21** | Shared I2C Bus |
| **BMP280 (SCL)** | I2C | **GPIO 22** | Default I2C Address `0x76` or `0x77` |
| **INA219 (SDA)** | I2C | **GPIO 21** | Shared I2C Bus, Addr `0x40` |
| **INA219 (SCL)** | I2C | **GPIO 22** | Bus voltage sense up to 26V DC |
| **MPU6050 (SDA)** | I2C | **GPIO 21** | Shared I2C Bus, Addr `0x68` |
| **MPU6050 (SCL)** | I2C | **GPIO 22** | 3-axis accel + gyro + vibration RMS |
| **SH1106 OLED (SDA)**| I2C | **GPIO 21** | 1.3" 128x64 display, Addr `0x3C` |
| **SH1106 OLED (SCL)**| I2C | **GPIO 22** | Real-time diagnostic readout |
| **Green LED** | Digital Out | **GPIO 18** | Trust State = NORMAL (330Ω resistor) |
| **Yellow LED** | Digital Out | **GPIO 19** | Trust State = SUSPECT / WARNING (330Ω) |
| **Red LED** | Digital Out | **GPIO 23** | Trust State = UNTRUSTED / ALARM (330Ω) |
| **Piezo Buzzer** | PWM / Tone | **GPIO 5** | Audible acoustic alerts |
| **L293D (ENA)** | PWM Out | **GPIO 27** | Motor Speed Enable |
| **L293D (IN1)** | Digital Out | **GPIO 25** | Motor Direction A |
| **L293D (IN2)** | Digital Out | **GPIO 26** | Motor Direction B |

---

## 2. Arduino IDE Setup & Required Libraries

Install the following standard libraries via the **Arduino Library Manager** (`Ctrl+Shift+I`):
1. **DHT sensor library** by *Adafruit* (plus *Adafruit Unified Sensor*)
2. **Adafruit BMP280 Library** by *Adafruit*
3. **Adafruit INA219** by *Adafruit*
4. **Adafruit MPU6050** by *Adafruit*
5. **U8g2** by *oliver* (for SH1106 128x64 OLED)

*Note: `mbedtls/md.h` (used for cryptographic HMAC-SHA256) is bundled natively within the ESP32 Arduino Core.*

---

## 3. GA12-N20 Motor Safety Interlock

> [!CAUTION]
> **Safety Interlock Notice**:
> The GA12-N20 12V motor must **never** be energized directly from the ESP32 3.3V or 5V rail.
> 1. Power the motor through an external **12V DC power supply**.
> 2. Connect the **GND** of the 12V power supply to the **GND** of the ESP32 (common ground).
> 3. Verify flyback suppression diodes are present on the L293D motor outputs.
> 4. Motor control remains locked in firmware and backend by default until the operator verifies wiring and enters `SAFETY_OVERRIDE_ARMED` in the dashboard.

---

## 4. Connecting ESP32 to Backend

1. In `firmware/esp32_trustshield/esp32_trustshield.ino`:
   - Set `WIFI_SSID` and `WIFI_PASSWORD`.
   - Update `BACKEND_URL` to your computer's local IP, e.g.:
     `const char* BACKEND_URL = "http://192.168.1.50:3001/api/telemetry";`
2. Select Board: **ESP32 Dev Module** in Arduino IDE.
3. Flash and open Serial Monitor at **115200 baud**.
4. The dashboard will automatically switch status to **ONLINE (Real Hardware)** once telemetry packets arrive.
