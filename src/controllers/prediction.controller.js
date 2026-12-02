const predictionService = require("../services/prediction.service");
const storageService = require("../services/storage.service");

// Comprobar que el servicio está en marcha
function health(req, res) {
  res.status(200).json({
    status: "ok",
    service: "prediction-service"
  });
}

// Comprobar que el modelo está cargado
function ready(req, res) {
  if (!predictionService.isReady()) {
    return res.status(503).json({
      ready: false,
      modelVersion: "v1.0",
      message: "Model is not ready"
    });
  }
  res.status(200).json({
    ready: true,
    modelVersion: "v1.0"
  });
}

// Consultar características
function getFeatures(req, res) {
  res.status(200).json({
    features: predictionService.getFeatures()
  });
}

// Procesar petición de predicción
async function predict(req, res) {
  const inicio = Date.now();

  try {
    const { features, meta } = req.body || {};
    const metadatos = meta || {};

    // 1-4: Validar, normalizar y ejecutar el modelo
    const prediccion = await predictionService.predict(features);
    const latencyMs = Date.now() - inicio;

    // 5: Guardar el resultado en MongoDB
    const guardada = await storageService.savePrediction({
      features: features,
      prediction: prediccion,
      dataId: metadatos.dataId,
      source: metadatos.source,
      correlationId: metadatos.correlationId,
      latencyMs: latencyMs
    });

    // 6: Devolver la predicción y sus metadatos
    res.status(201).json({
      predictionId: guardada._id,
      prediction: prediccion,
      timestamp: guardada.createdAt,
      latencyMs: latencyMs
    });
  } catch (error) {
    console.error(error);
    res.status(error.status || 500).json({
      error: error.status ? error.message : "Error al ejecutar la predicción"
    });
  }
}

module.exports = {
  health,
  ready,
  getFeatures,
  predict
};