/* Bridges and articulation points lab: mount the low-link workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import BridgesApp from "../labs/bridges/BridgesApp.svelte";

const target = must<HTMLElement>("#bridges-app");
mount(BridgesApp, { target });
