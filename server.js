const express = require("express");
const ort = require("onnxruntime-node");
const path = require("path");
const fs = require("fs");

const app = express();
app.use(express.json());

const PORT = 3002;

// Rutas de los ficheros del modelo
const modelPath = path.join(__dirname, "modelo", "modelo.onnx");
const normPath = path.join(__dirname, "modelo", "normalizacion.json");

// Parámetros de normalización guardados en Kaggle
const normalizacion = JSON.parse(fs.readFileSync(normPath, "utf8"));
const FEATURES = normalizacion.features;
const MEAN = normalizacion.mean;
const SCALE = normalizacion.scale;

// Sesión de ONNX Runtime (se rellena al arrancar)
let session = null;

// Comprueba que features es un array de 7 números válidos
function validarFeatures(features) {
  if (!Array.isArray(features)) {
    return "features debe ser un array";
  }
  if (features.length !== FEATURES.length) {
    return `features debe tener ${FEATURES.length} valores`;
  }
  for (let i = 0; i < features.length; i++) {
    if (typeof features[i] !== "number" || !Number.isFinite(features[i])) {
      return `el valor en la posición ${i} no es un número válido`;
    }
  }
  return null;
}

// Aplica (valor - media) / desviación a cada feature
function normalizar(features) {
  const resultado = [];
  for (let i = 0; i < features.length; i++) {
    resultado.push((features[i] - MEAN[i]) / SCALE[i]);
  }
  return resultado;
}

// GET /health: el servicio está en marcha
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", service: "prediction-service" });
});

// GET /ready: el modelo está cargado y puede predecir
app.get("/ready", (req, res) => {
  if (session === null) {
    return res.status(503).json({
      ready: false,
      modelVersion: "v1.0",
      message: "Model is not ready"
    });
  }
  res.status(200).json({ ready: true, modelVersion: "v1.0" });
});

// GET /features: nombres y orden de las entradas del modelo
app.get("/features", (req, res) => {
  res.status(200).json({ features: FEATURES });
});

// POST /predictions: recibe las 7 features y devuelve la predicción
app.post("/predictions", async (req, res) => {
  const inicio = Date.now();

  if (session === null) {
    return res.status(503).json({ error: "Model is not ready" });
  }

  const features = req.body.features;
  const error = validarFeatures(features);
  if (error !== null) {
    return res.status(400).json({ error: error });
  }

  try {
    // 1. Normalizar con los parámetros del entrenamiento
    const normalizadas = normalizar(features);

    // 2. Construir el tensor de entrada: 1 fila con 7 columnas
    const tensor = new ort.Tensor("float32", Float32Array.from(normalizadas), [1, FEATURES.length]);

    // 3. Ejecutar el modelo
    const entradas = {};
    entradas[session.inputNames[0]] = tensor;
    const salidas = await session.run(entradas);

    // 4. Leer la predicción
    const salida = salidas[session.outputNames[0]];
    const prediction = salida.data[0];

    res.status(201).json({
      prediction: prediction,
      timestamp: new Date().toISOString(),
      latencyMs: Date.now() - inicio
    });
  } catch (err) {
    console.error("Error al predecir:", err);
    res.status(500).json({ error: "Error al ejecutar el modelo" });
  }
});

// Carga el modelo y arranca el servidor
async function iniciar() {
  session = await ort.InferenceSession.create(modelPath);
  console.log("Modelo ONNX cargado correctamente");
  console.log("Entrada:", session.inputNames, "Salida:", session.outputNames);

  app.listen(PORT, () => {
    console.log(`Servidor en http://localhost:${PORT}`);
  });
}

iniciar().catch(error => {
  console.error("Error al iniciar el servidor:", error);
  process.exit(1);
});