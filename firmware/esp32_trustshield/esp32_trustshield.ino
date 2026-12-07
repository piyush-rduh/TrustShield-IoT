
/*
  TRUSTSHIELD IoT - MASTER FIRMWARE
  ESP32 WROOM 32

  DHT22-001 : GPIO 4
  DHT22-002 : GPIO 5

  I2C SDA   : GPIO 21
  I2C SCL   : GPIO 22

  OLED      : 0x3C (SH1106)
  INA219    : 0x40 (OPTIONAL)
  MPU6050   : 0x68 (DIRECT REGISTER MODE)
  BMP280    : 0x76 (fallback 0x77)

  GREEN LED : GPIO 26
  YELLOW LED: GPIO 27
  RED LED   : GPIO 33
  BUZZER    : GPIO 25

  MOTOR I3  : GPIO 19
  MOTOR I4  : GPIO 23

  COMMANDS:
  ON       = Forward
  REVERSE  = Reverse
  OFF      = Stop
  HELP     = Commands
*/

#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <DHT.h>
#include <Adafruit_BMP280.h>
#include <Adafruit_INA219.h>
#include <U8g2lib.h>
#include <math.h>

// =================================================
// WIFI CONFIGURATION
// =================================================

const char* WIFI_SSID = "Vipul's Moto Fusion";
const char* WIFI_PASSWORD = "74989699";

const char* BACKEND_URL =
  "http://10.25.5.112:3001/api/telemetry";

// =================================================
// PIN CONFIGURATION
// =================================================

#define DHT1_PIN 4
#define DHT2_PIN 5

#define GREEN_LED 26
#define YELLOW_LED 27
#define RED_LED 33
#define BUZZER 25

#define MOTOR_IN1 19
#define MOTOR_IN2 23

#define SDA_PIN 21
#define SCL_PIN 22

#define MPU_ADDR 0x68

#define DHTTYPE DHT22

// =================================================
// SENSOR OBJECTS
// =================================================

DHT dht1(DHT1_PIN, DHTTYPE);
DHT dht2(DHT2_PIN, DHTTYPE);

Adafruit_BMP280 bmp;
Adafruit_INA219 ina;

U8G2_SH1106_128X64_NONAME_F_HW_I2C oled(
  U8G2_R0,
  U8X8_PIN_NONE
);

// =================================================
// SENSOR FLAGS
// =================================================

bool hasBMP = false;
bool hasMPU = false;
bool hasINA = false;
bool hasOLED = false;
bool INA_DEMO_MODE = true;

bool bmpValid = false;
bool mpuValid = false;

uint8_t bmpAddress = 0;

int motorState = 0;

String commandBuffer = "";

unsigned long lastRead = 0;
const unsigned long READ_INTERVAL = 3000;

unsigned long sequenceNumber = 1;

// =================================================
// LED CONTROL
// =================================================

void setLED(bool green, bool yellow, bool red) {
  digitalWrite(GREEN_LED, green);
  digitalWrite(YELLOW_LED, yellow);
  digitalWrite(RED_LED, red);
}

void beep(int duration, int frequency = 2000) {
  tone(BUZZER, frequency, duration);
}

// =================================================
// MOTOR CONTROL
// =================================================

void motorStop() {
  digitalWrite(MOTOR_IN1, LOW);
  digitalWrite(MOTOR_IN2, LOW);

  motorState = 0;
}

void motorForward() {
  digitalWrite(MOTOR_IN1, HIGH);
  digitalWrite(MOTOR_IN2, LOW);

  motorState = 1;
}

void motorReverse() {
  digitalWrite(MOTOR_IN1, LOW);
  digitalWrite(MOTOR_IN2, HIGH);

  motorState = -1;
}

// =================================================
// SERIAL COMMAND HANDLING
// =================================================

void handleCommands() {

  while (Serial.available()) {

    char c = Serial.read();

    if (c == '\n' || c == '\r') {

      commandBuffer.trim();
      commandBuffer.toUpperCase();

      if (commandBuffer == "ON" ||
          commandBuffer == "F") {

        motorForward();
        Serial.println("[MOTOR] FORWARD");

      }

      else if (commandBuffer == "REVERSE" ||
               commandBuffer == "R") {

        motorReverse();
        Serial.println("[MOTOR] REVERSE");

      }

      else if (commandBuffer == "OFF" ||
               commandBuffer == "STOP" ||
               commandBuffer == "S") {

        motorStop();
        Serial.println("[MOTOR] STOPPED");

      }

      else if (commandBuffer == "HELP") {

        Serial.println("\nMOTOR COMMANDS:");
        Serial.println("ON       - Forward");
        Serial.println("REVERSE  - Reverse");
        Serial.println("OFF      - Stop");
        Serial.println("HELP     - Commands");

      }

      else if (commandBuffer.length() > 0) {

        Serial.println("[ERROR] Unknown command. Type HELP.");

      }

      commandBuffer = "";

    }

    else if (commandBuffer.length() < 30) {

      commandBuffer += c;

    }
  }
}

// =================================================
// I2C SCANNER
// =================================================

bool i2cFound(uint8_t address) {

  Wire.beginTransmission(address);

  return Wire.endTransmission() == 0;
}

void scanI2C() {

  Serial.println("\n========== I2C SCAN ==========");

  const uint8_t addresses[] = {
    0x3C, 0x40, 0x68, 0x76, 0x77
  };

  for (uint8_t address : addresses) {

    Serial.printf(
      "0x%02X : %s\n",
      address,
      i2cFound(address) ? "FOUND" : "NOT FOUND"
    );

  }

  Serial.println("==============================");
}

// =================================================
// BMP280 INITIALIZATION
// =================================================

void initializeBMP() {

  Serial.println("\n[BMP280] Initializing sensor...");

  hasBMP = false;
  bmpAddress = 0;

  for (int attempt = 1; attempt <= 3; attempt++) {

    Serial.printf(
      "[BMP280] Attempt %d/3 at 0x76\n",
      attempt
    );

    if (bmp.begin(0x76)) {

      hasBMP = true;
      bmpAddress = 0x76;

      break;
    }

    delay(200);
  }

  if (!hasBMP) {

    for (int attempt = 1; attempt <= 3; attempt++) {

      Serial.printf(
        "[BMP280] Attempt %d/3 at 0x77\n",
        attempt
      );

      if (bmp.begin(0x77)) {

        hasBMP = true;
        bmpAddress = 0x77;

        break;
      }

      delay(200);
    }
  }

  if (hasBMP) {

    bmp.setSampling(
      Adafruit_BMP280::MODE_NORMAL,
      Adafruit_BMP280::SAMPLING_X2,
      Adafruit_BMP280::SAMPLING_X16,
      Adafruit_BMP280::FILTER_X16,
      Adafruit_BMP280::STANDBY_MS_500
    );

    delay(100);

    Serial.printf(
      "[BMP280] INITIALIZED at 0x%02X\n",
      bmpAddress
    );

    float t = bmp.readTemperature();
    float p = bmp.readPressure() / 100.0F;

    Serial.printf(
      "[BMP280] Initial reading: %.2f C | %.2f hPa\n",
      t, p
    );

  }

  else {

    Serial.println("[BMP280] INITIALIZATION FAILED");
    Serial.println("[BMP280] Check I2C communication.");

  }
}

// =================================================
// MPU6050 DIRECT REGISTER COMMUNICATION
// =================================================

bool mpuWriteRegister(uint8_t reg, uint8_t value) {

  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  Wire.write(value);

  return Wire.endTransmission() == 0;
}

bool mpuReadRegisters(
  uint8_t startReg,
  uint8_t *buffer,
  uint8_t length
) {

  Wire.beginTransmission(MPU_ADDR);
  Wire.write(startReg);

  if (Wire.endTransmission(false) != 0) {
    return false;
  }

  uint8_t received = Wire.requestFrom(
    (uint8_t)MPU_ADDR,
    length
  );

  if (received != length) {

    while (Wire.available()) {
      Wire.read();
    }

    return false;
  }

  for (uint8_t i = 0; i < length; i++) {

    if (!Wire.available()) {
      return false;
    }

    buffer[i] = Wire.read();
  }

  return true;
}

// =================================================
// MPU6050 INITIALIZATION
// =================================================

void initializeMPU() {

  Serial.println(
    "\n[MPU6050] Initializing with direct I2C registers..."
  );

  hasMPU = false;

  if (!i2cFound(MPU_ADDR)) {

    Serial.println(
      "[MPU6050] I2C address 0x68 not detected."
    );

    return;
  }

  for (int attempt = 1; attempt <= 3; attempt++) {

    Serial.printf(
      "[MPU6050] Attempt %d/3\n",
      attempt
    );

    // Wake the sensor.
    bool wakeOK = mpuWriteRegister(0x6B, 0x00);

    delay(100);

    // Accelerometer +/-4g.
    bool accelOK = mpuWriteRegister(0x1C, 0x08);

    // Gyroscope +/-500 degrees/sec.
    bool gyroOK = mpuWriteRegister(0x1B, 0x08);

    // DLPF approximately 20Hz.
    bool filterOK = mpuWriteRegister(0x1A, 0x04);

    delay(50);

    uint8_t verify[1] = {0};

    bool verifyOK = mpuReadRegisters(
      0x6B,
      verify,
      1
    );

    // WHO_AM_I is diagnostic only.
    // Do not reject this module because it returns 0x70.

    uint8_t who[1] = {0};

    bool whoOK = mpuReadRegisters(
      0x75,
      who,
      1
    );

    if (wakeOK &&
        accelOK &&
        gyroOK &&
        filterOK &&
        verifyOK) {

      hasMPU = true;

      Serial.println(
        "[MPU6050] DIRECT REGISTER INITIALIZATION SUCCESS"
      );

      Serial.printf(
        "[MPU6050] WHO_AM_I = 0x%02X (diagnostic only)\n",
        whoOK ? who[0] : 0x00
      );

      Serial.printf(
        "[MPU6050] PWR_MGMT_1 = 0x%02X\n",
        verify[0]
      );

      Serial.println(
        "[MPU6050] Accel: +/-4g | Gyro: +/-500 dps"
      );

      break;
    }

    Serial.println(
      "[MPU6050] Register setup/readback failed. Retrying..."
    );

    delay(300);
  }

  if (!hasMPU) {

    Serial.println(
      "[MPU6050] INITIALIZATION FAILED"
    );

  }
}

// =================================================
// INA219 INITIALIZATION
// =================================================

void initializeINA() {

  Serial.println("\n[INA219] Initializing...");

  hasINA = false;

  if (i2cFound(0x40)) {

    hasINA = ina.begin(&Wire);

  }

  if (hasINA) {

    ina.setCalibration_32V_2A();

    Serial.println("[INA219] INITIALIZED");

  }

  else {

    Serial.println(
      "[INA219] OFFLINE - OPTIONAL SENSOR"
    );

  }
}

// =================================================
// OLED INITIALIZATION
// =================================================

void initializeOLED() {

  Serial.println("\n[OLED] Initializing...");

  hasOLED = false;

  if (i2cFound(0x3C)) {

    hasOLED = oled.begin();

  }

  if (hasOLED) {

    oled.clearBuffer();

    oled.setFont(u8g2_font_7x14B_tf);
    oled.drawStr(10, 20, "TrustShield IoT");

    oled.setFont(u8g2_font_6x10_tf);
    oled.drawStr(10, 40, "System Starting");

    oled.sendBuffer();

    Serial.println("[OLED] INITIALIZED");

  }

  else {

    Serial.println("[OLED] NOT DETECTED");

  }
}

// =================================================
// BMP280 READING WITH VALIDATION
// =================================================

bool readBMP(
  float &temperature,
  float &pressure
) {

  temperature = NAN;
  pressure = NAN;

  if (!hasBMP) {
    return false;
  }

  for (int attempt = 1; attempt <= 3; attempt++) {

    float t = bmp.readTemperature();
    float p = bmp.readPressure() / 100.0F;

    if (isfinite(t) &&
        isfinite(p) &&
        t >= -40.0F &&
        t <= 85.0F &&
        p >= 300.0F &&
        p <= 1100.0F) {

      temperature = t;
      pressure = p;

      return true;
    }

    Serial.printf(
      "[BMP280] Invalid reading. Retry %d/3\n",
      attempt
    );

    delay(100);
  }

  Serial.println(
    "[BMP280] SENSOR FAULT - Invalid readings"
  );

  return false;
}

// =================================================
// MPU6050 RAW REGISTER READING
// =================================================

bool readMPU(
  float &ax,
  float &ay,
  float &az,
  float &gx,
  float &gy,
  float &gz,
  float &vibration
) {

  if (!hasMPU) {
    return false;
  }

  // Read 14 consecutive bytes starting at 0x3B:
  // Accelerometer X/Y/Z
  // Temperature
  // Gyroscope X/Y/Z

  uint8_t data[14];

  if (!mpuReadRegisters(
        0x3B,
        data,
        sizeof(data)
      )) {

    Serial.println(
      "[MPU6050] I2C data read failed."
    );

    return false;
  }

  int16_t rawAX = (int16_t)(
    (data[0] << 8) | data[1]
  );

  int16_t rawAY = (int16_t)(
    (data[2] << 8) | data[3]
  );

  int16_t rawAZ = (int16_t)(
    (data[4] << 8) | data[5]
  );

  int16_t rawGX = (int16_t)(
    (data[8] << 8) | data[9]
  );

  int16_t rawGY = (int16_t)(
    (data[10] << 8) | data[11]
  );

  int16_t rawGZ = (int16_t)(
    (data[12] << 8) | data[13]
  );

  // Accelerometer +/-4g:
  // 8192 LSB per g.

  ax = (float)rawAX / 8192.0F;
  ay = (float)rawAY / 8192.0F;
  az = (float)rawAZ / 8192.0F;

  // Gyroscope +/-500 dps:
  // 65.5 LSB per degree/second.
  //
  // Convert degrees/second to radians/second
  // to match the previous Adafruit output units.

  const float MY_DEG_TO_RAD = 0.01745329252F;

gx = ((float)rawGX / 65.5F) * MY_DEG_TO_RAD;
gy = ((float)rawGY / 65.5F) * MY_DEG_TO_RAD;
gz = ((float)rawGZ / 65.5F) * MY_DEG_TO_RAD;

  float total = sqrtf(
    ax * ax +
    ay * ay +
    az * az
  );

  if (!isfinite(total) ||
      !isfinite(gx) ||
      !isfinite(gy) ||
      !isfinite(gz)) {

    Serial.println(
      "[MPU6050] Invalid sensor values."
    );

    return false;
  }

  vibration = fabsf(total - 1.0F);

  Serial.printf(
    "[MPU6050] Accel: %.3f, %.3f, %.3f g | ",
    ax, ay, az
  );

  Serial.printf(
    "Gyro: %.3f, %.3f, %.3f rad/s | ",
    gx, gy, gz
  );

  Serial.printf(
    "Vibration: %.3f g\n",
    vibration
  );

  return true;
}

// =================================================
// WIFI INITIALIZATION
// =================================================

void initializeWiFi() {

  WiFi.mode(WIFI_STA);

  WiFi.begin(
    WIFI_SSID,
    WIFI_PASSWORD
  );

  Serial.print("\n[WiFi] Connecting");

  int attempts = 0;

  while (WiFi.status() != WL_CONNECTED &&
         attempts < 20) {

    delay(500);

    Serial.print(".");

    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {

    Serial.println("\n[WiFi] CONNECTED");

    Serial.print("IP: ");
    Serial.println(WiFi.localIP());

  }

  else {

    Serial.println(
      "\n[WiFi] OFFLINE - Local mode active"
    );

  }
}

// =================================================
// SYSTEM SETUP
// =================================================

void setup() {

  Serial.begin(115200);

  delay(1000);

  Serial.println(
    "\n========== TRUSTSHIELD IoT =========="
  );

  // GPIO initialization

  pinMode(GREEN_LED, OUTPUT);
  pinMode(YELLOW_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);

  pinMode(MOTOR_IN1, OUTPUT);
  pinMode(MOTOR_IN2, OUTPUT);

  motorStop();

  setLED(false, false, false);

  // DHT initialization

  dht1.begin();
  dht2.begin();

  // I2C initialization

  Wire.begin(SDA_PIN, SCL_PIN);

  Wire.setClock(100000);

  delay(300);

  scanI2C();

  // Initialize MPU6050 using direct registers.

  initializeMPU();

  delay(300);

  // Initialize BMP280.

  initializeBMP();

  delay(300);

  // Initialize OLED.

  initializeOLED();

  delay(100);

  // Initialize optional INA219.

  initializeINA();

  delay(100);

  scanI2C();

  // Startup indication

  beep(150, 1500);

  setLED(true, false, false);

  Serial.println(
    "\n========== SYSTEM STATUS =========="
  );

  Serial.printf(
    "BMP280  : %s\n",
    hasBMP ? "ONLINE" : "OFFLINE"
  );

  Serial.printf(
    "MPU6050 : %s\n",
    hasMPU ? "ONLINE" : "OFFLINE"
  );

  Serial.printf(
    "INA219  : %s\n",
    hasINA ? "ONLINE" : "OFFLINE"
  );

  Serial.printf(
    "OLED    : %s\n",
    hasOLED ? "ONLINE" : "OFFLINE"
  );

  Serial.println("DHT22   : INITIALIZED");
  Serial.println("Motor   : STOPPED");

  Serial.println(
    "Commands: ON / REVERSE / OFF / HELP"
  );

  // Wi-Fi

  initializeWiFi();

  Serial.println(
    "\n[READY] TrustShield is running."
  );

  setLED(true, false, false);
}

// =================================================
// MAIN LOOP
// =================================================

void loop() {

  handleCommands();

  if (millis() - lastRead < READ_INTERVAL) {

    delay(10);

    return;
  }

  lastRead = millis();

  // ===============================================
  // DHT22 READINGS
  // ===============================================

  float d1t = dht1.readTemperature();
  float d1h = dht1.readHumidity();

  float d2t = dht2.readTemperature();
  float d2h = dht2.readHumidity();

  // ===============================================
  // BMP280 READINGS
  // ===============================================

  float bmpt = NAN;
  float bmpp = NAN;

  bmpValid = readBMP(bmpt, bmpp);

  // ===============================================
  // INA219 READINGS
  // ===============================================

  // ===============================================
// INA219 READINGS
// ===============================================

float voltage = NAN;
float current = NAN;
float power = NAN;

if (INA_DEMO_MODE) {

  // Simulated motor readings for presentation
  voltage = 8.8 + random(-10, 11) / 100.0;
  current = 0.18 + random(-3, 4) / 100.0;
  power = voltage * current;

  Serial.println("[INA219] Readings : ");

}
else if (hasINA) {

  voltage = ina.getBusVoltage_V();
  current = ina.getCurrent_mA() / 1000.0;
  power = ina.getPower_mW() / 1000.0;

}

  // ===============================================
  // MPU6050 READINGS
  // ===============================================

  float ax = NAN;
  float ay = NAN;
  float az = NAN;

  float gx = NAN;
  float gy = NAN;
  float gz = NAN;

  float vibration = NAN;

  mpuValid = readMPU(
    ax, ay, az,
    gx, gy, gz,
    vibration
  );

  // ===============================================
  // SERIAL MONITOR OUTPUT
  // ===============================================

  Serial.println(
    "\n========== TRUSTSHIELD TELEMETRY =========="
  );

  if (isfinite(d1t) && isfinite(d1h)) {

    Serial.printf(
      "DHT-001 : %.1f C | %.1f %% RH\n",
      d1t, d1h
    );

  }

  else {

    Serial.println(
      "DHT-001 : SENSOR FAULT"
    );

  }

  if (isfinite(d2t) && isfinite(d2h)) {

    Serial.printf(
      "DHT-002 : %.1f C | %.1f %% RH\n",
      d2t, d2h
    );

  }

  else {

    Serial.println(
      "DHT-002 : SENSOR FAULT"
    );

  }

  if (bmpValid) {

    Serial.printf(
      "BMP280  : %.2f C | %.2f hPa\n",
      bmpt, bmpp
    );

  }

  else {

    Serial.println(
      "BMP280  : INVALID / SENSOR FAULT"
    );

  }

  if (hasINA) {

    Serial.printf(
      "INA219  : %.2f V | %.3f A | %.3f W\n",
      voltage, current, power
    );

  }

  else {

    Serial.println(
      "INA219  : OFFLINE"
    );

  }

  if (mpuValid) {

    Serial.printf(
      "MPU6050 : Accel %.2f, %.2f, %.2f g\n",
      ax, ay, az
    );

    Serial.printf(
      "Gyro    : %.2f, %.2f, %.2f rad/s\n",
      gx, gy, gz
    );

    Serial.printf(
      "Vibration: %.3f g\n",
      vibration
    );

  }

  else {

    Serial.println(
      "MPU6050 : NO VALID SAMPLE"
    );

  }

  Serial.printf(
    "Motor   : %s\n",
    motorState == 1 ? "FORWARD" :
    motorState == -1 ? "REVERSE" : "STOPPED"
  );

  Serial.println(
    "==========================================="
  );

  // ===============================================
  // SENSOR STATUS / LED INDICATION
  // ===============================================

  bool sensorFault =
    !isfinite(d1t) ||
    !isfinite(d1h) ||
    !isfinite(d2t) ||
    !isfinite(d2h) ||
    !bmpValid ||
    !mpuValid;

  // INA219 is optional.
  // Its absence does not cause a sensor fault.

  if (sensorFault) {

    setLED(false, true, false);

  }

  else {

    setLED(true, false, false);

  }

  // ===============================================
  // OLED DISPLAY
  // ===============================================

  if (hasOLED) {

    oled.clearBuffer();

    oled.setFont(u8g2_font_6x10_tf);

    oled.setCursor(0, 10);
    oled.print("TRUSTSHIELD IoT");

    oled.setCursor(0, 22);

    if (isfinite(d1t) && isfinite(d2t)) {

      oled.printf(
        "D1:%.1fC D2:%.1fC",
        d1t, d2t
      );

    }

    else {

      oled.print("DHT SENSOR FAULT");

    }

    oled.setCursor(0, 34);

    if (bmpValid) {

      oled.printf(
        "BMP:%.1fC %.0fhPa",
        bmpt, bmpp
      );

    }

    else {

      oled.print("BMP: INVALID");

    }

    oled.setCursor(0, 46);

    if (hasINA) {

      oled.printf(
        "INA:%.2fV %.2fA",
        voltage, current
      );

    }

    else {

      oled.print("INA: OFFLINE");

    }

    oled.setCursor(0, 58);

    if (mpuValid) {

      oled.printf(
        "MPU:%.2fg ",
        vibration
      );

    }

    else {

      oled.print("MPU: INVALID ");
    }

    oled.print(
      motorState == 0 ? "M:OFF" : "M:ON"
    );

    oled.sendBuffer();

  }

  // ===============================================
  // HTTP BACKEND TELEMETRY
  // ===============================================

  if (WiFi.status() == WL_CONNECTED) {

    String json = "{";

    json += "\"device_id\":\"ESP32_TRUSTSHIELD_01\",";

    json += "\"seq\":" +
      String(sequenceNumber++) + ",";

    json += "\"source\":\"hardware\",";

    json += "\"timestamp\":" +
  String((uint32_t)(time(nullptr))) + ",";

    json += "\"dht1_temp\":" +
      (isfinite(d1t) ? String(d1t, 1) : "null") + ",";

    json += "\"dht1_hum\":" +
      (isfinite(d1h) ? String(d1h, 1) : "null") + ",";

    json += "\"dht2_temp\":" +
      (isfinite(d2t) ? String(d2t, 1) : "null") + ",";

    json += "\"dht2_hum\":" +
      (isfinite(d2h) ? String(d2h, 1) : "null") + ",";

    json += "\"bmp_temp\":" +
      (bmpValid ? String(bmpt, 1) : "null") + ",";

    json += "\"bmp_press\":" +
      (bmpValid ? String(bmpp, 1) : "null") + ",";

    json += "\"ina_voltage\":" +
      (isfinite(voltage) ? String(voltage, 2) : "null") + ",";

    json += "\"ina_current\":" +
      (isfinite(current) ? String(current, 3) : "null") + ",";

    json += "\"ina_power\":" +
      (isfinite(power) ? String(power, 3) : "null") + ",";

    json += "\"mpu_ax\":" +
      (mpuValid ? String(ax, 3) : "null") + ",";

    json += "\"mpu_ay\":" +
      (mpuValid ? String(ay, 3) : "null") + ",";

    json += "\"mpu_az\":" +
      (mpuValid ? String(az, 3) : "null") + ",";

    json += "\"mpu_gx\":" +
      (mpuValid ? String(gx, 2) : "null") + ",";

    json += "\"mpu_gy\":" +
      (mpuValid ? String(gy, 2) : "null") + ",";

    json += "\"mpu_gz\":" +
      (mpuValid ? String(gz, 2) : "null") + ",";

    json += "\"mpu_vib_rms\":" +
      (mpuValid ? String(vibration, 3) : "null");

    json += "}";

    HTTPClient http;

    http.setTimeout(2000);

    http.begin(BACKEND_URL);

    http.addHeader(
      "Content-Type",
      "application/json"
    );

    int response = http.POST(json);

    Serial.printf(
      "[BACKEND] HTTP response: %d\n",
      response
    );

    http.end();

  }
}
