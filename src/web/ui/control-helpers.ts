import type { Config } from "../../core/types/config";
import type { ParamState } from "../state/params";
import { updateConfig } from "../state/params";

/**
 * Type-safe path to a config value.
 * Example: ["topo", "snap", "attractionStrength"]
 */
type ConfigPath = readonly (string | number)[];

/**
 * Gets a value from config using a path.
 */
function getConfigValue(config: Config, path: ConfigPath): any {
  let current: any = config;
  for (const key of path) {
    if (current == null) return undefined;
    current = current[key];
  }
  return current;
}

/**
 * Creates a deep copy of an object and sets a value at the given path.
 */
function setConfigValue<T>(obj: T, path: ConfigPath, value: any): T {
  if (path.length === 0) return value as T;
  
  const [first, ...rest] = path;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result: any = Array.isArray(obj) ? [...obj] : { ...obj };
  
  if (rest.length === 0) {
    result[first] = value;
  } else {
    result[first] = setConfigValue((obj as any)[first] || {}, rest, value);
  }
  
  // Type assertion is safe because we're creating a copy with the same structure
  return result as T;
}

/**
 * Creates an update handler that updates a config value at the given path.
 */
function createConfigUpdater(state: ParamState, path: ConfigPath) {
  return (value: any) => {
    const newConfig = setConfigValue(state.config, path, value);
    updateConfig(state, newConfig);
  };
}

/**
 * Options for number input controls.
 */
export interface NumberInputOptions {
  min?: number;
  max?: number;
  step?: number;
  transform?: (value: number) => number; // Transform value before display
  inverseTransform?: (value: number) => number; // Transform value before saving
}

/**
 * Creates a number input control bound to a config path.
 */
export function createConfigNumberInput(
  state: ParamState,
  label: string,
  path: ConfigPath,
  options: NumberInputOptions = {}
): HTMLDivElement {
  const div = document.createElement("div");
  div.style.marginBottom = "10px";

  const labelEl = document.createElement("label");
  labelEl.textContent = `${label}: `;
  labelEl.style.display = "block";
  labelEl.style.marginBottom = "5px";

  const input = document.createElement("input");
  input.type = "number";
  
  const currentValue = getConfigValue(state.config, path);
  const displayValue = options.transform ? options.transform(currentValue) : currentValue;
  input.value = displayValue.toString();
  
  if (options.min !== undefined) input.min = options.min.toString();
  if (options.max !== undefined) input.max = options.max.toString();
  if (options.step !== undefined) input.step = options.step.toString();
  
  input.style.width = "100%";
  input.style.padding = "5px";
  
  const updater = createConfigUpdater(state, path);
  input.addEventListener("input", () => {
    const numValue = parseFloat(input.value);
    if (!isNaN(numValue)) {
      const valueToSave = options.inverseTransform 
        ? options.inverseTransform(numValue)
        : numValue;
      updater(valueToSave);
    }
  });

  div.appendChild(labelEl);
  div.appendChild(input);
  return div;
}

/**
 * Creates a range slider control bound to a config path.
 */
export function createConfigRangeInput(
  state: ParamState,
  label: string,
  path: ConfigPath,
  options: NumberInputOptions = {}
): HTMLDivElement {
  const div = document.createElement("div");
  div.style.marginBottom = "10px";

  const labelEl = document.createElement("label");
  labelEl.textContent = `${label}: `;
  labelEl.style.display = "block";
  labelEl.style.marginBottom = "5px";

  const container = document.createElement("div");
  container.style.display = "flex";
  container.style.alignItems = "center";
  container.style.gap = "10px";

  const input = document.createElement("input");
  input.type = "range";
  
  const currentValue = getConfigValue(state.config, path);
  const displayValue = options.transform ? options.transform(currentValue) : currentValue;
  input.value = displayValue.toString();
  
  if (options.min !== undefined) input.min = options.min.toString();
  if (options.max !== undefined) input.max = options.max.toString();
  if (options.step !== undefined) input.step = options.step.toString();
  
  input.style.flex = "1";

  const valueSpan = document.createElement("span");
  valueSpan.textContent = displayValue.toFixed(2);
  valueSpan.style.minWidth = "50px";
  valueSpan.style.textAlign = "right";

  const updater = createConfigUpdater(state, path);
  input.addEventListener("input", () => {
    const numValue = parseFloat(input.value);
    if (!isNaN(numValue)) {
      const valueToSave = options.inverseTransform 
        ? options.inverseTransform(numValue)
        : numValue;
      updater(valueToSave);
      
      const displayValue = options.transform ? options.transform(valueToSave) : valueToSave;
      valueSpan.textContent = displayValue.toFixed(2);
    }
  });

  container.appendChild(input);
  container.appendChild(valueSpan);
  div.appendChild(labelEl);
  div.appendChild(container);
  return div;
}

/**
 * Creates a color input control bound to a config path.
 */
export function createConfigColorInput(
  state: ParamState,
  label: string,
  path: ConfigPath
): HTMLDivElement {
  const div = document.createElement("div");
  div.style.marginBottom = "10px";

  const labelEl = document.createElement("label");
  labelEl.textContent = `${label}: `;
  labelEl.style.display = "block";
  labelEl.style.marginBottom = "5px";

  const input = document.createElement("input");
  input.type = "color";
  input.value = getConfigValue(state.config, path) || "#000000";
  input.style.width = "100%";
  input.style.height = "40px";
  
  const updater = createConfigUpdater(state, path);
  input.addEventListener("input", () => {
    updater(input.value);
  });

  div.appendChild(labelEl);
  div.appendChild(input);
  return div;
}

/**
 * Creates a checkbox control bound to a config path.
 */
export function createConfigCheckbox(
  state: ParamState,
  label: string,
  path: ConfigPath,
  options: {
    disabled?: boolean;
    onChange?: (checked: boolean) => void;
  } = {}
): HTMLDivElement {
  const div = document.createElement("div");
  div.style.marginBottom = "10px";

  const labelEl = document.createElement("label");
  labelEl.textContent = `${label}: `;
  
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = getConfigValue(state.config, path) ?? false;
  if (options.disabled !== undefined) {
    input.disabled = options.disabled;
  }
  
  const updater = createConfigUpdater(state, path);
  input.addEventListener("change", () => {
    updater(input.checked);
    if (options.onChange) {
      options.onChange(input.checked);
    }
  });

  labelEl.appendChild(input);
  div.appendChild(labelEl);
  return div;
}

/**
 * Creates a select dropdown control bound to a config path.
 */
export function createConfigSelect<T extends string>(
  state: ParamState,
  label: string,
  path: ConfigPath,
  options: Array<{ value: T; label: string }>,
  options2: {
    disabled?: boolean;
    onChange?: (value: T) => void;
  } = {}
): HTMLDivElement {
  const div = document.createElement("div");
  div.style.marginBottom = "10px";

  const labelEl = document.createElement("label");
  labelEl.textContent = `${label}: `;
  labelEl.style.display = "block";
  labelEl.style.marginBottom = "5px";

  const select = document.createElement("select");
  select.style.width = "100%";
  select.style.padding = "5px";
  if (options2.disabled !== undefined) {
    select.disabled = options2.disabled;
  }

  for (const opt of options) {
    const option = document.createElement("option");
    option.value = opt.value;
    option.textContent = opt.label;
    select.appendChild(option);
  }

  select.value = getConfigValue(state.config, path) || options[0]?.value || "";
  
  const updater = createConfigUpdater(state, path);
  select.addEventListener("change", () => {
    updater(select.value as T);
    if (options2.onChange) {
      options2.onChange(select.value as T);
    }
  });

  div.appendChild(labelEl);
  div.appendChild(select);
  return div;
}

/**
 * Creates a text input control bound to a config path.
 */
export function createConfigTextInput(
  state: ParamState,
  label: string,
  path: ConfigPath,
  options: {
    placeholder?: string;
    disabled?: boolean;
    format?: (value: any) => string; // Format value for display
    parse?: (value: string) => any; // Custom parser (e.g., for comma-separated numbers)
  } = {}
): HTMLDivElement {
  const div = document.createElement("div");
  div.style.marginBottom = "10px";

  const labelEl = document.createElement("label");
  labelEl.textContent = `${label}: `;
  labelEl.style.display = "block";
  labelEl.style.marginBottom = "5px";

  const input = document.createElement("input");
  input.type = "text";
  const currentValue = getConfigValue(state.config, path);
  input.value = options.format ? options.format(currentValue) : (currentValue || "");
  if (options.placeholder) input.placeholder = options.placeholder;
  if (options.disabled !== undefined) input.disabled = options.disabled;
  input.style.width = "100%";
  input.style.padding = "5px";
  
  const updater = createConfigUpdater(state, path);
  input.addEventListener("input", () => {
    const value = options.parse ? options.parse(input.value) : (input.value || undefined);
    if (value !== undefined && value !== null) {
      updater(value);
    }
  });

  div.appendChild(labelEl);
  div.appendChild(input);
  return div;
}
