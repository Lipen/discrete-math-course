/* Latches and flip-flops lab: mount the sequential memory workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import LatchesApp from "../labs/latches/LatchesApp.svelte";

const target = must<HTMLElement>("#latches-app");
mount(LatchesApp, { target });
