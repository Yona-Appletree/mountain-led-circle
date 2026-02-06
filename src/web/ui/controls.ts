import type { Config } from "../../core/types/config";
import type { ParamState } from "../state/params";
import { updateConfig } from "../state/params";

export function createControls(
  container: HTMLElement,
  state: ParamState
): void {
  container.innerHTML = "";

  // Ring Configuration Section
  const ringSection = document.createElement("div");
  ringSection.innerHTML = "<h2>Ring Configuration</h2>";
  
  // Center X, Y
  const centerXDiv = createNumberInput(
    "Center X",
    state.config.ring.center[0],
    (value) => {
      updateConfig(state, {
        ring: { ...state.config.ring, center: [value, state.config.ring.center[1]] },
      });
    }
  );
  const centerYDiv = createNumberInput(
    "Center Y",
    state.config.ring.center[1],
    (value) => {
      updateConfig(state, {
        ring: { ...state.config.ring, center: [state.config.ring.center[0], value] },
      });
    }
  );
  ringSection.appendChild(centerXDiv);
  ringSection.appendChild(centerYDiv);

  // Diameter
  ringSection.appendChild(
    createNumberInput(
      "Diameter",
      state.config.ring.diameter,
      (value) => {
        updateConfig(state, {
          ring: { ...state.config.ring, diameter: value },
        });
      },
      { min: 0.1, max: 4, step: 0.1 }
    )
  );

  // Start/End Ring
  ringSection.appendChild(
    createNumberInput(
      "Start Ring",
      state.config.ring.startRingInclusive,
      (value) => {
        updateConfig(state, {
          ring: { ...state.config.ring, startRingInclusive: Math.floor(value) },
        });
      },
      { min: 0, step: 1 }
    )
  );
  ringSection.appendChild(
    createNumberInput(
      "End Ring",
      state.config.ring.endRingExclusive,
      (value) => {
        updateConfig(state, {
          ring: { ...state.config.ring, endRingExclusive: Math.floor(value) },
        });
      },
      { min: 1, step: 1 }
    )
  );

  // Ring Lamp Counts
  const ringCountsDiv = document.createElement("div");
  ringCountsDiv.style.marginBottom = "10px";
  const ringCountsLabel = document.createElement("label");
  ringCountsLabel.textContent = "Ring Lamp Counts (comma-separated): ";
  ringCountsLabel.style.display = "block";
  ringCountsLabel.style.marginBottom = "5px";
  const ringCountsInput = document.createElement("input");
  ringCountsInput.type = "text";
  ringCountsInput.value = state.config.ring.ringLampCounts.join(", ");
  ringCountsInput.style.width = "100%";
  ringCountsInput.style.padding = "5px";
  ringCountsInput.addEventListener("input", () => {
    const values = ringCountsInput.value
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n));
    if (values.length > 0) {
      updateConfig(state, {
        ring: { ...state.config.ring, ringLampCounts: values },
      });
    }
  });
  ringCountsDiv.appendChild(ringCountsLabel);
  ringCountsDiv.appendChild(ringCountsInput);
  ringSection.appendChild(ringCountsDiv);

  // Offset Angle (in degrees for UI, convert to radians)
  ringSection.appendChild(
    createNumberInput(
      "Offset Angle (degrees)",
      (state.config.ring.offsetAngle * 180) / Math.PI,
      (value) => {
        updateConfig(state, {
          ring: { ...state.config.ring, offsetAngle: (value * Math.PI) / 180 },
        });
      },
      { min: -360, max: 360, step: 1 }
    )
  );

  // Ring Order
  const orderDiv = document.createElement("div");
  orderDiv.style.marginBottom = "10px";
  const orderLabel = document.createElement("label");
  orderLabel.textContent = "Ring Order: ";
  orderLabel.style.display = "block";
  orderLabel.style.marginBottom = "5px";
  const orderSelect = document.createElement("select");
  orderSelect.style.width = "100%";
  orderSelect.style.padding = "5px";
  const innerFirst = document.createElement("option");
  innerFirst.value = "InnerFirst";
  innerFirst.textContent = "Inner First";
  const outerFirst = document.createElement("option");
  outerFirst.value = "OuterFirst";
  outerFirst.textContent = "Outer First";
  orderSelect.appendChild(innerFirst);
  orderSelect.appendChild(outerFirst);
  orderSelect.value = state.config.ring.order;
  orderSelect.addEventListener("change", () => {
    updateConfig(state, {
      ring: { ...state.config.ring, order: orderSelect.value as "InnerFirst" | "OuterFirst" },
    });
  });
  orderDiv.appendChild(orderLabel);
  orderDiv.appendChild(orderSelect);
  ringSection.appendChild(orderDiv);

  container.appendChild(ringSection);

  // Voronoi Configuration Section
  const voronoiSection = document.createElement("div");
  voronoiSection.innerHTML = "<h2>Voronoi Configuration</h2>";
  voronoiSection.appendChild(
    createNumberInput(
      "Extension Amount",
      state.config.voronoi.extensionAmount,
      (value) => {
        updateConfig(state, {
          voronoi: { extensionAmount: value },
        });
      },
      { min: 0, max: 1, step: 0.01 }
    )
  );
  container.appendChild(voronoiSection);

  // Topo Configuration Section
  const topoSection = document.createElement("div");
  topoSection.innerHTML = "<h2>Topographic Features</h2>";
  
  // Enable toggle
  const enabledDiv = document.createElement("div");
  enabledDiv.style.marginBottom = "10px";
  const enabledLabel = document.createElement("label");
  enabledLabel.textContent = "Enable Topo Features: ";
  const enabledCheckbox = document.createElement("input");
  enabledCheckbox.type = "checkbox";
  enabledCheckbox.checked = state.config.topo.enabled;
  enabledCheckbox.addEventListener("change", () => {
    updateConfig(state, {
      topo: {
        ...state.config.topo,
        enabled: enabledCheckbox.checked,
      },
    });
    // Update disabled state of other controls
    fileInput.disabled = !enabledCheckbox.checked;
    showFeaturesCheckbox.disabled = !enabledCheckbox.checked;
    snapEnabledCheckbox.disabled = !enabledCheckbox.checked;
  });
  enabledLabel.appendChild(enabledCheckbox);
  enabledDiv.appendChild(enabledLabel);
  topoSection.appendChild(enabledDiv);

  // Feature file input
  const fileDiv = document.createElement("div");
  fileDiv.style.marginBottom = "10px";
  const fileLabel = document.createElement("label");
  fileLabel.textContent = "Feature File: ";
  fileLabel.style.display = "block";
  fileLabel.style.marginBottom = "5px";
  const fileInput = document.createElement("input");
  fileInput.type = "text";
  fileInput.placeholder = "data/features/mt_hood_contour.json";
  fileInput.value = state.config.topo.featureFile || "";
  fileInput.disabled = !state.config.topo.enabled;
  fileInput.style.width = "100%";
  fileInput.style.padding = "5px";
  fileInput.addEventListener("input", () => {
    updateConfig(state, {
      topo: {
        ...state.config.topo,
        featureFile: fileInput.value || undefined,
      },
    });
  });
  fileDiv.appendChild(fileLabel);
  fileDiv.appendChild(fileInput);
  topoSection.appendChild(fileDiv);

  // Extraction method display (read-only)
  if (state.config.topo.extractionMethod) {
    const methodDiv = document.createElement("div");
    methodDiv.textContent = `Method: ${state.config.topo.extractionMethod}`;
    methodDiv.style.fontSize = "0.9em";
    methodDiv.style.color = "#666";
    methodDiv.style.marginBottom = "10px";
    topoSection.appendChild(methodDiv);
  }

  // Snap settings (force simulation)
  const snapDiv = document.createElement("div");
  snapDiv.style.marginTop = "15px";
  snapDiv.style.paddingTop = "15px";
  snapDiv.style.borderTop = "1px solid #ddd";
  
  const snapTitle = document.createElement("h3");
  snapTitle.textContent = "Edge Snapping";
  snapTitle.style.marginTop = "0";
  snapTitle.style.fontSize = "1em";
  snapDiv.appendChild(snapTitle);
  
  // Enable snap toggle
  const snapEnabledDiv = document.createElement("div");
  snapEnabledDiv.style.marginBottom = "10px";
  const snapEnabledLabel = document.createElement("label");
  snapEnabledLabel.textContent = "Enable Edge Snapping: ";
  const snapEnabledCheckbox = document.createElement("input");
  snapEnabledCheckbox.type = "checkbox";
  snapEnabledCheckbox.checked = state.config.topo.snap?.enabled ?? false;
  snapEnabledCheckbox.disabled = !state.config.topo.enabled;
  snapEnabledCheckbox.addEventListener("change", () => {
    const currentSnap = state.config.topo.snap || {
      enabled: false,
      attractionStrength: 0.1,
      repulsionStrength: 0.05,
      repulsionRadius: 0.1,
      damping: 0.8,
      iterations: 20,
      timestep: 0.1,
      segmentLength: 0.02,
      maxDisplacement: 0.05,
      resolveIntersections: true,
    };
    updateConfig(state, {
      topo: {
        ...state.config.topo,
        snap: {
          ...currentSnap,
          enabled: snapEnabledCheckbox.checked,
        },
      },
    });
  });
  snapEnabledLabel.appendChild(snapEnabledCheckbox);
  snapEnabledDiv.appendChild(snapEnabledLabel);
  snapDiv.appendChild(snapEnabledDiv);
  
  // Snap parameters (only show if enabled)
  if (state.config.topo.snap) {
    snapDiv.appendChild(
      createNumberInput(
        "Attraction Strength",
        state.config.topo.snap.attractionStrength,
        (value) => {
          const currentSnap = state.config.topo.snap!;
          updateConfig(state, {
            topo: {
              ...state.config.topo,
              snap: {
                ...currentSnap,
                attractionStrength: value,
              },
            },
          });
        },
        { min: 0, max: 1, step: 0.01 }
      )
    );
    
    snapDiv.appendChild(
      createNumberInput(
        "Iterations",
        state.config.topo.snap.iterations,
        (value) => {
          const currentSnap = state.config.topo.snap!;
          updateConfig(state, {
            topo: {
              ...state.config.topo,
              snap: {
                ...currentSnap,
                iterations: Math.floor(value),
              },
            },
          });
        },
        { min: 1, max: 100, step: 1 }
      )
    );
  }
  
  topoSection.appendChild(snapDiv);
  container.appendChild(topoSection);

  // Visualization Section
  const vizSection = document.createElement("div");
  vizSection.innerHTML = "<h2>Visualization</h2>";
  vizSection.appendChild(
    createColorInput(
      "Background Color",
      state.config.visualization.backgroundColor,
      (value) => {
        updateConfig(state, {
          visualization: { ...state.config.visualization, backgroundColor: value },
        });
      }
    )
  );
  vizSection.appendChild(
    createColorInput(
      "Cell Stroke Color",
      state.config.visualization.cellStrokeColor,
      (value) => {
        updateConfig(state, {
          visualization: { ...state.config.visualization, cellStrokeColor: value },
        });
      }
    )
  );
  vizSection.appendChild(
    createColorInput(
      "Cell Fill Color",
      state.config.visualization.cellFillColor,
      (value) => {
        updateConfig(state, {
          visualization: { ...state.config.visualization, cellFillColor: value },
        });
      }
    )
  );
  vizSection.appendChild(
    createColorInput(
      "LED Point Color",
      state.config.visualization.ledPointColor,
      (value) => {
        updateConfig(state, {
          visualization: { ...state.config.visualization, ledPointColor: value },
        });
      }
    )
  );
  vizSection.appendChild(
    createColorInput(
      "Circle Stroke Color",
      state.config.visualization.circleStrokeColor,
      (value) => {
        updateConfig(state, {
          visualization: { ...state.config.visualization, circleStrokeColor: value },
        });
      }
    )
  );
  vizSection.appendChild(
    createNumberInput(
      "Stroke Width",
      state.config.visualization.strokeWidth,
      (value) => {
        updateConfig(state, {
          visualization: { ...state.config.visualization, strokeWidth: value },
        });
      },
      { min: 0.5, max: 10, step: 0.5 }
    )
  );
  
  // Show Features toggle
  const showFeaturesDiv = document.createElement("div");
  showFeaturesDiv.style.marginBottom = "10px";
  const showFeaturesLabel = document.createElement("label");
  showFeaturesLabel.textContent = "Show Topo Features: ";
  const showFeaturesCheckbox = document.createElement("input");
  showFeaturesCheckbox.type = "checkbox";
  showFeaturesCheckbox.checked = state.config.visualization.showFeatures;
  showFeaturesCheckbox.disabled = !state.config.topo.enabled;
  showFeaturesCheckbox.addEventListener("change", () => {
    updateConfig(state, {
      visualization: {
        ...state.config.visualization,
        showFeatures: showFeaturesCheckbox.checked,
      },
    });
  });
  showFeaturesLabel.appendChild(showFeaturesCheckbox);
  showFeaturesDiv.appendChild(showFeaturesLabel);
  vizSection.appendChild(showFeaturesDiv);
  
  vizSection.appendChild(
    createColorInput(
      "Feature Point Color",
      state.config.visualization.featurePointColor,
      (value) => {
        updateConfig(state, {
          visualization: { ...state.config.visualization, featurePointColor: value },
        });
      }
    )
  );
  vizSection.appendChild(
    createColorInput(
      "Feature Line Color",
      state.config.visualization.featureLineColor,
      (value) => {
        updateConfig(state, {
          visualization: { ...state.config.visualization, featureLineColor: value },
        });
      }
    )
  );
  
  container.appendChild(vizSection);
}

function createNumberInput(
  label: string,
  value: number,
  onChange: (value: number) => void,
  options: { min?: number; max?: number; step?: number } = {}
): HTMLDivElement {
  const div = document.createElement("div");
  div.style.marginBottom = "10px";

  const labelEl = document.createElement("label");
  labelEl.textContent = `${label}: `;
  labelEl.style.display = "block";
  labelEl.style.marginBottom = "5px";

  const input = document.createElement("input");
  input.type = "number";
  input.value = value.toString();
  if (options.min !== undefined) input.min = options.min.toString();
  if (options.max !== undefined) input.max = options.max.toString();
  if (options.step !== undefined) input.step = options.step.toString();
  input.style.width = "100%";
  input.style.padding = "5px";
  input.addEventListener("input", () => {
    const numValue = parseFloat(input.value);
    if (!isNaN(numValue)) {
      onChange(numValue);
    }
  });

  div.appendChild(labelEl);
  div.appendChild(input);
  return div;
}

function createColorInput(
  label: string,
  value: string,
  onChange: (value: string) => void
): HTMLDivElement {
  const div = document.createElement("div");
  div.style.marginBottom = "10px";

  const labelEl = document.createElement("label");
  labelEl.textContent = `${label}: `;
  labelEl.style.display = "block";
  labelEl.style.marginBottom = "5px";

  const input = document.createElement("input");
  input.type = "color";
  input.value = value;
  input.style.width = "100%";
  input.style.height = "40px";
  input.addEventListener("input", () => {
    onChange(input.value);
  });

  div.appendChild(labelEl);
  div.appendChild(input);
  return div;
}
