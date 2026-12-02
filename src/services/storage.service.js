const Prediction = require("../models/prediction.model");

async function savePrediction(predictionData) {
  // 1: Almacenar la predicción en MongoDB.
  const prediction = await Prediction.create(predictionData);

  // 2: Devolver el documento almacenado.
  return prediction;
}

module.exports = {
  savePrediction
};