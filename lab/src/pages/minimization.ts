/* Karnaugh map lab: mounts the Svelte workbench into the static lab shell. */

import { mount } from "svelte";
import { must } from "../core/dom";
import KarnaughApp from "../labs/karnaugh/KarnaughApp.svelte";

const target = must<HTMLElement>("#minimization-app");
mount(KarnaughApp, { target });
