import type { Config } from "../../core/types/config";
import type { ParamState } from "../state/params";
import { updateConfig } from "../state/params";
import { getDefaultSnapConfig } from "../../core/voronoi/snap";
import { createConfigRangeInput } from "./control-helpers";
import {
  createConfigNumberInput,
  createConfigRangeInput,
  createConfigColorInput,
  createConfigCheckbox,
  createConfigSelect,
  createConfigTextInput,
} from "./control-helpers";

export function createControls(
  container: HTMLElement,
  state: ParamState
): void {
  container.innerHTML = "";

  // Ring Configuration Section
  const ringSection = document.createElement("div");
  ringSection.innerHTML = "<h2>Ring Configuration</h2>";
  
  // Center X, Y
  ringSection.appendChild(
    createConfigNumberInput(state, "Center X", ["ring", "center", 0])
  );
  ringSection.appendChild(
    createConfigNumberInput(state, "Center Y", ["ring", "center", 1])
  );

  // Diameter
  ringSection.appendChild(
    createConfigNumberInput(state, "Diameter", ["ring", "diameter"], {
      min: 0.1,
      max: 4,
      step: 0.1,
    })
  );

  // Start/End Ring
  ringSection.appendChild(
    createConfigNumberInput(state, "Start Ring", ["ring", "startRingInclusive"], {
      min: 0,
      step: 1,
      inverseTransform: Math.floor,
    })
  );
  ringSection.appendChild(
    createConfigNumberInput(state, "End Ring", ["ring", "endRingExclusive"], {
      min: 1,
      step: 1,
      inverseTransform: Math.floor,
    })
  );

  // Ring Lamp Counts
  ringSection.appendChild(
    createConfigTextInput(
      state,
      "Ring Lamp Counts (comma-separated)",
      ["ring", "ringLampCounts"],
      {
        format: (value) => (Array.isArray(value) ? value.join(", ") : ""),
        parse: (value) => {
          const values = value
            .split(",")
            .map((s) => parseInt(s.trim(), 10))
            .filter((n) => !isNaN(n));
          return values.length > 0 ? values : undefined;
        },
      }
    )
  );

  // Offset Angle (in degrees for UI, convert to radians)
  ringSection.appendChild(
    createConfigNumberInput(state, "Offset Angle (degrees)", ["ring", "offsetAngle"], {
      min: -360,
      max: 360,
      step: 1,
      transform: (value) => (value * 180) / Math.PI,
      inverseTransform: (value) => (value * Math.PI) / 180,
    })
  );

  // Ring Order
  ringSection.appendChild(
    createConfigSelect(state, "Ring Order", ["ring", "order"], [
      { value: "InnerFirst", label: "Inner First" },
      { value: "OuterFirst", label: "Outer First" },
    ])
  );

  container.appendChild(ringSection);

  // Voronoi Configuration Section
  const voronoiSection = document.createElement("div");
  voronoiSection.innerHTML = "<h2>Voronoi Configuration</h2>";
  voronoiSection.appendChild(
    createConfigNumberInput(state, "Extension Amount", ["voronoi", "extensionAmount"], {
      min: 0,
      max: 1,
      step: 0.01,
    })
  );
  container.appendChild(voronoiSection);

  // Topo Configuration Section
  const topoSection = document.createElement("div");
  topoSection.innerHTML = "<h2>Topographic Features</h2>";
  
  // Enable toggle
  const fileInputRef: { current?: HTMLInputElement } = {};
  const showFeaturesCheckboxRef: { current?: HTMLInputElement } = {};
  const snapEnabledCheckboxRef: { current?: HTMLInputElement } = {};

  topoSection.appendChild(
    createConfigCheckbox(state, "Enable Topo Features", ["topo", "enabled"], {
      onChange: (checked) => {
        if (fileInputRef.current) fileInputRef.current.disabled = !checked;
        if (showFeaturesCheckboxRef.current) showFeaturesCheckboxRef.current.disabled = !checked;
        if (snapEnabledCheckboxRef.current) snapEnabledCheckboxRef.current.disabled = !checked;
      },
    })
  );

  // Feature file input
  const fileInputDiv = createConfigTextInput(
    state,
    "Feature File",
    ["topo", "featureFile"],
    {
      placeholder: "data/features/mt_hood_contour.json",
      disabled: !state.config.topo.enabled,
    }
  );
  const fileInput = fileInputDiv.querySelector("input") as HTMLInputElement;
  fileInputRef.current = fileInput;
  topoSection.appendChild(fileInputDiv);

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
  
  // Ensure snap config exists
  if (!state.config.topo.snap) {
    state.config.topo.snap = getDefaultSnapConfig();
  }
  
  // Enable snap toggle
  const snapEnabledDiv = createConfigCheckbox(
    state,
    "Enable Edge Snapping",
    ["topo", "snap", "enabled"],
    {
      disabled: !state.config.topo.enabled,
    }
  );
  const snapEnabledCheckbox = snapEnabledDiv.querySelector("input") as HTMLInputElement;
  snapEnabledCheckboxRef.current = snapEnabledCheckbox;
  snapDiv.appendChild(snapEnabledDiv);
  
  // Snap parameters (only show if enabled)
  if (state.config.topo.snap) {
    snapDiv.appendChild(
      createConfigRangeInput(state, "Segment Spacing", ["topo", "snap", "segmentSpacing"], {
        min: 0.01,
        max: 0.2,
        step: 0.01,
      })
    );
    
    snapDiv.appendChild(
      createConfigRangeInput(state, "Attraction Strength", ["topo", "snap", "attractionStrength"], {
        min: 0,
        max: 0.1,
        step: 0.001,
      })
    );
    
    snapDiv.appendChild(
      createConfigRangeInput(state, "Spring Strength", ["topo", "snap", "springStrength"], {
        min: 0,
        max: 1.0,
        step: 0.01,
      })
    );
    
    snapDiv.appendChild(
      createConfigCheckbox(state, "Enable Spring Forces", ["topo", "snap", "springEnabled"])
    );
    
    snapDiv.appendChild(
      createConfigCheckbox(state, "Attract Vertices", ["topo", "snap", "attractVertices"])
    );
    
    snapDiv.appendChild(
      createConfigSelect(
        state,
        "Control Point Source",
        ["topo", "snap", "controlPointSource"],
        [
          { value: "circle", label: "Circle" },
          { value: "worley", label: "Worley Noise" },
        ]
      )
    );
    
    // Circle controls
    const circleControlsDiv = document.createElement("div");
    circleControlsDiv.style.display = state.config.topo.snap.controlPointSource === "circle" ? "block" : "none";
    circleControlsDiv.appendChild(
      createConfigRangeInput(state, "Circle Point Count", ["topo", "snap", "circleCount"], {
        min: 10,
        max: 500,
        step: 10,
        inverseTransform: Math.floor,
      })
    );
    circleControlsDiv.appendChild(
      createConfigRangeInput(state, "Circle Radius", ["topo", "snap", "circleRadius"], {
        min: 0.1,
        max: 1.0,
        step: 0.01,
      })
    );
    snapDiv.appendChild(circleControlsDiv);
    
    // Worley controls
    const worleyControlsDiv = document.createElement("div");
    worleyControlsDiv.style.display = state.config.topo.snap.controlPointSource === "worley" ? "block" : "none";
    worleyControlsDiv.appendChild(
      createConfigNumberInput(state, "Sample Point Count", ["topo", "snap", "worleyPointCount"], {
        min: 100,
        max: 5000,
        step: 100,
        inverseTransform: Math.floor,
      })
    );
    worleyControlsDiv.appendChild(
      createConfigRangeInput(state, "Noise Threshold", ["topo", "snap", "worleyThreshold"], {
        min: 0,
        max: 1,
        step: 0.01,
      })
    );
    worleyControlsDiv.appendChild(
      createConfigNumberInput(state, "Seed", ["topo", "snap", "worleySeed"], {
        min: 0,
        step: 1,
        inverseTransform: Math.floor,
      })
    );
    const randomSeedBtn = document.createElement("button");
    randomSeedBtn.textContent = "Random Seed";
    randomSeedBtn.style.marginTop = "5px";
    randomSeedBtn.style.padding = "5px 10px";
    randomSeedBtn.addEventListener("click", () => {
      const newSeed = Math.floor(Math.random() * 1000000);
      updateConfig(state, {
        topo: {
          ...state.config.topo,
          snap: {
            ...state.config.topo.snap!,
            worleySeed: newSeed,
          },
        },
      });
    });
    worleyControlsDiv.appendChild(randomSeedBtn);
    snapDiv.appendChild(worleyControlsDiv);
    
    // Update visibility when source changes
    const sourceSelect = snapDiv.querySelector('select') as HTMLSelectElement;
    if (sourceSelect) {
      sourceSelect.addEventListener("change", () => {
        const isCircle = sourceSelect.value === "circle";
        circleControlsDiv.style.display = isCircle ? "block" : "none";
        worleyControlsDiv.style.display = isCircle ? "none" : "block";
      });
    }
    
    snapDiv.appendChild(
      createConfigCheckbox(state, "Laplacian Smoothing", ["topo", "snap", "smoothingEnabled"])
    );
    
    const smoothingControlsDiv = document.createElement("div");
    smoothingControlsDiv.style.display = state.config.topo.snap.smoothingEnabled ? "block" : "none";
    smoothingControlsDiv.appendChild(
      createConfigRangeInput(state, "Smoothing Strength", ["topo", "snap", "smoothingStrength"], {
        min: 0,
        max: 1,
        step: 0.01,
      })
    );
    snapDiv.appendChild(smoothingControlsDiv);
    
    // Update smoothing visibility
    const smoothingCheckbox = smoothingControlsDiv.previousElementSibling?.querySelector("input") as HTMLInputElement;
    if (smoothingCheckbox) {
      smoothingCheckbox.addEventListener("change", () => {
        smoothingControlsDiv.style.display = smoothingCheckbox.checked ? "block" : "none";
      });
    }
    
    snapDiv.appendChild(
      createConfigRangeInput(state, "Damping", ["topo", "snap", "damping"], {
        min: 0.5,
        max: 1.0,
        step: 0.01,
      })
    );
    
    snapDiv.appendChild(
      createConfigNumberInput(state, "Iterations per Frame", ["topo", "snap", "iterations"], {
        min: 1,
        max: 50,
        step: 1,
        inverseTransform: Math.floor,
      })
    );
    
    snapDiv.appendChild(
      createConfigNumberInput(state, "Max Total Iterations (0 = unlimited)", ["topo", "snap", "maxIterations"], {
        min: 0,
        step: 1,
        inverseTransform: Math.floor,
      })
    );
  }
  
  topoSection.appendChild(snapDiv);
  container.appendChild(topoSection);

  // Visualization Section
  const vizSection = document.createElement("div");
  vizSection.innerHTML = "<h2>Visualization</h2>";
  
  vizSection.appendChild(
    createConfigColorInput(state, "Background Color", ["visualization", "backgroundColor"])
  );
  vizSection.appendChild(
    createConfigColorInput(state, "Cell Stroke Color", ["visualization", "cellStrokeColor"])
  );
  vizSection.appendChild(
    createConfigColorInput(state, "Cell Fill Color", ["visualization", "cellFillColor"])
  );
  vizSection.appendChild(
    createConfigColorInput(state, "LED Point Color", ["visualization", "ledPointColor"])
  );
  vizSection.appendChild(
    createConfigColorInput(state, "Circle Stroke Color", ["visualization", "circleStrokeColor"])
  );
  vizSection.appendChild(
    createConfigNumberInput(state, "Stroke Width", ["visualization", "strokeWidth"], {
      min: 0.5,
      max: 10,
      step: 0.5,
    })
  );
  
  // Show Features toggle
  const showFeaturesDiv = createConfigCheckbox(
    state,
    "Show Topo Features",
    ["visualization", "showFeatures"],
    {
      disabled: !state.config.topo.enabled,
    }
  );
  const showFeaturesCheckbox = showFeaturesDiv.querySelector("input") as HTMLInputElement;
  showFeaturesCheckboxRef.current = showFeaturesCheckbox;
  vizSection.appendChild(showFeaturesDiv);
  
  vizSection.appendChild(
    createConfigColorInput(state, "Feature Point Color", ["visualization", "featurePointColor"])
  );
  vizSection.appendChild(
    createConfigColorInput(state, "Feature Line Color", ["visualization", "featureLineColor"])
  );
  
  container.appendChild(vizSection);
}

