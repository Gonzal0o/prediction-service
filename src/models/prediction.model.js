const mongoose = require("mongoose");

// Esquema de una predicción realizada por el modelo
const predictionSchema = new mongoose.Schema({
  // Vector de características recibido (sin normalizar)
  features: {
    type: [Number],
    required: true,
    validate: {
      validator: values => values.length === 7 && values.every(Number.isFinite),
      message: "Expected seven finite numeric features"
    }
  },

  // Resultado devuelto por el modelo
  prediction: {
    type: Number,
    required: true
  },

  // Metadatos recibidos en la petición
  dataId: {
    type: String
  },
  source: {
    type: String
  },
  correlationId: {
    type: String
  },

  // Información del modelo y del rendimiento
  modelVersion: {
    type: String,
    required: true,
    default: "v1.0"
  },
  latencyMs: {
    type: Number,
    required: true
  }
}, {
  timestamps: true,
  collection: "predictions"
});

module.exports = mongoose.model("Prediction", predictionSchema);