/* Circuit editor and simulator lab: mount the schematic workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import CircuitApp from "../labs/circuit/CircuitApp.svelte";

const target = must<HTMLElement>("#circuit-app");
mount(CircuitApp, { target });
