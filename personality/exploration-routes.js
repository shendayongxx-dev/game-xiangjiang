window.explorationModes = {
  similarity: { label: "同频探索", icon: "similar" },
  contrast: { label: "反差探索", icon: "contrast" },
  unknown: { label: "未知探索", icon: "unknown" }
};

window.explorationRoutes = {
  HL: { similarity: ["007"], contrast: ["009"], unknown: ["008", "006"] },
  HC: { similarity: ["008"], contrast: ["006"], unknown: ["009", "007"] },
  LC: { similarity: ["009"], contrast: ["007"], unknown: ["006", "008"] }
};
