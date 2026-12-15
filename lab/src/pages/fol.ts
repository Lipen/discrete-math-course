/* FOL lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import FolApp from "../labs/fol/FolApp.svelte";

const target = must<HTMLElement>("#fol-app");
mount(FolApp, { target });
